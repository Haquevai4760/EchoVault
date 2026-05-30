import { config } from 'dotenv';
config();

import '@/ai/flows/suggest-archival-tags.ts';
import '@/ai/flows/summarize-archived-content.ts';