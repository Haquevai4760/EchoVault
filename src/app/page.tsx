
"use client";

import { useState } from "react";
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
import { Database, Sparkles, History, Loader2, PieChart, Activity, BookOpen, Info, ArrowRight } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useFirestore, useCollection, useDoc, useMemoFirebase } from "@/firebase";
import { collection, doc, setDoc, updateDoc, query, orderBy, where, getDocs, limit, serverTimestamp } from "firebase/firestore";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const INITIAL_REPORT: ArchiveReport = {
  totalItems: 0,
  newItems: 0,
  duplicates: 0,
  failedItems: 0,
};

export default function EchoVaultDashboard() {
  const [isSearching, setIsSearching] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const { toast } = useToast();
  const db = useFirestore();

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
    const currentReport = report || INITIAL_REPORT;
    const currentVal = (currentReport as any)?.[field] || 0;
    setDoc(reportRef, { [field]: Math.max(0, currentVal + increment) }, { merge: true }).catch(async (error) => {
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
        description: `Found ${newCount} new items. Identifed ${dupCount} duplicates.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Harvesting Failed",
        description: "AI discovery agent encountered an error.",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleArchive = async (id: string) => {
    const item = items?.find(i => i.id === id);
    if (!item || !db) return;

    setProcessingId(id);
    const itemRef = doc(db, "archiveItems", id);
    
    try {
      const extractRes = await extractContent({
        url: item.url,
        title: item.title,
      });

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
          requestResourceData: { archiveStatus: 'archived' },
        }));
      });

      updateReportStat('totalItems', 1);
      updateReportStat('newItems', -1);

      toast({
        title: "Successfully Archived",
        description: `"${item.title}" processed and secured in vault.`,
      });
    } catch (error) {
      updateDoc(itemRef, { archiveStatus: 'failed' });
      updateReportStat('failedItems', 1);
      toast({
        variant: "destructive",
        title: "Processing Failed",
        description: "Content extraction or analysis failed.",
      });
    } finally {
      setProcessingId(null);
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
          <p className="text-[10px] text-muted-foreground font-headline uppercase tracking-[0.2em]">Archival Data Agent</p>
        </div>
        
        <div className="flex-grow p-4 space-y-2">
          <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground/60 mb-2 px-2">Operator Panel</div>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md bg-primary/10 text-primary font-headline">
            <Sparkles className="w-4 h-4" />
            Harvest Feed
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline">
            <Activity className="w-4 h-4" />
            Live Scraper
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors font-headline">
            <PieChart className="w-4 h-4" />
            Vault Analytics
          </button>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-muted/30 p-4 rounded-lg border border-primary/10">
            <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground mb-1">Storage Node</div>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
              Firestore Connected
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col h-full relative">
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-headline font-semibold text-lg">Digital Archive Console</h2>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                <Loader2 className={cn("w-3 h-3 text-primary", isSearching || processingId ? "animate-spin" : "")} />
                Agent Status: {isSearching ? "Searching..." : processingId ? "Processing Content..." : "Idle"}
            </div>
          </div>
        </header>

        <ScrollArea className="flex-grow">
          <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
            {/* Quick Start Guide */}
            <Card className="bg-primary/5 border-primary/20 overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg font-headline">Operator Manual: How to use EchoVault</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="step-1" className="border-primary/10">
                    <AccordionTrigger className="text-sm font-headline hover:no-underline">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">1</span>
                        Harvest Data from Public Web
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground pl-9 font-body leading-relaxed">
                      Enter any topic, entity, or keyword in the **Discovery Console** below (e.g., "Global Climate Policy"). 
                      The AI Agent will scour the public web to find relevant articles, reports, and posts. 
                      Found items will appear in the **Harvester Results** as "Pending Discovery".
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="step-2" className="border-primary/10">
                    <AccordionTrigger className="text-sm font-headline hover:no-underline">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">2</span>
                        Initiate Archival Processing
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground pl-9 font-body leading-relaxed">
                      Click the **Archive** button on any discovered item. This triggers the AI Pipeline:
                      <ul className="list-disc pl-4 mt-2 space-y-1">
                        <li><strong>Extraction:</strong> Scrapes the full text and metadata from the source.</li>
                        <li><strong>Summarization:</strong> Generates a concise summary of the content.</li>
                        <li><strong>Intelligence:</strong> Suggests tags, sentiment, and categories for the vault.</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="step-3" className="border-none">
                    <AccordionTrigger className="text-sm font-headline hover:no-underline">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">3</span>
                        Secure in Digital Vault
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="text-xs text-muted-foreground pl-9 font-body leading-relaxed">
                      Once processed, the item status changes to **Archived**. 
                      All extracted data is permanently persisted in the Firestore database. 
                      You can monitor the health of your archive in the **Operational Statistics** panel.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <section>
              <div className="flex items-center gap-2 mb-4">
                <Info className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">Operational Statistics</h3>
              </div>
              <ArchivalReport report={report || INITIAL_REPORT} />
            </section>

            <section>
              <DiscoveryConsole onDiscover={handleDiscover} isSearching={isSearching} />
            </section>

            <Separator className="opacity-30" />

            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-headline font-bold">Harvester Results</h3>
                  <p className="text-sm text-muted-foreground">Real-time public data feed discovered by AI scout.</p>
                </div>
              </div>

              {items && items.length > 0 ? (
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
                  <Database className="w-12 h-12 text-primary/20 mb-4" />
                  <p className="text-muted-foreground font-headline text-center max-w-xs">
                    The feed is empty. Start a new harvest in the Discovery Console.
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
