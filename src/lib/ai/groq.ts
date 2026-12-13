import { createGroq, type GroqProvider } from '@ai-sdk/groq';
import type { LanguageModel } from 'ai';

// Active Groq models via @ai-sdk/groq
export const GROQ_MODELS = {
  FAST: 'llama-3.1-8b-instant',
  BALANCED: 'llama-3.3-70b-versatile',
  QUALITY: 'llama-3.3-70b-versatile',
} as const;

export type GroqModelId = (typeof GROQ_MODELS)[keyof typeof GROQ_MODELS] | (string & {});

export const DEFAULT_GROQ_MODEL: GroqModelId = GROQ_MODELS.BALANCED;

let cachedGroqProvider: GroqProvider | null = null;
let cachedGroqKey: string | undefined;

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY);
}

export function getGroqProvider(): GroqProvider {
  const apiKey = process.env.GROQ_API_KEY;
  if (!cachedGroqProvider || cachedGroqKey !== apiKey) {
    cachedGroqProvider = createGroq({ apiKey });
    cachedGroqKey = apiKey;
  }
  return cachedGroqProvider;
}

export function getGroqModel(modelId: GroqModelId = DEFAULT_GROQ_MODEL): LanguageModel {
  return getGroqProvider()(modelId);
}
