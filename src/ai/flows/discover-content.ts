
'use server';
/**
 * @fileOverview A Genkit flow for discovering potential archival content based on a search query.
 *
 * - discoverContent - A function that generates a list of potential archive items.
 * - DiscoverContentInput - The input type for the discoverContent function.
 * - DiscoverContentOutput - The return type for the discoverContent function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const DiscoveredItemSchema = z.object({
  title: z.string().describe('The title of the discovered content.'),
  source: z.string().describe('The name of the source (e.g., Reuters, BBC, TechCrunch, Twitter, SoundCloud, YouTube).'),
  url: z.string().describe('A realistic URL for the content.'),
  contentType: z.enum(['video', 'audio', 'image', 'document', 'post', 'article', 'poster']),
  publishedAt: z.string().describe('Estimated publication date in YYYY-MM-DD format.'),
  author: z.string().optional().describe('The author or creator of the content.'),
});

const DiscoverContentInputSchema = z.object({
  query: z.string().describe('The search topic or keyword provided by the user.'),
  sourceNode: z.string().optional().describe('The relay source selected by the user (e.g., Public Web, Social Shards).'),
});
export type DiscoverContentInput = z.infer<typeof DiscoverContentInputSchema>;

const DiscoverContentOutputSchema = z.object({
  items: z.array(DiscoveredItemSchema).describe('A list of discovered potential archive items.'),
});
export type DiscoverContentOutput = z.infer<typeof DiscoverContentOutputSchema>;

export async function discoverContent(input: DiscoverContentInput): Promise<DiscoverContentOutput> {
  return discoverContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'discoverContentPrompt',
  input: { schema: DiscoverContentInputSchema },
  output: { schema: DiscoverContentOutputSchema },
  prompt: `You are an intelligent digital scout for EchoVault. Your task is to find REALISTIC public data related to the user's query.

User Query: "{{{query}}}"
Selected Source Node: "{{{sourceNode}}}"

The user wants to collect various media types including অডিও (audio), ভিডিও (video), টেক্সট (text), পিকচার (picture), and পোস্টার (poster). 
If the query mentions specific formats (like "audio" or "video"), prioritize those. 

Generate 5-8 items that represent real-world content. For example:
- If searching for a person, find their official posts (Social Shards), interviews (Video), news (Public Web), or commemorative posters (Image/Poster).
- Provide realistic titles and URLs. 
- Ensure the 'contentType' matches the nature of the content.`,
});

const discoverContentFlow = ai.defineFlow(
  {
    name: 'discoverContentFlow',
    inputSchema: DiscoverContentInputSchema,
    outputSchema: DiscoverContentOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
