
"use client";

import { useState, useMemo } from "react";
import { DiscoveryConsole } from "@/components/discovery-console";
import { ArchiveCard } from "@/components/archive-card";
import { ArchivalReport } from "@/components/archival-report";
import { ArchiveItem, ArchiveReport } from "@/lib/types";
import { summarizeArchivedContent } from "@/ai/flows/summarize-archived-content";
import { suggestArchivalTags } from "@/ai/flows/suggest-archival-tags";
import { discoverContent } from "@/ai/flows/discover-content";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Database, Sparkles, History, Loader2, PieChart } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useFirestore, useCollection, useDoc, useMemoFirebase } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy, where, getDocs, limit } from "firebase/firestore";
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
  const archiveItemsQuery = useMemoFirebase(() => {
    if (!db) return null;
    return query(collection(db, "archiveItems"), orderBy("publishedAt", "desc"), limit(50));
  }, [db]);

  const { data: items = [] } = useCollection<ArchiveItem>(archiveItemsQuery);
  const { data: report = INITIAL_REPORT } = useDoc<ArchiveReport>(
    db ? doc(db, "reports", "summary") : null
  );

  const checkDuplicate = async (url: string) => {
    if (!db) return false;
    const q = query(collection(db, "archiveItems"), where("url", "==", url));
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  };

  const updateReportStat = (field: keyof ArchiveReport, increment: number = 1) => {
    if (!db) return;
    const reportRef = doc(db, "reports", "summary");
    const currentVal = (report as any)?.[field] || 0;
    setDoc(reportRef, { [field]: currentVal + increment }, { merge: true }).catch(async (error) => {
      errorEmitter.emit('permission-error', new FirestorePermissionError({
        path: reportRef.path,
        operation: 'write',
      }));
    });
  };

  const handleDiscover = async (searchQuery: string) => {
    if (!db) return;
    setIsSearching(true);
    
    try {
      const discoveryRes = await discoverContent({ query: searchQuery });
      let newCount = 0;
      let dupCount = 0;

      for (const discovered of discoveryRes.items) {
        const isDuplicate = await checkDuplicate(discovered.url);
        
        if (isDuplicate) {
          dupCount++;
          continue;
        }

        const newId = `harvest-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        const newItem: ArchiveItem = {
          id: newId,
          title: discovered.title,
          source: discovered.source,
          url: discovered.url,
          contentType: discovered.contentType as any,
          publishedAt: discovered.publishedAt,
          summary: "",
          tags: ["pending-review"],
          archiveStatus: "pending",
          permissionGranted: true,
        };

        const docRef = doc(db, "archiveItems", newId);
        setDoc(docRef, newItem).catch(async (error) => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({
            path: docRef.path,
            operation: 'create',
            requestResourceData: newItem,
          }));
        });
        newCount++;
      }

      if (dupCount > 0) updateReportStat('duplicates', dupCount);
      if (newCount > 0) updateReportStat('newItems', newCount);

      toast({
        title: "Harvesting Complete",
        description: `New items: ${newCount}, Duplicates: ${dupCount}.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Harvesting Failed",
        description: "AI discovery failed. Please try again.",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleArchive = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item || !db) return;

    const itemRef = doc(db, "archiveItems", id);
    
    try {
      const summaryRes = await summarizeArchivedContent({
        title: item.title,
        contentType: item.contentType,
        fullContent: `Content analysis for ${item.title} from source ${item.source}. Validating metadata and permissions...`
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
        archiveStatus: 'archived'
      }).catch(async (error) => {
        errorEmitter.emit('permission-error', new FirestorePermissionError({
          path: itemRef.path,
          operation: 'update',
          requestResourceData: { archiveStatus: 'archived' },
        }));
      });

      updateReportStat('totalItems', 1);
      updateReportStat('newItems', -1);

      toast({
        title: "Archived Successfully",
        description: `"${item.title}" is now permanently stored in the vault.`,
      });
    } catch (error) {
      updateDoc(itemRef, { archiveStatus: 'failed' });
      updateReportStat('failedItems', 1);
      toast({
        variant: "destructive",
        title: "Processing Failed",
        description: "AI could not process this item.",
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
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline">
            <PieChart className="w-4 h-4" />
            Analytics
          </button>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-muted/30 p-4 rounded-lg border border-primary/10">
            <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground mb-1">Vault Status</div>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
              Cloud Database Active
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg">Discovery Console</h2>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border">
                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                Processing Queue: {report?.newItems || 0}
            </div>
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
                  <p className="text-sm text-muted-foreground">Detected content ready for archival processing.</p>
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
                  <p className="text-muted-foreground font-headline">No harvest items found. Start by entering a query above.</p>
                </div>
              )}
            </section>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
