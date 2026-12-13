import {
  generateText,
  Output,
  streamText,
  type FlexibleSchema,
  type LanguageModel,
  type LanguageModelUsage,
  type ModelMessage,
  type StopCondition,
  type StreamTextResult,
  type ToolSet,
} from 'ai';
import { getGroqModel, GROQ_MODELS, isGroqConfigured } from './groq';
import { getOpenRouterModel, isOpenRouterConfigured, OPENROUTER_MODELS } from './openrouter';

export type AIProvider = 'groq' | 'openrouter';
export type AIUseCase = 'chat' | 'classification' | 'intake' | 'skills' | 'general';

export interface AIModelTarget {
  provider: AIProvider;
  modelId: string;
  model: LanguageModel;
}

export function isAnyAIProviderConfigured(): boolean {
  return isGroqConfigured() || isOpenRouterConfigured();
}

export function selectProvider(useCase: AIUseCase): AIProvider {
  if (useCase === 'chat' && isGroqConfigured()) {
    return 'groq';
  }

  if (
    (useCase === 'classification' || useCase === 'intake' || useCase === 'skills') &&
    isOpenRouterConfigured()
  ) {
    return 'openrouter';
  }

  if (isGroqConfigured()) return 'groq';
  if (isOpenRouterConfigured()) return 'openrouter';

  throw new Error('No AI provider configured. Set GROQ_API_KEY or OPENROUTER_API_KEY.');
}

function buildGroqTarget(useCase: AIUseCase): AIModelTarget {
  const modelId =
    useCase === 'skills' || useCase === 'general'
      ? GROQ_MODELS.FAST
      : GROQ_MODELS.BALANCED;
  return {
    provider: 'groq',
    modelId,
    model: getGroqModel(modelId),
  };
}

function buildOpenRouterTarget(useCase: AIUseCase): AIModelTarget {
  const modelId =
    useCase === 'chat' || useCase === 'skills'
      ? OPENROUTER_MODELS.FREE_CHAT
      : OPENROUTER_MODELS.FREE_REASONING;
  return {
    provider: 'openrouter',
    modelId,
    model: getOpenRouterModel(modelId),
  };
}

export function getModelForUseCase(useCase: AIUseCase): AIModelTarget {
  const provider = selectProvider(useCase);
  return provider === 'groq' ? buildGroqTarget(useCase) : buildOpenRouterTarget(useCase);
}

/**
 * Returns ordered candidate models (primary first, then configured fallbacks).
 */
export function getModelCandidates(useCase: AIUseCase): AIModelTarget[] {
  const primary = getModelForUseCase(useCase);
  const candidates: AIModelTarget[] = [primary];

  if (primary.provider === 'openrouter') {
    const secondaryOpenRouterId =
      primary.modelId === OPENROUTER_MODELS.FREE_REASONING
        ? OPENROUTER_MODELS.FREE_CHAT
        : OPENROUTER_MODELS.FREE_REASONING;
    candidates.push({
      provider: 'openrouter',
      modelId: secondaryOpenRouterId,
      model: getOpenRouterModel(secondaryOpenRouterId),
    });
    if (isGroqConfigured()) {
      candidates.push(buildGroqTarget(useCase));
    }
  } else {
    if (primary.modelId !== GROQ_MODELS.FAST) {
      candidates.push({
        provider: 'groq',
        modelId: GROQ_MODELS.FAST,
        model: getGroqModel(GROQ_MODELS.FAST),
      });
    }
    if (isOpenRouterConfigured()) {
      candidates.push(buildOpenRouterTarget(useCase));
    }
  }

  return candidates;
}

type PromptInput =
  | { prompt: string; messages?: never }
  | { messages: ModelMessage[]; prompt?: never };

