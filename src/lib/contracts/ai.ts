import { z } from 'zod';
import type { UIMessage } from 'ai';
import { PERSONA_TYPES, type PersonaClassification } from '@/types/persona';

export const PersonaTypeSchema = z.enum(PERSONA_TYPES);

export const PersonaMoodSchema = z.enum([
  'professional',
  'casual',
  'exploratory',
  'focused',
  'playful',
]);

export const PersonaClassificationSchema = z.object({
  persona: PersonaTypeSchema,
  confidence: z.number().min(0).max(1),
  mood: PersonaMoodSchema,
  reasoning: z.string().optional(),
}) satisfies z.ZodType<PersonaClassification>;

export const IntakeQuestionsResultSchema = z.object({
  type: z.literal('questions'),
  questions: z.array(z.string().trim().min(1)).min(1).max(5),
});

export const IntakeResponseResultSchema = z.object({
  type: z.literal('response'),
  message: z.string().trim().min(1),
});

export const IntakeResultSchema = z.discriminatedUnion('type', [
  IntakeQuestionsResultSchema,
  IntakeResponseResultSchema,
]);
export type IntakeResult = z.infer<typeof IntakeResultSchema>;

export const UIMessagePartSchema = z.union([
  z.object({
    type: z.literal('text'),
    text: z.string(),
    state: z.enum(['streaming', 'done']).optional(),
    providerMetadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('reasoning'),
    id: z.string().optional(),
    text: z.string(),
    state: z.enum(['streaming', 'done']).optional(),
    providerMetadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('source-url'),
    sourceId: z.string(),
    url: z.string(),
    title: z.string().optional(),
    providerMetadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('source-document'),
    sourceId: z.string(),
    mediaType: z.string(),
    title: z.string(),
    filename: z.string().optional(),
    providerMetadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('file'),
    mediaType: z.string(),
    filename: z.string().optional(),
    url: z.string(),
    providerMetadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('step-start'),
  }),
  z.looseObject({
    type: z.literal('dynamic-tool'),
    toolName: z.string().min(1),
    toolCallId: z.string().min(1),
  }),
  z.looseObject({
    type: z.templateLiteral(['tool-', z.string().min(1)]),
    toolCallId: z.string().min(1),
  }),
  z.looseObject({
    type: z.templateLiteral(['data-', z.string().min(1)]),
    id: z.string().optional(),
    data: z.unknown(),
  }),
]);

const RawChatUIMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(['user', 'assistant']), // the system prompt is the server's; visitors must not send one
  metadata: z.unknown().optional(),
  parts: z.array(UIMessagePartSchema),
});

export const ChatUIMessageSchema: z.ZodType<
  UIMessage,
  z.input<typeof RawChatUIMessageSchema>
> = RawChatUIMessageSchema as unknown as z.ZodType<
  UIMessage,
  z.input<typeof RawChatUIMessageSchema>
>;

export const ChatRequestSchema = z.object({
  messages: z.array(ChatUIMessageSchema).min(1, 'At least one message is required'),
  persona: PersonaTypeSchema.optional().default('curious'),
  confidence: z.number().min(0).max(1).optional(),
  navigationHistory: z.array(z.string()).optional().default([]),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const ExtractedSkillSchema = z.object({
  name: z.string().trim().min(1),
  level: z.number().min(0).max(100),
  category: z.enum(['frontend', 'backend', 'database', 'devops', 'language', 'tool', 'other']),
  source: z.enum(['github', 'ai']).default('github'),
  confidence: z.number().min(0).max(100),
});
export type ExtractedSkill = z.infer<typeof ExtractedSkillSchema>;
