import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [
    googleAI({
      // This explicitly uses the GOOGLE_GENAI_API_KEY environment variable.
      // Genkit looks for this variable by default if apiKey is not provided.
      apiKey: process.env.GOOGLE_GENAI_API_KEY,
    }),
  ],
  model: 'googleai/gemini-1.5-flash',
});
