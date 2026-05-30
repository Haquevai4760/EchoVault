"use client";

import { useState, useMemo } from "react";
import { DiscoveryConsole } from "@/components/discovery-console";
import { ArchiveCard } from "@/components/archive-card";
import { ArchivalReport } from "@/components/archival-report";
import { ArchiveItem, ArchiveReport } from "@/lib/types";
import { summarizeArchivedContent } from "@/ai/flows/summarize-archived-content";
import { suggestArchivalTags } from "@/ai/flows/suggest-archival-tags";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShieldCheck, History, Database, Sparkles, Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useFirestore, useCollection, useDoc } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy } from "firebase/firestore";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";

const INITIAL_REPORT: ArchiveReport = {
  totalItems: 0,
  newItems: 0,
  duplicates: 0,
  failedItems: 0,
};

export default function EchoVaultDashboard() {
  const [isSearching, setIsSearching] = useState(false);
  const { toast } = useToast();
  const db = useFirestore();

  // Firestore Data
  const archiveItemsQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, "archiveItems"), orderBy("publishedAt", "desc"));
  }, [db]);

  const { data: items = [] } = useCollection<ArchiveItem>(archiveItemsQuery);
  const { data: report = INITIAL_REPORT } = useDoc<ArchiveReport>(
    db ? doc(db, "reports", "summary") : null
  );

  const handleDiscover = async (searchQuery: string) => {
    if (!db) return;
    setIsSearching(true);
    
    const newId = `harvest-${Date.now()}`;
    const newItem: ArchiveItem = {
      id: newId,
      title: `Discovered content for "${searchQuery}"`,
      source: "Public Web",
      url: `https://example.com/search?q=${encodeURIComponent(searchQuery)}`,
      contentType: "article",
      publishedAt: new Date().toISOString().split('T')[0],
      summary: "",
      tags: ["pending-review"],
      archiveStatus: "pending",
      permissionGranted: true,
    };

    const docRef = doc(db, "archiveItems", newId);
    setDoc(docRef, newItem)
      .catch(async (error) => {
        const permissionError = new FirestorePermissionError({
          path: docRef.path,
          operation: 'create',
          requestResourceData: newItem,
        });
        errorEmitter.emit('permission-error', permissionError);
      });

    setTimeout(() => {
      setIsSearching(false);
      toast({
        title: "Harvesting Complete",
        description: `Identified potential archival item for '${searchQuery}'.`,
      });
    }, 1500);
  };

  const handleArchive = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item || !db) return;

    const itemRef = doc(db, "archiveItems", id);
    
    // Update UI state to processing
    updateDoc(itemRef, { archiveStatus: 'pending' })
      .catch(async (error) => {
        const permissionError = new FirestorePermissionError({
          path: itemRef.path,
          operation: 'update',
          requestResourceData: { archiveStatus: 'pending' },
        });
        errorEmitter.emit('permission-error', permissionError);
      });

    try {
      // AI Processing
      const summaryRes = await summarizeArchivedContent({
        title: item.title,
        contentType: item.contentType,
        fullContent: `Content retrieved from ${item.url}. Metadata analysis for ${item.source}.`
      });

      const tagsRes = await suggestArchivalTags({
        title: item.title,
        summary: summaryRes.summary,
        contentType: item.contentType
      });

      // Update Firestore with AI results
      updateDoc(itemRef, { 
        summary: summaryRes.summary, 
        tags: tagsRes.tags,
        sentiment: tagsRes.sentiment,
        categories: tagsRes.categories,
        archiveStatus: 'archived'
      }).catch(async (error) => {
        const permissionError = new FirestorePermissionError({
          path: itemRef.path,
          operation: 'update',
          requestResourceData: { archiveStatus: 'archived' },
        });
        errorEmitter.emit('permission-error', permissionError);
      });

      // Update global report
      const reportRef = doc(db, "reports", "summary");
      setDoc(reportRef, {
        totalItems: (report?.totalItems || 0) + 1,
        newItems: (report?.newItems || 0) + 1,
        duplicates: report?.duplicates || 0,
        failedItems: report?.failedItems || 0
      }, { merge: true }).catch(async (error) => {
        const permissionError = new FirestorePermissionError({
          path: reportRef.path,
          operation: 'write',
        });
        errorEmitter.emit('permission-error', permissionError);
      });

      toast({
        title: "Item Archived",
        description: `AI processed "${item.title}" successfully.`,
      });
    } catch (error) {
      updateDoc(itemRef, { archiveStatus: 'failed' })
        .catch(async (err) => {
          const permissionError = new FirestorePermissionError({
            path: itemRef.path,
            operation: 'update',
          });
          errorEmitter.emit('permission-error', permissionError);
        });
      toast({
        variant: "destructive",
        title: "Archiving Failed",
        description: "An error occurred during AI processing.",
      });
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside className="w-64 border-r bg-sidebar flex flex-col hidden lg:flex">
        <div className="p-6">
          <div className="flex items-center gap-2 text-primary mb-1">
            <Database className="w-6 h-6" />
            <h1 className="text-xl font-headline font-bold tracking-tighter">EchoVault</h1>
          </div>
          <p className="text-[10px] text-muted-foreground font-headline uppercase tracking-[0.2em]">Digital Archive Agent</p>
        </div>
        
        <div className="flex-grow p-4 space-y-2">
          <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground/60 mb-2 px-2">Main Console</div>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md bg-primary/10 text-primary font-headline">
            <Sparkles className="w-4 h-4" />
            Discover & Harvest
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline">
            <History className="w-4 h-4" />
            Archive History
          </button>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-muted/30 p-4 rounded-lg border border-primary/10">
            <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground mb-1">Vault Status</div>
            <div className="text-xs text-muted-foreground">Connected to Firestore Cloud</div>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg">Discovery Console</h2>
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
            Real-time Sync Active
          </div>
        </header>

        <ScrollArea className="flex-grow">
          <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
            <section className="space-y-4">
              <ArchivalReport report={report || INITIAL_REPORT} />
            </section>

            <section>
              <DiscoveryConsole onDiscover={handleDiscover} isSearching={isSearching} />
            </section>

            <Separator className="opacity-50" />

            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-headline font-bold">Live Harvest Feed</h3>
                  <p className="text-sm text-muted-foreground">Recent items discovered and pending archival.</p>
                </div>
              </div>

              {(items && items.length > 0) ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map(item => (
                    <ArchiveCard 
                      key={item.id} 
                      item={item} 
                      onArchive={handleArchive}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-muted rounded-2xl bg-muted/5">
                  <Database className="w-12 h-12 text-muted-foreground/30 mb-4" />
                  <p className="text-muted-foreground font-headline">Waiting for incoming data...</p>
                </div>
              )}
            </section>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
