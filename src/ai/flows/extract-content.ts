'use server';
/**
 * @fileOverview A Genkit flow for extracting (simulating scraping) full text from a discovered URL.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ExtractContentInputSchema = z.object({
  url: z.string().describe('The URL of the content to extract.'),
  title: z.string().describe('The title of the content.'),
});
export type ExtractContentInput = z.infer<typeof ExtractContentInputSchema>;

const ExtractContentOutputSchema = z.object({
  fullText: z.string().describe('The extracted full text of the article or post.'),
  metadata: z.record(z.string()).describe('Extracted metadata from the source.'),
});
export type ExtractContentOutput = z.infer<typeof ExtractContentOutputSchema>;

export async function extractContent(input: ExtractContentInput): Promise<ExtractContentOutput> {
  return extractContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractContentPrompt',
  input: { schema: ExtractContentInputSchema },
  output: { schema: ExtractContentOutputSchema },
  prompt: `You are an AI data extractor. Given the following content metadata, simulate the process of "scraping" or extracting the full text from the source.

Title: {{{title}}}
URL: {{{url}}}

Generate a realistic 300-500 word full text representing the actual content found at this URL. Include factual details, quotes (if applicable), and a structured narrative. 
Also, generate some realistic metadata like "wordCount", "readingTime", and "language".`,
});

const extractContentFlow = ai.defineFlow(
  {
    name: 'extractContentFlow',
    inputSchema: ExtractContentInputSchema,
    outputSchema: ExtractContentOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
