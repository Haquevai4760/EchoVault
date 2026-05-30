
"use client";

import { useState, useEffect } from "react";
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

// Mock initial data
const INITIAL_REPORT: ArchiveReport = {
  totalItems: 124,
  newItems: 12,
  duplicates: 45,
  failedItems: 3,
};

const MOCK_RESULTS: ArchiveItem[] = [
  {
    id: "v-001",
    title: "The Future of Digital Archiving: Challenges and Solutions in 2024",
    source: "TechJournal",
    url: "https://example.com/archiving-2024",
    contentType: "video",
    publishedAt: "2024-03-15",
    summary: "",
    tags: ["archiving", "digital-preservation"],
    archiveStatus: "pending",
    permissionGranted: true,
  },
  {
    id: "a-002",
    title: "Global Environmental Report: Q1 Findings on Ocean Plastic",
    source: "EcoWatch",
    url: "https://example.com/eco-report",
    contentType: "article",
    publishedAt: "2024-02-28",
    summary: "",
    tags: ["environment", "oceans"],
    archiveStatus: "pending",
    permissionGranted: false,
  },
  {
    id: "p-003",
    title: "Announcement of the New Global Tech Alliance for AI Safety",
    source: "Twitter/X",
    url: "https://twitter.com/tech-alliance",
    contentType: "post",
    publishedAt: "2024-03-10",
    summary: "",
    tags: ["AI", "safety"],
    archiveStatus: "pending",
    permissionGranted: true,
  }
];

export default function EchoVaultDashboard() {
  const [isSearching, setIsSearching] = useState(false);
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [report, setReport] = useState<ArchiveReport>(INITIAL_REPORT);
  const { toast } = useToast();

  const handleDiscover = async (query: string) => {
    setIsSearching(true);
    // Simulate API call for data harvesting
    setTimeout(() => {
      setItems(MOCK_RESULTS);
      setIsSearching(false);
      toast({
        title: "Harvesting Complete",
        description: `Successfully identified ${MOCK_RESULTS.length} potential archival items for '${query}'.`,
      });
    }, 2000);
  };

  const handleArchive = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;

    setItems(prev => prev.map(i => i.id === id ? { ...i, archiveStatus: 'pending' } : i));

    try {
      // Step 1: AI Content Summary
      const summaryRes = await summarizeArchivedContent({
        title: item.title,
        contentType: item.contentType,
        fullContent: `This is a placeholder for the full content retrieved from ${item.url}. The metadata shows this was published on ${item.publishedAt} by ${item.source}. It discusses themes related to ${item.tags.join(', ')}.`
      });

      // Step 2: AI Smart Tagging
      const tagsRes = await suggestArchivalTags({
        title: item.title,
        summary: summaryRes.summary,
        contentType: item.contentType
      });

      setItems(prev => prev.map(i => i.id === id ? { 
        ...i, 
        summary: summaryRes.summary, 
        tags: tagsRes.tags,
        sentiment: tagsRes.sentiment,
        categories: tagsRes.categories,
        archiveStatus: 'archived'
      } : i));

      setReport(prev => ({
        ...prev,
        totalItems: prev.totalItems + 1,
        newItems: prev.newItems + 1,
      }));

      toast({
        title: "Item Archived",
        description: `AI successfully summarized and tagged "${item.title}"`,
      });
    } catch (error) {
      setItems(prev => prev.map(i => i.id === id ? { ...i, archiveStatus: 'failed' } : i));
      toast({
        variant: "destructive",
        title: "Archiving Failed",
        description: "An error occurred during AI content processing.",
      });
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Side Navigation Sidebar */}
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
            <ShieldCheck className="w-4 h-4" />
            Compliance Center
          </button>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-muted/30 p-4 rounded-lg border border-primary/10">
            <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground mb-1">Vault Capacity</div>
            <div className="h-1 w-full bg-secondary rounded-full overflow-hidden mb-2">
              <div className="h-full bg-primary w-2/3"></div>
            </div>
            <div className="text-[10px] text-muted-foreground">67.4 GB of 100 GB used</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-grow flex flex-col h-full relative">
        {/* Subtle decorative elements */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 blur-[120px] rounded-full pointer-events-none -z-10"></div>
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-accent/5 blur-[100px] rounded-full pointer-events-none -z-10"></div>

        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="font-headline font-semibold text-lg">Discovery & Harvest</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full border">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
              Agent Active
            </div>
          </div>
        </header>

        <ScrollArea className="flex-grow">
          <div className="max-w-6xl mx-auto p-8 space-y-8 pb-20">
            
            {/* Archival Report Dashboard */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-headline uppercase tracking-widest text-muted-foreground">Operational Statistics</h3>
                <span className="text-xs text-accent font-headline">Updated real-time</span>
              </div>
              <ArchivalReport report={report} />
            </section>

            {/* Discovery Console */}
            <section>
              <DiscoveryConsole onDiscover={handleDiscover} isSearching={isSearching} />
            </section>

            <Separator className="opacity-50" />

            {/* Results / Archive List */}
            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-headline font-bold">Harvested Public Data</h3>
                  <p className="text-sm text-muted-foreground">Review and prepare discovered content for the permanent archive.</p>
                </div>
                <Tabs defaultValue="all" className="w-auto">
                  <TabsList className="bg-muted/50 border h-9">
                    <TabsTrigger value="all" className="text-xs h-7">All Results</TabsTrigger>
                    <TabsTrigger value="pending" className="text-xs h-7">Pending</TabsTrigger>
                    <TabsTrigger value="archived" className="text-xs h-7">Archived</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {items.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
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
                  {isSearching ? (
                    <div className="flex flex-col items-center gap-4">
                      <Loader2 className="w-12 h-12 text-primary animate-spin" />
                      <div className="text-center">
                        <p className="font-headline font-medium">Scanning public domains...</p>
                        <p className="text-sm text-muted-foreground">Identifying metadata and permissions</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4 text-center max-w-sm">
                      <div className="w-16 h-16 bg-muted/30 rounded-full flex items-center justify-center mb-2">
                        <Database className="w-8 h-8 text-muted-foreground/50" />
                      </div>
                      <p className="font-headline font-medium text-lg">No Items Harvested Yet</p>
                      <p className="text-sm text-muted-foreground font-body">Use the Discovery Console above to scan for public data related to your target entities.</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
