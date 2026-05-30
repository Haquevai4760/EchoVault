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
  prompt: `You are an intelligent digital scout for EchoVault, a professional digital archive platform. 
Your task is to find REALISTIC public data related to the user's query.

User Query: "{{{query}}}"
Selected Source Node: "{{{sourceNode}}}"

Instructions:
1. The user wants to collect diverse media types including Audio (অডিও), Video (ভিডিও), Text (টেক্সট), Picture (পিকচার), and Poster (পোস্টার).
2. If the user query is in Bengali, analyze it carefully to understand the intent.
3. Identify 5-8 realistic items that exist in the public domain (News, Social Media, Archives).
4. For each item, provide a realistic title, a plausible URL, and the correct 'contentType'.
5. If the query asks for "all" (সকল) types of content for a person or topic, ensure the list is a mix of videos, articles, and images/posters.`,
});

const discoverContentFlow = ai.defineFlow(
  {
    name: 'discoverContentFlow',
    inputSchema: DiscoverContentInputSchema,
    outputSchema: DiscoverContentOutputSchema,
  },
  async (input) => {
    try {
      const { output } = await prompt(input);
      if (!output) throw new Error('No content discovered');
      return output;
    } catch (error) {
      console.error('Discovery Flow Error:', error);
      throw error;
    }
  }
);
