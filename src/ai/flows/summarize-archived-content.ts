'use server';
/**
 * @fileOverview A Genkit flow for summarizing various types of archived content.
 *
 * - summarizeArchivedContent - A function that takes content details and generates a concise summary.
 * - SummarizeArchivedContentInput - The input type for the summarizeArchivedContent function.
 * - SummarizeArchivedContentOutput - The return type for the summarizeArchivedContent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeArchivedContentInputSchema = z.object({
  title: z.string().describe('The title of the content being summarized.'),
  contentType: z.string().describe('The type of content (e.g., article, video transcript, social media post).'),
  fullContent: z.string().describe('The full text content to be summarized.'),
});
export type SummarizeArchivedContentInput = z.infer<typeof SummarizeArchivedContentInputSchema>;

const SummarizeArchivedContentOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the provided content.'),
});
export type SummarizeArchivedContentOutput = z.infer<typeof SummarizeArchivedContentOutputSchema>;

export async function summarizeArchivedContent(input: SummarizeArchivedContentInput): Promise<SummarizeArchivedContentOutput> {
  return summarizeArchivedContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeArchivedContentPrompt',
  input: {schema: SummarizeArchivedContentInputSchema},
  output: {schema: SummarizeArchivedContentOutputSchema},
  prompt: `You are an expert digital archivist tasked with summarizing various types of content for quick understanding.
Your goal is to provide a concise, accurate, and relevant summary that captures the main points and relevance of the content.

Content Type: {{{contentType}}}
Title: {{{title}}}

Full Content:
{{{fullContent}}}

Based on the above, generate a concise summary. The summary should be approximately 3-5 sentences long, focusing on the core message and key details.
`,
});

const summarizeArchivedContentFlow = ai.defineFlow(
  {
    name: 'summarizeArchivedContentFlow',
    inputSchema: SummarizeArchivedContentInputSchema,
    outputSchema: SummarizeArchivedContentOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
