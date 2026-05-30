
"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, Database, Globe, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface DiscoveryConsoleProps {
  onDiscover: (query: string) => void;
  isSearching: boolean;
}

export function DiscoveryConsole({ onDiscover, isSearching }: DiscoveryConsoleProps) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onDiscover(query);
    }
  };

  return (
    <Card className="bg-card/50 border-primary/20 shadow-2xl overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-accent to-primary"></div>
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-5 h-5 text-primary" />
          <CardTitle className="font-headline tracking-tight text-xl">Discovery Console</CardTitle>
        </div>
        <CardDescription className="text-muted-foreground/80">
          Define target entities, keywords, or topics to begin the digital harvesting process.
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
              <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-headline uppercase tracking-wider text-muted-foreground" type="button">
                <Globe className="w-3.5 h-3.5" />
                Public Web
              </Button>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-headline uppercase tracking-wider text-muted-foreground" type="button">
                <Filter className="w-3.5 h-3.5" />
                Metadata Filters
              </Button>
            </div>
            <Button 
              className="h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-headline uppercase tracking-widest text-xs" 
              type="submit"
              disabled={isSearching || !query.trim()}
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Harvesting...
                </>
              ) : (
                "Harvest Data"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
