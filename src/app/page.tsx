
"use client";

import { useState, useEffect } from "react";
import { DiscoveryConsole } from "@/components/discovery-console";
import { ArchiveCard } from "@/components/archive-card";
import { ArchiveItem } from "@/lib/types";
import { summarizeArchivedContent } from "@/ai/flows/summarize-archived-content";
import { suggestArchivalTags } from "@/ai/flows/suggest-archival-tags";
import { discoverContent } from "@/ai/flows/discover-content";
import { extractContent } from "@/ai/flows/extract-content";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Database, 
  Sparkles, 
  Loader2, 
  LogIn, 
  LogOut, 
  UserPlus, 
  Info, 
  ShieldCheck, 
  Users, 
  LayoutDashboard, 
  Eye, 
  EyeOff, 
  ChevronLeft, 
  RefreshCw,
  Search,
  Lock
} from "lucide-react";
import { useFirestore, useCollection, useDoc, useMemoFirebase, useUser, useAuth } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy, limit, serverTimestamp, getDoc } from "firebase/firestore";
import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile, 
  sendPasswordResetEmail 
} from "firebase/auth";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function EchoVaultDashboard() {
  const { user, loading: authLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isSearching, setIsSearching] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<"dashboard" | "admin">("dashboard");
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login");

  // Auth Input State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  
  // Visibility States
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // User Profile with loading state
  const userProfileRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, "users", user.uid);
  }, [db, user]);
  const { data: userProfile, loading: profileLoading } = useDoc<any>(userProfileRef);

  // Case-insensitive role check
  const isAdmin = userProfile?.role?.toLowerCase() === 'admin';

  // Admin Data
  const allUsersQuery = useMemoFirebase(() => {
    if (!db || !isAdmin) return null;
    return query(collection(db, "users"), limit(100));
  }, [db, isAdmin]);
  const { data: allUsers = [] } = useCollection<any>(allUsersQuery);

  // User Items
  const archiveItemsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "users", user.uid, "archiveItems"), orderBy("publishedAt", "desc"), limit(50));
  }, [db, user]);
  const { data: items = [] } = useCollection<ArchiveItem>(archiveItemsQuery);

  // Profile Synchronization - strictly prevents overwriting existing data
  useEffect(() => {
    const syncProfile = async () => {
      if (user && db && !authLoading && userProfile === undefined && !profileLoading) {
        const userRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(userRef);
        
        if (!docSnap.exists()) {
          const newProfile = {
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || "Operator",
            email: user.email,
            photoURL: user.photoURL || "",
            role: "Archivist",
            createdAt: new Date().toISOString()
          };
          await setDoc(userRef, newProfile);
        }
      }
    };
    syncProfile();
  }, [user, db, userProfile, profileLoading, authLoading]);

  const handleGoogleLogin = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: "EchoVault Access Granted", description: "Identity verified via Google." });
    } catch (error: any) {
      toast({ 
        variant: "destructive", 
        title: "Security Alert", 
        description: error.message || "Failed to authenticate with provider." 
      });
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !email || !password || !displayName) return;
    
    if (password !== confirmPassword) {
      toast({ variant: "destructive", title: "Policy Violation", description: "Passwords do not match." });
      return;
    }

    setIsEmailLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName });
      toast({ title: "Operator Registered", description: "Identity established in EchoVault." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Registration Failed", description: error.message });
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
      toast({ title: "Vault Access Restored", description: "Operator credentials accepted." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Access Denied", description: "Invalid operator credentials." });
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !email) return;
    setIsEmailLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      toast({ title: "Recovery Protocol Initiated", description: "Check your email for the reset link." });
      setAuthMode("login");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Protocol Failed", description: "Could not initiate recovery." });
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
    setCurrentView("dashboard");
    toast({ title: "Vault Locked", description: "Operator session terminated." });
  };

  const handleDiscover = async (searchQuery: string) => {
    if (!db || !user) return;
    setIsSearching(true);
    try {
      const discoveryRes = await discoverContent({ query: searchQuery });
      for (const discovered of discoveryRes.items) {
        const newId = `item-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        const newItem: ArchiveItem = {
          id: newId,
          title: discovered.title,
          source: discovered.source,
          url: discovered.url,
          contentType: discovered.contentType as any,
          publishedAt: discovered.publishedAt,
          author: discovered.author,
          summary: "",
          tags: ["discovered"],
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
      }
      toast({ title: "Harvesting Complete", description: "New digital assets identified." });
    } catch (error) {
      toast({ variant: "destructive", title: "Crawl Interrupted", description: "Could not access global sources." });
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
        updatedAt: serverTimestamp()
      });
      toast({ title: "Asset Secured", description: "Content locked in secure vault." });
    } catch (error) {
      updateDoc(itemRef, { archiveStatus: 'failed' });
      toast({ variant: "destructive", title: "Securing Failed", description: "Archival process interrupted." });
    } finally {
      setProcessingId(null);
    }
  };

  if (authLoading || (user && profileLoading)) return <div className="h-screen w-full flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background p-6">
        <div className="max-w-md w-full text-center space-y-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary shadow-xl ring-1 ring-primary/20">
              <Database className="w-10 h-10" />
            </div>
            <h1 className="text-4xl font-headline font-bold tracking-tighter">EchoVault</h1>
            <p className="text-muted-foreground font-body">Operator Access Required.</p>
          </div>

          {authMode !== "forgot" ? (
            <Tabs defaultValue={authMode} onValueChange={(v) => setAuthMode(v as any)} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Register</TabsTrigger>
              </TabsList>
              
              <TabsContent value="login">
                <form onSubmit={handleEmailLogin} className="space-y-4 text-left">
                  <div className="space-y-2">
                    <Label htmlFor="email">Operator Email</Label>
                    <Input id="email" type="email" placeholder="operator@echovault.net" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Access Code</Label>
                      <button type="button" onClick={() => setAuthMode("forgot")} className="text-xs text-primary hover:underline">Lost Code?</button>
                    </div>
                    <div className="relative">
                      <Input id="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full gap-2" disabled={isEmailLoading}>
                    {isEmailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    Enter Vault
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="signup">
                <form onSubmit={handleEmailSignup} className="space-y-4 text-left">
                  <div className="space-y-2">
                    <Label htmlFor="name">Operator Full Name</Label>
                    <Input id="name" placeholder="John Doe" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Operator Email</Label>
                    <Input id="signup-email" type="email" placeholder="operator@echovault.net" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Access Code</Label>
                    <div className="relative">
                      <Input id="signup-password" type={showPassword ? "text" : "password"} placeholder="Min. 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Access Code</Label>
                    <div className="relative">
                      <Input id="confirm-password" type={showConfirmPassword ? "text" : "password"} placeholder="Repeat code" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary">
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full gap-2" disabled={isEmailLoading}>
                    {isEmailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    Register Operator
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="w-full space-y-6">
              <div className="text-left space-y-2">
                <Button variant="ghost" size="sm" onClick={() => setAuthMode("login")} className="pl-0 gap-1 text-muted-foreground">
                  <ChevronLeft className="w-4 h-4" /> Back
                </Button>
                <h2 className="text-xl font-bold">Access Recovery</h2>
                <p className="text-sm text-muted-foreground">Protocol to reset your operator access code.</p>
              </div>
              <form onSubmit={handleResetPassword} className="space-y-4 text-left">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Registered Email</Label>
                  <Input id="reset-email" type="email" placeholder="operator@echovault.net" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full gap-2" disabled={isEmailLoading}>
                  {isEmailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Send Recovery Link
                </Button>
              </form>
            </div>
          )}

          <div className="relative py-4">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-muted" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground font-headline tracking-widest">Verified Auth</span></div>
          </div>
          <Button onClick={handleGoogleLogin} variant="outline" className="w-full gap-3 bg-white text-black hover:bg-white/90">
             <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Operator Identity via Google
          </Button>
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
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3 h-3 text-primary" />
            <p className="text-[10px] text-muted-foreground font-headline uppercase tracking-[0.2em]">{userProfile?.role || 'Archivist'}</p>
          </div>
        </div>
        
        <div className="flex-grow p-4 space-y-2">
          <Button 
            variant="ghost" 
            className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'dashboard' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
            onClick={() => setCurrentView("dashboard")}
          >
            <LayoutDashboard className="w-4 h-4" />
            Harvesting Console
          </Button>
          {isAdmin && (
            <Button 
              variant="ghost" 
              className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'admin' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
              onClick={() => setCurrentView("admin")}
            >
              <Users className="w-4 h-4" />
              Network Admin
            </Button>
          )}
        </div>

        <div className="p-4 mt-auto">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30 border border-primary/10">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user.photoURL || ""} />
              <AvatarFallback>{(user.displayName || user.email)?.[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-grow overflow-hidden">
              <p className="text-xs font-headline font-bold truncate">{user.displayName || "Operator"}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
            </div>
            <button onClick={handleLogout} className="text-muted-foreground hover:text-destructive">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg">
            {currentView === 'dashboard' ? 'Digital Harvesting Cycle' : 'Operator Management System'}
          </h2>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                <Loader2 className={cn("w-3 h-3 text-primary", isSearching || processingId ? "animate-spin" : "")} />
                Vault Status: {isSearching ? "Crawling..." : processingId ? "Securing Asset..." : "Online"}
            </div>
          </div>
        </header>

        <ScrollArea className="flex-grow">
          {currentView === 'dashboard' ? (
            <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
              <Card className="bg-primary/5 border-primary/20">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Info className="w-5 h-5 text-primary" />
                    <CardTitle className="text-lg font-headline">Vault Operations Manual</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <Accordion type="single" collapsible>
                    <AccordionItem value="1">
                      <AccordionTrigger className="text-sm">1. Asset Identification</AccordionTrigger>
                      <AccordionContent className="text-xs text-muted-foreground">Input keywords to search the public web for data shards ready for archival.</AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="2">
                      <AccordionTrigger className="text-sm">2. AI Archival Protocol</AccordionTrigger>
                      <AccordionContent className="text-xs text-muted-foreground">EchoVault agents will automatically extract, summarize, and categorize shards.</AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </CardContent>
              </Card>

              <section>
                <DiscoveryConsole onDiscover={handleDiscover} isSearching={isSearching} />
              </section>

              <section className="space-y-6">
                <div>
                  <h3 className="text-xl font-headline font-bold">Discovery Stream</h3>
                  <p className="text-sm text-muted-foreground">Unsecured shards identified for potential harvesting.</p>
                </div>
                {items.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map(item => (
                      <ArchiveCard key={item.id} item={item} onArchive={handleArchive} isProcessing={processingId === item.id} />
                    ))}
                  </div>
                ) : (
                  <div className="py-24 border border-dashed border-primary/20 rounded-3xl bg-primary/5 text-center">
                    <Sparkles className="w-12 h-12 text-primary/20 mx-auto mb-4" />
                    <p className="text-muted-foreground font-headline">No shards detected. Start a harvesting cycle.</p>
                  </div>
                )}
              </section>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
              <Card>
                <CardHeader>
                  <CardTitle>Operator Network</CardTitle>
                  <CardDescription>Authorized personnel connected to EchoVault.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Operator</TableHead>
                        <TableHead>Channel</TableHead>
                        <TableHead>Clearance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allUsers.map((u: any) => (
                        <TableRow key={u.uid}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={u.photoURL} />
                                <AvatarFallback>{u.displayName?.[0]}</AvatarFallback>
                              </Avatar>
                              {u.displayName || "Unknown Identity"}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                          <TableCell>
                            <Badge variant={u.role?.toLowerCase() === 'admin' ? 'default' : 'outline'} className="text-[10px] capitalize">
                              {u.role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-xs text-green-500">
                              <ShieldCheck className="w-3 h-3" />
                              Authorized
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="bg-primary/5">
                  <CardHeader className="p-4">
                    <CardTitle className="text-sm">Network Operators</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-2xl font-bold">{allUsers.length}</p>
                  </CardContent>
                </Card>
                <Card className="bg-accent/5">
                  <CardHeader className="p-4">
                    <CardTitle className="text-sm">Vault Integrity</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-2xl font-bold text-green-500">Secure</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-500/5">
                  <CardHeader className="p-4">
                    <CardTitle className="text-sm">System Latency</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-2xl font-bold text-orange-500">Minimal</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </ScrollArea>
      </main>
    </div>
  );
}
