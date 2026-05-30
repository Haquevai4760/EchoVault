'use server';
/**
 * @fileOverview This file implements a Genkit flow to suggest archival tags, sentiment, and categories for content.
 *
 * - suggestArchivalTags - A function that handles the process of suggesting archival tags.
 * - SuggestArchivalTagsInput - The input type for the suggestArchivalTags function.
 * - SuggestArchivalTagsOutput - The return type for the suggestArchivalTags function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SuggestArchivalTagsInputSchema = z.object({
  title: z.string().describe('The title of the content.'),
  summary: z
    .string()
    .describe('A concise summary of the content to be tagged.'),
  contentType: z
    .string()
    .describe('The type of content (e.g., "video", "article", "post").'),
});
export type SuggestArchivalTagsInput = z.infer<
  typeof SuggestArchivalTagsInputSchema
>;

const SuggestArchivalTagsOutputSchema = z.object({
  tags: z.array(z.string()).describe('A list of relevant tags for the content.'),
  sentiment: z
    .enum(['positive', 'negative', 'neutral', 'mixed'])
    .describe('The overall sentiment of the content.'),
  categories: z
    .array(z.string())
    .describe('A list of categories that describe the content.'),
});
export type SuggestArchivalTagsOutput = z.infer<
  typeof SuggestArchivalTagsOutputSchema
>;

export async function suggestArchivalTags(
  input: SuggestArchivalTagsInput
): Promise<SuggestArchivalTagsOutput> {
  return suggestArchivalTagsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestArchivalTagsPrompt',
  input: { schema: SuggestArchivalTagsInputSchema },
  output: { schema: SuggestArchivalTagsOutputSchema },
  prompt: `You are an AI assistant specialized in digital archiving and content analysis. Your task is to analyze the provided content details and suggest relevant archival tags, determine the overall sentiment, and identify appropriate categories.

Analyze the following content:
Title: {{{title}}}
Summary: {{{summary}}}
Content Type: {{{contentType}}}

Based on the above information, provide a list of 5-10 relevant tags, the overall sentiment (positive, negative, neutral, or mixed), and a list of 1-3 categories that best describe the content. Ensure the tags and categories are concise and useful for archival purposes.`,
});

const suggestArchivalTagsFlow = ai.defineFlow(
  {
    name: 'suggestArchivalTagsFlow',
    inputSchema: SuggestArchivalTagsInputSchema,
    outputSchema: SuggestArchivalTagsOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
