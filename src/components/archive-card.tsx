
"use client";

import { ArchiveItem } from "@/lib/types";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Archive, FileText, Video, ImageIcon, FileAudio, Share2, ShieldCheck, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface ArchiveCardProps {
  item: ArchiveItem;
  onArchive?: (id: string) => void;
  onSummarize?: (id: string) => void;
  onTag?: (id: string) => void;
}

export function ArchiveCard({ item, onArchive, onSummarize, onTag }: ArchiveCardProps) {
  const getIcon = (type: string) => {
    switch (type) {
      case 'video': return <Video className="w-4 h-4" />;
      case 'image': return <ImageIcon className="w-4 h-4" />;
      case 'audio': return <FileAudio className="w-4 h-4" />;
      case 'post': return <Share2 className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'archived': return <Badge variant="secondary" className="bg-green-900/50 text-green-300 border-green-800">Archived</Badge>;
      case 'duplicate': return <Badge variant="secondary" className="bg-yellow-900/50 text-yellow-300 border-yellow-800">Duplicate</Badge>;
      case 'failed': return <Badge variant="destructive">Failed</Badge>;
      case 'restricted': return <Badge variant="secondary" className="bg-red-900/50 text-red-300 border-red-800">Restricted</Badge>;
      default: return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <Card className="flex flex-col h-full transition-all hover:border-primary/50 group">
      <CardHeader className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {getStatusBadge(item.archiveStatus)}
            <span className="text-xs text-muted-foreground font-headline uppercase tracking-wider">{item.source}</span>
          </div>
          <div className="flex items-center gap-1">
            {item.permissionGranted ? 
              <ShieldCheck className="w-4 h-4 text-green-400" title="Permission Verified" /> : 
              <ShieldAlert className="w-4 h-4 text-yellow-500" title="Permission Pending" />
            }
          </div>
        </div>
        <CardTitle className="text-lg leading-snug font-headline line-clamp-2">{item.title}</CardTitle>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {getIcon(item.contentType)}
          <span>{item.contentType.charAt(0).toUpperCase() + item.contentType.slice(1)}</span>
          <span>•</span>
          <span>{item.publishedAt}</span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 flex-grow">
        <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed font-body">
          {item.summary || "No summary available. Use AI content tool to generate one."}
        </p>
        <div className="flex flex-wrap gap-1 mt-4">
          {item.tags.map(tag => (
            <Badge key={tag} variant="outline" className="text-[10px] py-0 font-headline uppercase tracking-tight">#{tag}</Badge>
          ))}
        </div>
      </CardContent>
      <CardFooter className="p-4 bg-muted/30 border-t flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs gap-1" asChild>
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-3.5 h-3.5" />
            Source
          </a>
        </Button>
        <div className="flex gap-2">
          {item.archiveStatus === 'pending' && (
            <Button 
              size="sm" 
              className="h-8 px-3 text-xs gap-1 bg-accent hover:bg-accent/80 text-white font-headline"
              onClick={() => onArchive?.(item.id)}
            >
              <Archive className="w-3.5 h-3.5" />
              Archive
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
