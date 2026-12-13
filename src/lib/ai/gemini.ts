import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-2.5-flash';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GENAI_API_KEY);
}

/**
 * Lazily instantiate the Google GenAI client so Next.js build never fails
 * when `GENAI_API_KEY` is absent in build/preview environments.
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GENAI_API_KEY;

  if (!apiKey) {
    throw new Error('GENAI_API_KEY environment variable is not set.');
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ vertexai: false, apiKey });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

export async function summarizeWithGemini(content: string): Promise<string> {
  const ai = getGeminiClient();

  const prompt = `You are a code summarizer. Given the following repository data, create a concise technical summary that includes:
1. Repository structure (key directories and their purpose)
2. Main technologies and dependencies
3. Key files and their functionality
4. Notable implementation patterns or architecture decisions
5. Keep the summary concise and factual so it clearly explains the codebase to potential clients, engineers, and recruiters without unnecessary verbosity.

Provide a structured, technical summary that helps answer questions about this codebase. Here is the content:

${content}`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    return response.text?.trim() || 'Error: Could not summarize the content.';
  } catch (error) {
    console.error('Error summarizing with Gemini:', error);
    return 'Error: Could not summarize the content.';
  }
}