export async function generateTextWithFallback(
  options: PromptInput & {
    useCase?: AIUseCase;
    system?: string;
    temperature?: number;
    maxOutputTokens?: number;
    maxRetries?: number;
  }
): Promise<{
  text: string;
  provider: AIProvider;
  modelId: string;
  usage: LanguageModelUsage;
}> {
  const candidates = getModelCandidates(options.useCase ?? 'general');
  let lastError: unknown;

  for (const candidate of candidates) {
    try {
      const promptFields =
        options.messages !== undefined
          ? { messages: options.messages }
          : { prompt: options.prompt };

      const result = await generateText({
        model: candidate.model,
        system: options.system,
        ...promptFields,
        temperature: options.temperature ?? 0.7,
        maxOutputTokens: options.maxOutputTokens ?? 1024,
        maxRetries: options.maxRetries ?? 1,
        ...(candidate.provider === 'groq'
          ? { providerOptions: { groq: { reasoningEffort: 'low' } } }
          : {}),
      });

      if (!result.text.trim()) {
        throw new Error(`Empty text response from ${candidate.provider}:${candidate.modelId}`);
      }

      return {
        text: result.text,
        provider: candidate.provider,
        modelId: candidate.modelId,
        usage: result.usage,
      };
    } catch (error) {
      lastError = error;
      console.warn(
        `AI text generation failed on ${candidate.provider}:${candidate.modelId}, trying fallback`,
        error instanceof Error ? error.message : error
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All configured AI providers failed.');
}

export async function generateObjectWithFallback<OUTPUT>(
  options: PromptInput & {
    useCase?: AIUseCase;
    schema: FlexibleSchema<OUTPUT>;
    schemaName?: string;
    schemaDescription?: string;
    system?: string;
    temperature?: number;
    maxOutputTokens?: number;
    maxRetries?: number;
  }
): Promise<{
  object: OUTPUT;
  provider: AIProvider;
  modelId: string;
  usage: LanguageModelUsage;
}> {
  const candidates = getModelCandidates(options.useCase ?? 'general');
  let lastError: unknown;

  for (const candidate of candidates) {
    try {
      const promptFields =
        options.messages !== undefined
          ? { messages: options.messages }
          : { prompt: options.prompt };

      const result = await generateText({
        model: candidate.model,
        system: options.system,
        ...promptFields,
        output: Output.object({
          schema: options.schema,
          name: options.schemaName,
          description: options.schemaDescription,
        }),
        temperature: options.temperature ?? 0.3,
        maxOutputTokens: options.maxOutputTokens ?? 1024,
        maxRetries: options.maxRetries ?? 1,
        // Groq models support json_object mode reliably with AI SDK schema validation
        ...(candidate.provider === 'groq'
          ? { providerOptions: { groq: { structuredOutputs: false, reasoningEffort: 'low' } } }
          : {}),
      });

      return {
        object: result.output,
        provider: candidate.provider,
        modelId: candidate.modelId,
        usage: result.usage,
      };
    } catch (error) {
      lastError = error;
      console.warn(
        `AI structured output failed on ${candidate.provider}:${candidate.modelId}, trying fallback`,
        error instanceof Error ? error.message : error
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All configured AI providers failed structured output generation.');
}

type DefaultTextOutput = ReturnType<typeof Output.text>;

export function streamAIText<TOOLS extends ToolSet = Record<string, never>>(
  options: PromptInput & {
    useCase?: AIUseCase;
    system?: string;
    tools?: TOOLS;
    stopWhen?: StopCondition<TOOLS> | Array<StopCondition<TOOLS>>;
    temperature?: number;
    maxOutputTokens?: number;
    maxRetries?: number;
    onError?: (event: { error: unknown }) => void;
  }
): {
  result: StreamTextResult<TOOLS, DefaultTextOutput>;
  provider: AIProvider;
  modelId: string;
} {
  const primary = getModelForUseCase(options.useCase ?? 'chat');
  const promptFields =
    options.messages !== undefined
      ? { messages: options.messages }
      : { prompt: options.prompt };

  const result = streamText({
    model: primary.model,
    system: options.system,
    ...promptFields,
    tools: options.tools,
    stopWhen: options.stopWhen,
    temperature: options.temperature ?? 0.7,
    maxOutputTokens: options.maxOutputTokens ?? 1024,
    maxRetries: options.maxRetries ?? 2,
    onError: options.onError,
  }) as unknown as StreamTextResult<TOOLS, DefaultTextOutput>;

  return {
    result,
    provider: primary.provider,
    modelId: primary.modelId,
  };
}

export * from './groq';
export * from './openrouter';
export * from './gemini';
export * from './prompts';
