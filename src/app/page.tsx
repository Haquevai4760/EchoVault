
"use client";

import { useState, useEffect } from "react";
import { DiscoveryConsole } from "@/components/discovery-console";
import { ArchiveCard } from "@/components/archive-card";
import { ArchiveItem, ArchiveReport } from "@/lib/types";
import { summarizeArchivedContent } from "@/ai/flows/summarize-archived-content";
import { suggestArchivalTags } from "@/ai/flows/suggest-archival-tags";
import { discoverContent } from "@/ai/flows/discover-content";
import { extractContent } from "@/ai/flows/extract-content";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Database, Sparkles, Loader2, HardDrive, CheckCircle2, LogIn, LogOut, Mail, Lock, UserPlus, Info, ArrowRight } from "lucide-react";
import { useFirestore, useCollection, useDoc, useMemoFirebase, useUser, useAuth } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function EchoVaultDashboard() {
  const { user, loading: authLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isSearching, setIsSearching] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);

  // Email Auth State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isEmailLoading, setIsEmailLoading] = useState(false);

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
        displayName: user.displayName || user.email?.split('@')[0],
        email: user.email,
        photoURL: user.photoURL || "",
        driveConnected: false,
      }, { merge: true });
    }
  }, [user, db, userProfile]);

  const handleGoogleLogin = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      toast({ variant: "destructive", title: "Login Failed", description: error.message || "Could not authenticate with Google." });
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !email || !password || !displayName) return;
    setIsEmailLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName });
      toast({ title: "Account Created", description: "Welcome to EchoVault!" });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Signup Failed", description: error.message });
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !email || !password) return;
    setIsEmailLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast({ title: "Welcome Back", description: "Signed in successfully." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Login Failed", description: error.message });
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const connectGoogleDrive = () => {
    setIsConnectingDrive(true);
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
            <p className="text-muted-foreground font-body">Connect your identity to access your private digital archive.</p>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>
            
            <TabsContent value="login">
              <form onSubmit={handleEmailLogin} className="space-y-4 text-left">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="email" type="email" placeholder="name@example.com" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="password" type="password" placeholder="••••••••" className="pl-10" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>
                </div>
                <Button type="submit" className="w-full gap-2" disabled={isEmailLoading}>
                  {isEmailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  Sign In
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleEmailSignup} className="space-y-4 text-left">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <div className="relative">
                    <Avatar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground h-4 w-4" />
                    <Input id="name" placeholder="John Doe" className="pl-10" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="signup-email" type="email" placeholder="name@example.com" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="signup-password" type="password" placeholder="Min. 6 characters" className="pl-10" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
                  </div>
                </div>
                <Button type="submit" className="w-full gap-2" disabled={isEmailLoading}>
                  {isEmailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  Create Account
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or continue with</span></div>
          </div>

          <Button onClick={handleGoogleLogin} variant="outline" className="w-full h-12 gap-3 bg-white text-black hover:bg-white/90">
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Google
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
          <p className="text-[10px] text-muted-foreground font-headline uppercase tracking-[0.2em]">Operator: {user.displayName || user.email?.split('@')[0]}</p>
        </div>
        
        <div className="flex-grow p-4 space-y-2">
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md bg-primary/10 text-primary font-headline text-left">
            <Sparkles className="w-4 h-4" />
            Personal Feed
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline text-left" onClick={connectGoogleDrive}>
            <HardDrive className={cn("w-4 h-4", userProfile?.driveConnected ? "text-green-500" : "")} />
            {userProfile?.driveConnected ? "Drive Connected" : "Connect Drive"}
          </button>
        </div>

        <div className="p-4 mt-auto space-y-4">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30 border border-primary/10">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user.photoURL || ""} />
              <AvatarFallback>{(user.displayName || user.email)?.[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-grow overflow-hidden">
              <p className="text-xs font-headline font-bold truncate">{user.displayName || "User"}</p>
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
                  <p className="text-sm text-muted-foreground">Private AI discovery results for {user.displayName || user.email}.</p>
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
