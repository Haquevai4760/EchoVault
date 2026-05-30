
"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, Database, Globe, Filter, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DiscoveryConsoleProps {
  onDiscover: (query: string, options: { source: string; filter: string }) => void;
  isSearching: boolean;
}

export function DiscoveryConsole({ onDiscover, isSearching }: DiscoveryConsoleProps) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("Public Web");
  const [activeFilter, setActiveFilter] = useState("All Content");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onDiscover(query, { source, filter: activeFilter });
    }
  };

  const sources = ["Public Web", "News Archives", "Social Shards", "Academic Nodes"];
  const filters = ["All Content", "Video", "Audio", "Image", "Poster", "Article", "Document"];

  return (
    <Card className="bg-card/50 border-primary/20 shadow-2xl overflow-hidden relative">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-accent to-primary"></div>
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-5 h-5 text-primary" />
          <CardTitle className="font-headline tracking-tight text-xl">Archive Discovery</CardTitle>
        </div>
        <CardDescription className="text-muted-foreground/80 font-body">
          Define target entities, keywords, or topics to begin the archival collection cycle.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <Input 
              placeholder="e.g., 'Amnesty International', 'Renewable Energy Policy 2024'" 
              className="pl-10 h-12 bg-background/50 border-primary/30 focus-visible:ring-primary/50 text-lg font-headline"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isSearching}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-9 gap-1.5 text-[10px] font-headline uppercase tracking-wider text-muted-foreground border-primary/20 hover:border-primary/50">
                    <Globe className="w-3.5 h-3.5" />
                    {source}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-card border-primary/20">
                  <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">Select Archive Source</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {sources.map(s => (
                    <DropdownMenuItem key={s} onClick={() => setSource(s)} className="text-xs flex justify-between">
                      {s} {source === s && <Check className="w-3 h-3 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-9 gap-1.5 text-[10px] font-headline uppercase tracking-wider text-muted-foreground border-primary/20 hover:border-primary/50">
                    <Filter className="w-3.5 h-3.5" />
                    {activeFilter}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-card border-primary/20">
                  <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">Content Filters</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {filters.map(f => (
                    <DropdownMenuItem key={f} onClick={() => setActiveFilter(f)} className="text-xs flex justify-between">
                      {f} {activeFilter === f && <Check className="w-3 h-3 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Button 
              className="h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-headline uppercase tracking-widest text-xs" 
              type="submit"
              disabled={isSearching || !query.trim()}
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Indexing...
                </>
              ) : (
                "Index Content"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
