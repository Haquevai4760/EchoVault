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
  BarChart3,
  ListTree,
  CreditCard,
  Wallet,
  LineChart,
  Settings,
  Megaphone,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
  FileJson,
  BookOpen,
  Link2,
  Cpu,
  Video,
  History,
  TrendingUp,
  Download,
  Terminal,
  Layers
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
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type VaultView = 
  | 'dashboard' 
  | 'overview' | 'users' | 'logs' | 'plans' | 'payments' | 'analytics' | 'settings' | 'announce'
  | 'subscription' | 'reports' | 'data' | 'guidelines' | 'integration' | 'research' | 'summary' | 'veo';

export default function EchoVaultDashboard() {
  const { user, loading: authLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isSearching, setIsSearching] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<VaultView>("dashboard");
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login");
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  // Auth Input State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  
  // Visibility States
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // User Profile
  const userProfileRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, "users", user.uid);
  }, [db, user]);
  const { data: userProfile, loading: profileLoading } = useDoc<any>(userProfileRef);

  // Case-insensitive role check
  const isAdmin = userProfile?.role?.toLowerCase() === 'admin';

  // Set default view for Admin
  useEffect(() => {
    if (isAdmin && currentView === 'dashboard') {
      setCurrentView('overview');
    }
  }, [isAdmin, currentView]);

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

  // Profile Synchronization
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
          setDoc(userRef, newProfile).catch(async (error) => {
             errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: userRef.path,
                operation: 'create',
                requestResourceData: newProfile,
              }));
          });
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
    setIsLogoutDialogOpen(false);
    toast({ title: "Vault Locked", description: "Operator session terminated." });
  };

  const handleDiscover = async (searchQuery: string, options: { source: string; filter: string }) => {
    if (!db || !user) return;
    setIsSearching(true);
    try {
      const discoveryRes = await discoverContent({ query: searchQuery, sourceNode: options.source });
      if (!discoveryRes || !discoveryRes.items) throw new Error("No data returned from AI scout");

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
          tags: ["indexed", options.source.toLowerCase().replace(' ', '-')],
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
      toast({ title: "Indexing Complete", description: `Assets identified from ${options.source}.` });
    } catch (error: any) {
      console.error("Discovery Error:", error);
      toast({ variant: "destructive", title: "Collection Interrupted", description: "Could not access global sources." });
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
      }).catch(async (error) => {
        errorEmitter.emit('permission-error', new FirestorePermissionError({
          path: itemRef.path,
          operation: 'update',
          requestResourceData: { summary: summaryRes.summary },
        }));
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
        
        <ScrollArea className="flex-grow px-4">
          <div className="space-y-6">
            {!isAdmin ? (
              <div>
                <p className="px-3 mb-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Main Operations</p>
                <div className="space-y-1">
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'dashboard' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("dashboard")}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Archive Discovery
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'subscription' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("subscription")}
                  >
                    <CreditCard className="w-4 h-4" />
                    Subscription
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'analytics' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("analytics")}
                  >
                    <BarChart3 className="w-4 h-4" />
                    Analytics
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'reports' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("reports")}
                  >
                    <FileText className="w-4 h-4" />
                    Reports
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'data' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("data")}
                  >
                    <FileJson className="w-4 h-4" />
                    Data
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'guidelines' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("guidelines")}
                  >
                    <BookOpen className="w-4 h-4" />
                    Guidelines
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'integration' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("integration")}
                  >
                    <Link2 className="w-4 h-4" />
                    Integration
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'research' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("research")}
                  >
                    <Cpu className="w-4 h-4" />
                    Research
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'summary' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("summary")}
                  >
                    <History className="w-4 h-4" />
                    Summary
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'veo' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("veo")}
                  >
                    <Video className="w-4 h-4" />
                    Veo AI
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'settings' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("settings")}
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <p className="px-3 mb-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Network Admin</p>
                <div className="space-y-1">
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'overview' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("overview")}
                  >
                    < BarChart3 className="w-4 h-4" />
                    Overview
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'users' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("users")}
                  >
                    <Users className="w-4 h-4" />
                    User List
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'logs' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("logs")}
                  >
                    <ListTree className="w-4 h-4" />
                    System Logs
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'plans' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("plans")}
                  >
                    <CreditCard className="w-4 h-4" />
                    Plan Maker
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'payments' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("payments")}
                  >
                    <Wallet className="w-4 h-4" />
                    Payments
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'analytics' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("analytics")}
                  >
                    <LineChart className="w-4 h-4" />
                    Analytics
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'announce' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("announce")}
                  >
                    <Megaphone className="w-4 h-4" />
                    Announcements
                  </Button>
                  <Button 
                    variant="ghost" 
                    className={cn("w-full justify-start gap-3 px-3 py-2 text-sm", currentView === 'settings' ? "bg-primary/10 text-primary" : "text-sidebar-foreground")}
                    onClick={() => setCurrentView("settings")}
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </Button>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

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
            <button 
              onClick={() => setIsLogoutDialogOpen(true)} 
              className="text-muted-foreground hover:text-destructive transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg capitalize">
            {currentView === 'dashboard' ? 'Archive Collection Cycle' : currentView.replace('-', ' ')}
          </h2>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                <Loader2 className={cn("w-3 h-3 text-primary", isSearching || processingId ? "animate-spin" : "")} />
                Vault Status: {isSearching ? "Indexing..." : processingId ? "Securing Asset..." : "Online"}
            </div>
          </div>
        </header>

        <ScrollArea className="flex-grow">
          <div className="max-w-6xl mx-auto p-8 pb-20 space-y-8">
            {currentView === 'dashboard' && !isAdmin && (
              <>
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
                    <h3 className="text-xl font-headline font-bold">Archive Queue</h3>
                    <p className="text-sm text-muted-foreground">Unsecured shards identified for potential collection.</p>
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
                      <p className="text-muted-foreground font-headline">No shards detected. Start a collection cycle.</p>
                    </div>
                  )}
                </section>
              </>
            )}

            {currentView === 'subscription' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <Card className="border-primary/20">
                    <CardHeader>
                      <CardTitle>Light Shard</CardTitle>
                      <CardDescription>Perfect for individual archivists.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-3xl font-bold">$9/mo</p>
                      <ul className="text-sm text-muted-foreground space-y-2">
                        <li>• 50 AI Collection Cycles</li>
                        <li>• Basic Metadata Extraction</li>
                        <li>• 1GB Secured Storage</li>
                      </ul>
                      <Button className="w-full">Initiate Protocol</Button>
                    </CardContent>
                  </Card>
                  <Card className="border-primary ring-2 ring-primary/20">
                    <CardHeader>
                      <CardTitle className="text-primary flex items-center gap-2">
                        Pro Node <Sparkles className="w-4 h-4" />
                      </CardTitle>
                      <CardDescription>For power-operators and researchers.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-3xl font-bold">$29/mo</p>
                      <ul className="text-sm text-muted-foreground space-y-2">
                        <li>• 500 AI Collection Cycles</li>
                        <li>• Advanced AI Summarization</li>
                        <li>• 10GB Secured Storage</li>
                      </ul>
                      <Button className="w-full bg-primary text-primary-foreground">Initiate Protocol</Button>
                    </CardContent>
                  </Card>
                  <Card className="border-primary/20">
                    <CardHeader>
                      <CardTitle>Nexus</CardTitle>
                      <CardDescription>Custom enterprise solutions.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-3xl font-bold">Custom</p>
                      <ul className="text-sm text-muted-foreground space-y-2">
                        <li>• Unlimited Cycles</li>
                        <li>• Priority API Access</li>
                        <li>• Dedicated Vault Core</li>
                      </ul>
                      <Button variant="outline" className="w-full">Contact Command</Button>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {currentView === 'analytics' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary" /> Collection Trends
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-48 flex items-end gap-2">
                      {[40, 65, 45, 90, 55, 75, 85].map((h, i) => (
                        <div key={i} className="flex-grow bg-primary/20 rounded-t-sm" style={{ height: `${h}%` }} />
                      ))}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Database className="w-4 h-4 text-primary" /> Content Distribution
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase"><span>Articles</span><span>45%</span></div>
                        <Progress value={45} className="h-1" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase"><span>Video Transcripts</span><span>30%</span></div>
                        <Progress value={30} className="h-1" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase"><span>Social Posts</span><span>25%</span></div>
                        <Progress value={25} className="h-1" />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {currentView === 'reports' && (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <Card key={i} className="flex items-center p-4 gap-4">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="flex-grow">
                      <p className="text-sm font-bold">Archival Report #EV-00{i}</p>
                      <p className="text-xs text-muted-foreground">Generated on {new Date().toLocaleDateString()}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="gap-2">
                      <Download className="w-4 h-4" /> Download
                    </Button>
                  </Card>
                ))}
              </div>
            )}

            {currentView === 'data' && (
              <Card>
                <CardHeader>
                  <CardTitle>Vault Data Shards</CardTitle>
                  <CardDescription>Raw data extracts available for processing.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Shard ID</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.slice(0, 5).map(item => (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-[10px]">{item.id}</TableCell>
                          <TableCell className="text-xs">{item.source}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[9px]">{item.contentType}</Badge></TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" className="h-7 px-2"><Terminal className="w-3 h-3" /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {currentView === 'guidelines' && (
              <Card>
                <CardHeader>
                  <CardTitle>Protocol Guidelines</CardTitle>
                  <CardDescription>Standard operating procedures for digital archival.</CardDescription>
                </CardHeader>
                <CardContent className="prose prose-sm prose-invert">
                  <h4 className="text-sm font-bold mb-2">1. Collection Ethics</h4>
                  <p className="text-xs text-muted-foreground mb-4">Only public data shards are to be collected. Respect all restricted node markers and permission blocks.</p>
                  <h4 className="text-sm font-bold mb-2">2. Data Integrity</h4>
                  <p className="text-xs text-muted-foreground">Always verify source authenticity before initiating AI summarization protocols.</p>
                </CardContent>
              </Card>
            )}

            {currentView === 'integration' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Google Drive</CardTitle>
                    <CardDescription>Sync secured assets to your cloud storage.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button className="w-full gap-2 bg-[#4285F4] hover:bg-[#4285F4]/90">
                      <Link2 className="w-4 h-4" /> Connect Drive
                    </Button>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Nexus API</CardTitle>
                    <CardDescription>Connect EchoVault to your local systems.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted p-3 rounded-lg font-mono text-[10px] mb-4 overflow-hidden truncate">
                      X-API-KEY: EV_88325...XXXX
                    </div>
                    <Button variant="outline" className="w-full">Regenerate Key</Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {currentView === 'research' && (
              <div className="py-24 border border-dashed border-primary/20 rounded-3xl bg-primary/5 text-center">
                <Cpu className="w-12 h-12 text-primary/20 mx-auto mb-4" />
                <p className="text-muted-foreground font-headline">Research Module Offline. Upgrade to Pro Node to unlock AI Market Intelligence.</p>
                <Button variant="outline" className="mt-4" onClick={() => setCurrentView('subscription')}>View Plans</Button>
              </div>
            )}

            {currentView === 'summary' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-headline font-bold">Recent Summarizations</h3>
                </div>
                {items.filter(i => i.archiveStatus === 'archived').map(item => (
                  <Card key={item.id} className="p-4 bg-muted/20">
                    <p className="text-xs font-bold mb-1">{item.title}</p>
                    <p className="text-[10px] text-muted-foreground line-clamp-2">{item.summary}</p>
                  </Card>
                ))}
              </div>
            )}

            {currentView === 'veo' && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-primary" /> Veo AI Studio
                  </CardTitle>
                  <CardDescription>Generate visualization of data shards (Coming Soon).</CardDescription>
                </CardHeader>
                <CardContent className="h-64 flex items-center justify-center border-2 border-dashed border-primary/10 rounded-lg">
                  <div className="text-center">
                    <Loader2 className="w-10 h-10 text-primary/20 mx-auto mb-2 animate-spin" />
                    <p className="text-xs text-muted-foreground font-headline uppercase tracking-widest">Compiling Veo-3 Engine...</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {currentView === 'overview' && isAdmin && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card className="bg-primary/5 border-primary/10">
                  <CardHeader className="p-4">
                    <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Total Nodes</CardDescription>
                    <CardTitle className="text-2xl font-bold">{allUsers.length}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <Progress value={75} className="h-1" />
                    <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> System verified</p>
                  </CardContent>
                </Card>
                <Card className="bg-accent/5 border-accent/10">
                  <CardHeader className="p-4">
                    <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Live Shards</CardDescription>
                    <CardTitle className="text-2xl font-bold">1,284</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <Progress value={45} className="h-1" />
                    <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1"><Clock className="w-3 h-3 text-accent" /> Real-time sync</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-500/5 border-orange-500/10">
                  <CardHeader className="p-4">
                    <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Revenue</CardDescription>
                    <CardTitle className="text-2xl font-bold">$12.4k</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <Progress value={90} className="h-1" />
                    <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1"><LineChart className="w-3 h-3 text-orange-500" /> +12% from last cycle</p>
                  </CardContent>
                </Card>
                <Card className="bg-green-500/5 border-green-500/10">
                  <CardHeader className="p-4">
                    <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Latency</CardDescription>
                    <CardTitle className="text-2xl font-bold">14ms</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <Progress value={10} className="h-1" />
                    <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> Optimal performance</p>
                  </CardContent>
                </Card>
              </div>
            )}

            {currentView === 'users' && isAdmin && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Operator Network</CardTitle>
                    <CardDescription>Authorized personnel connected to EchoVault.</CardDescription>
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input placeholder="Filter nodes..." className="pl-9 w-64" />
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Operator</TableHead>
                        <TableHead>Channel</TableHead>
                        <TableHead>Clearance</TableHead>
                        <TableHead>Joined</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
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
                          <TableCell className="text-[10px] text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0"><Settings className="w-4 h-4" /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {currentView === 'logs' && isAdmin && (
              <div className="space-y-4">
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="flex gap-4 p-4 rounded-lg bg-muted/30 border border-primary/5">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Database className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-grow space-y-1">
                      <p className="text-sm font-headline">Node <strong>#88{i}</strong> initiated collection cycle on "Renewable Energy"</p>
                      <p className="text-[10px] text-muted-foreground">02:4{i} PM • Global Relay #04</p>
                    </div>
                    <Badge variant="outline" className="h-5 text-[9px] uppercase">Verified</Badge>
                  </div>
                ))}
              </div>
            )}

            {currentView === 'plans' && isAdmin && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <Card>
                  <CardHeader>
                    <CardTitle>Plan Architect</CardTitle>
                    <CardDescription>Design archival access tiers.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Plan Title</Label>
                      <Input placeholder="e.g., Enterprise Shard" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Monthly Credit</Label>
                        <Input type="number" placeholder="5000" />
                      </div>
                      <div className="space-y-2">
                        <Label>Node Limit</Label>
                        <Input type="number" placeholder="5" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Price (USD)</Label>
                      <Input type="number" placeholder="49.99" />
                    </div>
                    <Button className="w-full gap-2"><Plus className="w-4 h-4" /> Forge Plan</Button>
                  </CardContent>
                </Card>
                <div className="space-y-4">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Tiers</p>
                  <Card className="bg-primary/5 border-primary/20">
                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-lg">Archivist Pro</CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <p className="text-2xl font-bold">$29/mo</p>
                      <ul className="text-xs text-muted-foreground mt-4 space-y-2">
                        <li className="flex items-center gap-2"><CheckCircle2 className="w-3 h-3 text-primary" /> 1000 AI Summaries</li>
                        <li className="flex items-center gap-2"><CheckCircle2 className="w-3 h-3 text-primary" /> Drive Sync Enabled</li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {currentView === 'payments' && isAdmin && (
              <Card>
                <CardHeader>
                  <CardTitle>Vault Transactions</CardTitle>
                  <CardDescription>Verification required for manual relay payments.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Transaction ID</TableHead>
                        <TableHead>Operator</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-mono text-[10px]">TX-9982736</TableCell>
                        <TableCell className="text-xs">operator_zero@gmail.com</TableCell>
                        <TableCell className="text-xs font-bold">$129.00</TableCell>
                        <TableCell><Badge variant="outline" className="text-orange-500 border-orange-500/20">Awaiting Signal</Badge></TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" className="h-7 text-[10px]">Verify Shard</Button>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {currentView === 'announce' && isAdmin && (
              <Card className="max-w-2xl">
                <CardHeader>
                  <CardTitle>Broadcast Relay</CardTitle>
                  <CardDescription>Transmit messages to all network nodes.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Message Protocol</Label>
                    <Input placeholder="Protocol #99: Urgent System Sync" />
                  </div>
                  <div className="space-y-2">
                    <Label>Transmission Payload</Label>
                    <textarea 
                      className="w-full h-32 rounded-md border border-input bg-background/50 px-3 py-2 text-sm focus-visible:ring-1 focus-visible:ring-primary"
                      placeholder="Enter broadcast content..."
                    />
                  </div>
                  <Button className="w-full gap-2 bg-accent hover:bg-accent/90"><Megaphone className="w-4 h-4" /> Execute Broadcast</Button>
                </CardContent>
              </Card>
            )}

            {currentView === 'settings' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Operator Profile</CardTitle>
                    <CardDescription>Manage your identity within the vault.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-4 p-4 bg-muted/20 rounded-lg">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={user.photoURL || ""} />
                        <AvatarFallback>{(user.displayName || user.email)?.[0]?.toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="flex-grow">
                        <p className="text-sm font-bold">{user.displayName || "Operator"}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                      <Button variant="outline" size="sm">Update</Button>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Security Matrix</CardTitle>
                    <CardDescription>Adjust vault access levels.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Two-Factor Authentication</Label>
                      <Badge variant="outline" className="text-green-500">Active</Badge>
                    </div>
                    <Button variant="outline" className="w-full text-xs">Reset Access Code</Button>
                  </CardContent>
                </Card>
                {isAdmin && (
                  <Card className="border-destructive/20 bg-destructive/5 md:col-span-2">
                    <CardHeader><CardTitle className="text-sm text-destructive">Nuclear Option</CardTitle></CardHeader>
                    <CardContent>
                      <Button variant="destructive" size="sm" className="w-full text-[10px] uppercase">Wipe Shard Cache</Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </main>

      <AlertDialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <AlertDialogContent className="bg-card border-primary/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-headline text-xl">Terminate Session?</AlertDialogTitle>
            <AlertDialogDescription className="font-body text-muted-foreground">
              Are you sure you want to lock the vault and logout? You will need your credentials to re-enter.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-muted hover:bg-muted/80">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleLogout}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Confirm Logout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
