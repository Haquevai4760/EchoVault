import { config } from 'dotenv';
config();

import '@/ai/flows/suggest-archival-tags.ts';
import '@/ai/flows/summarize-archived-content.ts';
import '@/ai/flows/discover-content.ts';
import '@/ai/flows/extract-content.ts';
