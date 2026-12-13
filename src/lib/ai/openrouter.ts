import { createOpenAICompatible, type OpenAICompatibleProvider } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';

// Active OpenRouter models via @ai-sdk/openai-compatible
export const OPENROUTER_MODELS = {
  QUALITY: 'qwen/qwen3-235b-a22b',
  FREE_REASONING: 'deepseek/deepseek-chat-v3-0324:free',
  FREE_CHAT: 'meta-llama/llama-3.3-70b-instruct:free',
  BEST_REASONING: 'anthropic/claude-3.5-sonnet',
} as const;

export type OpenRouterModelId =
  | (typeof OPENROUTER_MODELS)[keyof typeof OPENROUTER_MODELS]
  | (string & {});

export const DEFAULT_OPENROUTER_MODEL: OpenRouterModelId = OPENROUTER_MODELS.FREE_REASONING;

let cachedOpenRouterProvider: OpenAICompatibleProvider | null = null;
let cachedOpenRouterKey: string | undefined;
let cachedSiteUrl: string | undefined;

export function isOpenRouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export function getOpenRouterProvider(): OpenAICompatibleProvider {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro';

  if (
    !cachedOpenRouterProvider ||
    cachedOpenRouterKey !== apiKey ||
    cachedSiteUrl !== siteUrl
  ) {
    cachedOpenRouterProvider = createOpenAICompatible({
      name: 'openrouter',
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey,
      headers: {
        'HTTP-Referer': siteUrl,
        'X-Title': 'Adaptive Developer Portfolio',
      },
    });
    cachedOpenRouterKey = apiKey;
    cachedSiteUrl = siteUrl;
  }

  return cachedOpenRouterProvider;
}

export function getOpenRouterModel(
  modelId: OpenRouterModelId = DEFAULT_OPENROUTER_MODEL
): LanguageModel {
  return getOpenRouterProvider()(modelId);
}
