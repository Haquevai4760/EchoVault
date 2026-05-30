
"use client";

import { useState, useEffect } from "react";
import { DiscoveryConsole } from "@/components/discovery-console";
import { ArchiveCard } from "@/components/archive-card";
import { ArchivalReport } from "@/components/archival-report";
import { ArchiveItem, ArchiveReport } from "@/lib/types";
import { summarizeArchivedContent } from "@/ai/flows/summarize-archived-content";
import { suggestArchivalTags } from "@/ai/flows/suggest-archival-tags";
import { discoverContent } from "@/ai/flows/discover-content";
import { extractContent } from "@/ai/flows/extract-content";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Database, Sparkles, History, Loader2, PieChart, Activity, BookOpen, Info, ArrowRight, LogIn, LogOut, Settings, HardDrive, CheckCircle2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useFirestore, useCollection, useDoc, useMemoFirebase, useUser, useAuth } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy, where, getDocs, limit, serverTimestamp } from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const INITIAL_REPORT: ArchiveReport = {
  totalItems: 0,
  newItems: 0,
  duplicates: 0,
  failedItems: 0,
};

export default function EchoVaultDashboard() {
  const { user, loading: authLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isSearching, setIsSearching] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);

  // Firestore Queries scoped to User
  const archiveItemsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "users", user.uid, "archiveItems"), orderBy("publishedAt", "desc"), limit(50));
  }, [db, user]);

  const { data: items = [] } = useCollection<ArchiveItem>(archiveItemsQuery);
  const { data: userProfile } = useDoc<any>(
    db && user ? doc(db, "users", user.uid) : null
  );

  useEffect(() => {
    if (user && db && !userProfile) {
      const userRef = doc(db, "users", user.uid);
      setDoc(userRef, {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        driveConnected: false,
      }, { merge: true });
    }
  }, [user, db, userProfile]);

  const handleLogin = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      toast({ variant: "destructive", title: "Login Failed", description: "Could not authenticate with Google." });
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const connectGoogleDrive = () => {
    setIsConnectingDrive(true);
    // Simulating OAuth flow
    setTimeout(() => {
      if (db && user) {
        const userRef = doc(db, "users", user.uid);
        updateDoc(userRef, { driveConnected: true, driveFolderId: "vault-root-folder" });
        toast({ title: "Google Drive Connected", description: "EchoVault is now synced with your Drive." });
      }
      setIsConnectingDrive(false);
    }, 2000);
  };

  const handleDiscover = async (searchQuery: string) => {
    if (!db || !user) return;
    setIsSearching(true);
    
    try {
      const discoveryRes = await discoverContent({ query: searchQuery });
      let newCount = 0;

      for (const discovered of discoveryRes.items) {
        const newId = `vault-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        const newItem: ArchiveItem = {
          id: newId,
          title: discovered.title,
          source: discovered.source,
          url: discovered.url,
          contentType: discovered.contentType as any,
          publishedAt: discovered.publishedAt,
          author: discovered.author,
          summary: "",
          tags: ["awaiting-analysis"],
          archiveStatus: "pending",
          permissionGranted: true,
        };

        const docRef = doc(db, "users", user.uid, "archiveItems", newId);
        setDoc(docRef, newItem).catch(async (error) => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({
            path: docRef.path,
            operation: 'create',
            requestResourceData: newItem,
          }));
        });
        newCount++;
      }

      toast({ title: "Harvesting Complete", description: `Found ${newCount} new items for your vault.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Harvesting Failed", description: "AI discovery agent encountered an error." });
    } finally {
      setIsSearching(false);
    }
  };

  const handleArchive = async (id: string) => {
    const item = items?.find(i => i.id === id);
    if (!item || !db || !user) return;

    setProcessingId(id);
    const itemRef = doc(db, "users", user.uid, "archiveItems", id);
    
    try {
      const extractRes = await extractContent({ url: item.url, title: item.title });
      const summaryRes = await summarizeArchivedContent({
        title: item.title,
        contentType: item.contentType,
        fullContent: extractRes.fullText,
      });
      const tagsRes = await suggestArchivalTags({
        title: item.title,
        summary: summaryRes.summary,
        contentType: item.contentType
      });

      updateDoc(itemRef, { 
        summary: summaryRes.summary, 
        tags: tagsRes.tags,
        sentiment: tagsRes.sentiment,
        categories: tagsRes.categories,
        archiveStatus: 'archived',
        syncedToDrive: userProfile?.driveConnected || false,
        updatedAt: serverTimestamp()
      });

      toast({ title: "Successfully Archived", description: userProfile?.driveConnected ? "Secured in Vault & synced to Google Drive." : "Secured in Digital Vault." });
    } catch (error) {
      updateDoc(itemRef, { archiveStatus: 'failed' });
      toast({ variant: "destructive", title: "Processing Failed", description: "Content extraction failed." });
    } finally {
      setProcessingId(null);
    }
  };

  if (authLoading) return <div className="h-screen w-full flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background p-6">
        <div className="max-w-md w-full text-center space-y-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary">
              <Database className="w-10 h-10" />
            </div>
            <h1 className="text-4xl font-headline font-bold tracking-tighter">EchoVault</h1>
            <p className="text-muted-foreground font-body">Connect your identity to access your private digital archive and sync with Google Drive.</p>
          </div>
          <Button onClick={handleLogin} className="w-full h-14 text-lg font-headline gap-3 bg-white text-black hover:bg-white/90">
            <LogIn className="w-5 h-5" />
            Sign in with Google
          </Button>
          <p className="text-[10px] text-muted-foreground uppercase tracking-[0.3em]">Secure • Private • AI-Powered</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside className="w-64 border-r bg-sidebar flex flex-col hidden lg:flex">
        <div className="p-6">
          <div className="flex items-center gap-2 text-primary mb-1">
            <Database className="w-6 h-6" />
            <h1 className="text-xl font-headline font-bold tracking-tighter">EchoVault</h1>
          </div>
          <p className="text-[10px] text-muted-foreground font-headline uppercase tracking-[0.2em]">Operator: {user.displayName}</p>
        </div>
        
        <div className="flex-grow p-4 space-y-2">
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md bg-primary/10 text-primary font-headline">
            <Sparkles className="w-4 h-4" />
            Personal Feed
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline" onClick={connectGoogleDrive}>
            <HardDrive className={cn("w-4 h-4", userProfile?.driveConnected ? "text-green-500" : "")} />
            {userProfile?.driveConnected ? "Drive Connected" : "Connect Drive"}
          </button>
        </div>

        <div className="p-4 mt-auto space-y-4">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30 border border-primary/10">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user.photoURL || ""} />
              <AvatarFallback>{user.displayName?.[0]}</AvatarFallback>
            </Avatar>
            <div className="flex-grow overflow-hidden">
              <p className="text-xs font-headline font-bold truncate">{user.displayName}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
            </div>
            <button onClick={handleLogout} className="text-muted-foreground hover:text-red-400 transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg">Digital Archive Console</h2>
          <div className="flex items-center gap-4">
             {userProfile?.driveConnected && (
               <div className="flex items-center gap-2 text-[10px] text-green-400 font-headline uppercase tracking-widest bg-green-500/10 px-3 py-1.5 rounded-full border border-green-500/20">
                  <CheckCircle2 className="w-3 h-3" />
                  Drive Receiver Active
               </div>
             )}
             <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                <Loader2 className={cn("w-3 h-3 text-primary", isSearching || processingId ? "animate-spin" : "")} />
                Agent: {isSearching ? "Searching..." : processingId ? "Syncing..." : "Ready"}
            </div>
          </div>
        </header>

        <ScrollArea className="flex-grow">
          <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
            <Card className="bg-primary/5 border-primary/20 overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg font-headline">Operator Manual</CardTitle>
                </div>
                <CardDescription>Follow these steps to successfully archive digital assets.</CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="step-1">
                    <AccordionTrigger className="text-sm font-headline">1. Harvest Public Data</AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground space-y-2">
                      <p>Use the Discovery Console to search for specific topics or entities. The AI Agent will scan the public web for relevant news, documents, and social posts.</p>
                      <p className="flex items-center gap-2 text-primary"><ArrowRight className="w-3 h-3" /> Tip: Be specific with your query for better harvesting results.</p>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="step-2">
                    <AccordionTrigger className="text-sm font-headline">2. Process & Summarize</AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground space-y-2">
                      <p>Click "Archive" on any item in your feed. EchoVault will then:</p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Extract full-text content from the source.</li>
                        <li>Generate a concise AI summary.</li>
                        <li>Apply relevant tags and categorize the asset.</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="step-3">
                    <AccordionTrigger className="text-sm font-headline">3. Secure in Vault & Drive</AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground space-y-2">
                      <p>Once processed, the item is permanently stored in your private digital vault. If your Google Drive receiver is active, a secondary backup is automatically synced to your cloud storage.</p>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card className="bg-primary/5 border-primary/20 overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg font-headline">Receiver Settings: Google Drive</CardTitle>
                </div>
                <CardDescription>Configure where your archived data should be sent as a secondary backup.</CardDescription>
              </CardHeader>
              <CardContent>
                {!userProfile?.driveConnected ? (
                  <div className="flex items-center justify-between p-4 rounded-xl border border-dashed border-primary/30 bg-background/40">
                    <div className="space-y-1">
                      <p className="text-sm font-headline font-bold">Connect your Google Drive</p>
                      <p className="text-xs text-muted-foreground">Archived files will be automatically uploaded as PDF/JSON reports to your drive.</p>
                    </div>
                    <Button onClick={connectGoogleDrive} disabled={isConnectingDrive} className="gap-2">
                      {isConnectingDrive ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDrive className="w-4 h-4" />}
                      Authorize Receiver
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-4 rounded-xl border border-green-500/20 bg-green-500/5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-headline font-bold">Receiver Connected: /EchoVault_Archive/</p>
                        <p className="text-xs text-muted-foreground">All future harvests will be mirrored to your primary Google Drive storage.</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => updateDoc(doc(db!, "users", user.uid), { driveConnected: false })} className="text-[10px] font-headline uppercase tracking-widest">
                      Disconnect
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <section>
              <DiscoveryConsole onDiscover={handleDiscover} isSearching={isSearching} />
            </section>

            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-headline font-bold">Your Harvester Feed</h3>
                  <p className="text-sm text-muted-foreground">Private AI discovery results for {user.displayName}.</p>
                </div>
              </div>

              {items.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map(item => (
                    <ArchiveCard 
                      key={item.id} 
                      item={item} 
                      onArchive={handleArchive}
                      isProcessing={processingId === item.id}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 border border-dashed border-primary/20 rounded-3xl bg-primary/5">
                  <Sparkles className="w-12 h-12 text-primary/20 mb-4" />
                  <p className="text-muted-foreground font-headline text-center max-w-xs">
                    Welcome to your private vault. Start a search to begin harvesting.
                  </p>
                </div>
              )}
            </section>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}

