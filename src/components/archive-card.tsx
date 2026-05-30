
"use client";

import { ArchiveItem } from "@/lib/types";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Archive, FileText, Video, ImageIcon, FileAudio, Share2, ShieldCheck, ShieldAlert, Loader2, Frame } from "lucide-react";
import { cn } from "@/lib/utils";

interface ArchiveCardProps {
  item: ArchiveItem;
  onArchive?: (id: string) => void;
  isProcessing?: boolean;
}

export function ArchiveCard({ item, onArchive, isProcessing }: ArchiveCardProps) {
  const getIcon = (type: string) => {
    switch (type) {
      case 'video': return <Video className="w-4 h-4" />;
      case 'image': return <ImageIcon className="w-4 h-4" />;
      case 'audio': return <FileAudio className="w-4 h-4" />;
      case 'post': return <Share2 className="w-4 h-4" />;
      case 'poster': return <Frame className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'archived': return <Badge variant="secondary" className="bg-green-500/10 text-green-400 border-green-500/20">Archived</Badge>;
      case 'duplicate': return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-400 border-yellow-500/20">Duplicate</Badge>;
      case 'failed': return <Badge variant="destructive">Process Failed</Badge>;
      case 'restricted': return <Badge variant="secondary" className="bg-red-500/10 text-red-400 border-red-500/20">Restricted</Badge>;
      default: return <Badge variant="outline" className="border-primary/30 text-primary/70">Pending Discovery</Badge>;
    }
  };

  return (
    <Card className={cn(
      "flex flex-col h-full transition-all duration-300 border-primary/10 hover:border-primary/40 group",
      isProcessing ? "ring-2 ring-primary ring-offset-2 ring-offset-background opacity-80" : ""
    )}>
      <CardHeader className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {getStatusBadge(item.archiveStatus)}
            <span className="text-[10px] text-muted-foreground font-headline uppercase tracking-wider">{item.source}</span>
          </div>
          <div className="flex items-center gap-1">
            {item.permissionGranted ? 
              <ShieldCheck className="w-4 h-4 text-green-500/50" title="Permission Verified" /> : 
              <ShieldAlert className="w-4 h-4 text-yellow-500/50" title="Permission Pending" />
            }
          </div>
        </div>
        <CardTitle className="text-base leading-snug font-headline line-clamp-2 min-h-[2.5rem]">{item.title}</CardTitle>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-headline uppercase">
          {getIcon(item.contentType)}
          <span>{item.contentType}</span>
          <span>•</span>
          <span>{item.publishedAt}</span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 flex-grow">
        <p className="text-xs text-muted-foreground line-clamp-4 leading-relaxed font-body">
          {item.summary || "Pending analysis... Run agent to extract and summarize content."}
        </p>
        <div className="flex flex-wrap gap-1 mt-4">
          {item.tags.map(tag => (
            <Badge key={tag} variant="outline" className="text-[9px] py-0 px-1.5 font-headline uppercase tracking-tighter bg-muted/50">#{tag}</Badge>
          ))}
        </div>
      </CardContent>
      <CardFooter className="p-3 bg-muted/10 border-t flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" className="h-7 px-2 text-[10px] gap-1 hover:bg-primary/5" asChild>
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-3 h-3" />
            Source
          </a>
        </Button>
        <div className="flex gap-2">
          {item.archiveStatus === 'pending' && (
            <Button 
              size="sm" 
              className="h-7 px-3 text-[10px] gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-headline uppercase tracking-widest"
              onClick={() => onArchive?.(item.id)}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Processing
                </>
              ) : (
                <>
                  <Archive className="w-3 h-3" />
                  Archive
                </>
              )}
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
