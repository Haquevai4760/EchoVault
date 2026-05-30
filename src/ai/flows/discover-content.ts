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
  source: z.string().describe('The name of the source (e.g., YouTube, The Guardian, Twitter).'),
  url: z.string().describe('A realistic URL for the content.'),
  contentType: z.enum(['video', 'audio', 'image', 'document', 'post', 'article']),
  publishedAt: z.string().describe('Estimated publication date in YYYY-MM-DD format.'),
});

const DiscoverContentInputSchema = z.object({
  query: z.string().describe('The search topic or keyword provided by the user.'),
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
  prompt: `You are an intelligent digital scout. Your job is to identify interesting public data and content for a digital archive based on a user's interest.

User Query: "{{{query}}}"

Generate 3-5 realistic (but simulated) items that might exist on the public web related to this query. For each item, provide a title, a source name, a plausible URL, a content type, and a publication date. Ensure the content types are varied if possible.`,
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
