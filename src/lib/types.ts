
export type ContentType = 'video' | 'audio' | 'image' | 'document' | 'post' | 'article' | 'poster';

export interface ArchiveItem {
  id: string;
  title: string;
  source: string;
  url: string;
  contentType: ContentType;
  publishedAt: string;
  author?: string;
  summary: string;
  tags: string[];
  sentiment?: 'positive' | 'negative' | 'neutral' | 'mixed';
  categories?: string[];
  archiveStatus: 'pending' | 'archived' | 'failed' | 'duplicate' | 'restricted';
  permissionGranted: boolean;
}

export interface ArchiveReport {
  totalItems: number;
  newItems: number;
  duplicates: number;
  failedItems: number;
}
