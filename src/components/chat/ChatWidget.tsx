'use client';

import { useState, useRef, useEffect, useCallback, useMemo, useId } from 'react';
import { useChat } from '@ai-sdk/react';
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  type UIMessage,
} from 'ai';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  MessageSquare,
  X,
  Send,
  Loader2,
  Minimize2,
  Maximize2,
  Bot,
  User,
  Square,
  Wrench,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePersona } from '@/hooks/usePersona';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley } from '@/lib/audio';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import type { ChatWidgetProps } from '@/lib/contracts/components';

const STORAGE_KEY = 'portfolio_chat_messages_v2';
const MAX_STORED_MESSAGES = 40;

const PERSONA_GREETINGS: Record<PersonaType, string> = {
  recruiter:
    "Hi! Ask me about the developer's verified experience, shipped projects, or technical stack.",
  engineer:
    'Hey! Ask about architecture trade-offs, system implementation, or inspect repository code directly.',
  designer:
    'Hello! Ask about the design system, motion choreography, or case studies behind these projects.',
  cto: 'Welcome. Happy to discuss system architecture, reliability patterns, and engineering delivery across this work.',
  gamer:
    'Hey! Ask about the real-time WebGL shaders, interactive demos, or how the particle physics work under the hood.',
  curious:
    "Hi! I'm the portfolio assistant. Ask me about any project, skill, or technical architecture detail.",
};

const PERSONA_QUICK_PROMPTS: Record<PersonaType, string[]> = {
  recruiter: ['Summarize core skills & availability', 'Highlight top shipped projects'],
  engineer: ['Inspect a project repo architecture', 'Explain the AI & tracking stack'],
  designer: ['Walk through the visual & motion system', 'Which case studies stand out?'],
  cto: ['Explain Postgres + Notion sync architecture', 'How is auth & telemetry hardened?'],
  gamer: ['How do the WebGL particle shaders work?', 'Which interactive projects exist?'],
  curious: ['What has the developer built recently?', 'Show me a project breakdown'],
};

function isValidStoredMessage(item: unknown): item is UIMessage {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    (candidate.role === 'user' || candidate.role === 'assistant' || candidate.role === 'system') &&
    Array.isArray(candidate.parts)
  );
}

export function ChatWidget({
  persona: personaProp,
  navigationHistory: navigationHistoryProp,
  defaultOpen = false,
  enabled = true,
  initialMessages,
  className,
  onOpenChange,
}: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [trackedHistory, setTrackedHistory] = useState<string[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasRestoredRef = useRef(false);
  const inputId = useId();
  const prefersReducedMotion = useReducedMotion();

  const { persona: contextPersona, classification } = usePersona();
  const activePersona = personaProp ?? contextPersona;
  const personaConfig = PERSONA_CONFIGS[activePersona];
  const resolvedNavHistory = navigationHistoryProp ?? trackedHistory;

  // Track navigation history automatically when not provided via prop
  useEffect(() => {
    if (navigationHistoryProp || typeof window === 'undefined') return;

    const recordPath = () => {
      const path = window.location.pathname;
      setTrackedHistory((prev) => {
        if (prev[prev.length - 1] === path) return prev;
        return [...prev.slice(-19), path];
      });
    };

    const frame = window.requestAnimationFrame(recordPath);
    window.addEventListener('popstate', recordPath);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('popstate', recordPath);
    };
  }, [navigationHistoryProp]);

  const requestBody = useMemo(
    () => ({
      persona: activePersona,
      confidence: classification?.confidence,
      navigationHistory: resolvedNavHistory,
    }),
    [activePersona, classification?.confidence, resolvedNavHistory]
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: requestBody,
      }),
    [requestBody]
  );

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    error,
    stop,
    clearError,
    regenerate,
  } = useChat({
    transport,
    messages: initialMessages,
    onFinish: () => {
      playFoley('chat-message');
    },
  });

  const isBusy = status === 'submitted' || status === 'streaming';

  // Restore persisted UIMessage[] from sessionStorage when no initialMessages were passed
  useEffect(() => {
    if (hasRestoredRef.current || initialMessages !== undefined) return;
    hasRestoredRef.current = true;

    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidStoredMessage).slice(-MAX_STORED_MESSAGES);
        if (valid.length > 0) {
          setMessages(valid);
        }
      }
    } catch {
      // Ignore corrupt sessionStorage state
    }
  }, [initialMessages, setMessages]);

  // Persist messages to sessionStorage
  useEffect(() => {
    if (messages.length === 0) return;
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  // Auto-scroll on updates
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [messages, status, isOpen, isMinimized, prefersReducedMotion]);

  // Focus input on open
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [isOpen, isMinimized]);

  const handleSetOpen = useCallback(
    (nextOpen: boolean) => {
      setIsOpen(nextOpen);
      onOpenChange?.(nextOpen);
      if (nextOpen) {
        setIsMinimized(false);
        playFoley('chat-open');
      }
    },
    [onOpenChange]
  );

  // Open chat when CommandPalette or external controls dispatch 'open-chat'
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const handleOpenEvent = () => {
      handleSetOpen(true);
    };
    window.addEventListener('open-chat', handleOpenEvent);
    return () => window.removeEventListener('open-chat', handleOpenEvent);
  }, [enabled, handleSetOpen]);

  const submitText = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isBusy) return;
      clearError();
      setInput('');
      playFoley('click');
      await sendMessage({ text: trimmed }, { body: requestBody });
    },
    [isBusy, clearError, sendMessage, requestBody]
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await submitText(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitText(input);
    } else if (e.key === 'Escape') {
      handleSetOpen(false);
    }
  };

  if (!enabled) {
    return null;
  }

  const accentVars = {
    '--chat-accent': `var(--accent-primary, ${personaConfig.tokens.accentPrimary})`,
    '--chat-accent-glow': `var(--accent-glow, ${personaConfig.tokens.accentGlow})`,
    '--chat-surface-tint': `var(--surface-tint, ${personaConfig.tokens.surfaceTint})`,
    '--chat-border-accent': `var(--border-accent, ${personaConfig.tokens.borderAccent})`,
  } as React.CSSProperties;

  const quickPrompts = PERSONA_QUICK_PROMPTS[activePersona];

  return (
    <div style={accentVars} className={cn('contents', className)}>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            initial={prefersReducedMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.2 }}
            onClick={() => handleSetOpen(true)}
            className={cn(
              'fixed bottom-6 right-6 z-50',
              'h-12 px-4 rounded-full',
              'bg-[#0c0d11]/95 backdrop-blur-xl text-zinc-100',
              'border border-white/[0.1] hover:border-[var(--chat-border-accent)]',
              'shadow-[0_12px_40px_rgba(0,0,0,0.65)]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)]',
              'transition-colors flex items-center gap-2.5'
            )}
            aria-label="Open chat"
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: 'var(--chat-accent)',
                boxShadow: '0 0 10px var(--chat-accent-glow)',
              }}
            />
            <MessageSquare size={17} style={{ color: 'var(--chat-accent)' }} aria-hidden="true" />
            <span className="font-mono text-xs tracking-wider uppercase text-zinc-200 hidden sm:inline">
              Ask AI
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.section
            aria-label="Portfolio AI Assistant"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              height: isMinimized ? 'auto' : '540px',
            }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'fixed bottom-6 right-6 z-50',
              'w-[400px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-48px)]',
              'bg-[#07070a]/95 backdrop-blur-2xl',
              'border border-white/[0.08] rounded-2xl',
              'shadow-[0_24px_80px_rgba(0,0,0,0.78)]',
              'overflow-hidden overscroll-contain flex flex-col'
            )}
          >
            {/* Header */}
            <header className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-[#0c0d11]/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: 'var(--chat-surface-tint)',
                    borderColor: 'var(--chat-border-accent)',
                  }}
                >
                  <Bot size={15} style={{ color: 'var(--chat-accent)' }} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      Portfolio Assistant
                    </span>
                    <span
                      className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0"
                      style={{
                        color: 'var(--chat-accent)',
                        backgroundColor: 'var(--chat-surface-tint)',
                        borderColor: 'var(--chat-border-accent)',
                      }}
                    >
                      {activePersona}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] tracking-wider uppercase text-zinc-500">
                    {isBusy ? 'STREAMING // LIVE' : 'READY // GROUNDED CMS'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMinimized((m) => !m)}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)] transition-colors"
                  aria-label={isMinimized ? 'Expand chat' : 'Minimize chat'}
                >
                  {isMinimized ? (
                    <Maximize2 size={15} aria-hidden="true" />
                  ) : (
                    <Minimize2 size={15} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSetOpen(false)}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)] transition-colors"
                  aria-label="Close chat"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </header>

            {!isMinimized && (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
                  {(!initialMessages || initialMessages.length === 0) && (
                    <div className="flex gap-2.5">
                      <AssistantAvatar />
                      <div className="max-w-[85%] space-y-2.5">
                        <div className="px-3.5 py-2.5 rounded-xl bg-[#0c0d11] border border-white/[0.08] text-sm text-zinc-200 leading-relaxed">
                          {PERSONA_GREETINGS[activePersona]}
                        </div>
                        {messages.length === 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {quickPrompts.map((promptText) => (
                              <button
                                key={promptText}
                                type="button"
                                onClick={() => void submitText(promptText)}
                                className={cn(
                                  'text-left font-mono text-[11px] px-2.5 py-1 rounded-md',
                                  'bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300',
                                  'border border-white/[0.08] hover:border-[var(--chat-border-accent)]',
                                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)]',
                                  'transition-colors'
                                )}
                              >
                                {promptText}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {messages.map((message) => (
                    <ChatMessageRow key={message.id} message={message} />
                  ))}

                  {status === 'submitted' && (
                    <div className="flex items-center gap-2 text-zinc-400 pl-9">
                      <Loader2
                        size={14}
                        className="animate-spin"
                        style={{ color: 'var(--chat-accent)' }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs text-zinc-400">
                        Synthesizing response…
                      </span>
                    </div>
                  )}

                  {error && (
                    <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-rose-200 min-w-0">
                        <AlertCircle size={14} className="shrink-0 text-rose-400" aria-hidden="true" />
                        <span className="truncate">
                          {error.message || 'Unable to reach assistant.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void regenerate({ body: requestBody })}
                        className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 shrink-0"
                      >
                        <RotateCcw size={11} aria-hidden="true" />
                        Retry
                      </button>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <form
                  onSubmit={handleSubmit}
                  className="p-3 border-t border-white/[0.08] bg-[#0c0d11]/85"
                >
                  <div className="flex items-end gap-2">
                    <label htmlFor={inputId} className="sr-only">
                      Message assistant
                    </label>
                    <textarea
                      id={inputId}
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      aria-label="Message assistant"
                      placeholder="Ask about projects, skills, or code…"
                      rows={1}
                      className={cn(
                        'flex-1 px-3 py-2 rounded-lg resize-none',
                        'bg-[#07070a] border border-white/[0.08]',
                        'text-sm text-zinc-100 placeholder-zinc-500',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)] focus-visible:border-[var(--chat-accent)]',
                        'max-h-28 transition-colors'
                      )}
                    />
                    {isBusy ? (
                      <button
                        type="button"
                        onClick={() => void stop()}
                        className="p-2 rounded-lg border border-white/[0.1] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)] transition-colors shrink-0"
                        aria-label="Stop generating"
                      >
                        <Square size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim()}
                        style={{ backgroundColor: 'var(--chat-accent)' }}
                        className={cn(
                          'p-2 rounded-lg text-[#07070a] font-medium shrink-0',
                          'hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)] transition-opacity',
                          'disabled:opacity-40 disabled:cursor-not-allowed'
                        )}
                        aria-label="Send message"
                      >
                        <Send size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div
      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
      style={{
        backgroundColor: 'var(--chat-surface-tint)',
        borderColor: 'var(--chat-border-accent)',
      }}
    >
      <Bot size={14} style={{ color: 'var(--chat-accent)' }} aria-hidden="true" />
    </div>
  );
}

function ChatMessageRow({ message }: { message: UIMessage }) {
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex gap-2.5', isUser && 'flex-row-reverse')}>
      {isUser ? (
        <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-white/[0.06] border border-white/[0.1] text-zinc-300">
          <User size={14} aria-hidden="true" />
        </div>
      ) : (
        <AssistantAvatar />
      )}

      <div
        className={cn(
          'max-w-[85%] space-y-2',
          isUser ? 'items-end flex flex-col' : 'items-start'
        )}
      >
        {message.parts.map((part, idx) => {
          if (part.type === 'text') {
            if (!part.text) return null;
            return (
              <div
                key={`text-${idx}`}
                className={cn(
                  'px-3.5 py-2.5 rounded-xl text-sm leading-relaxed',
                  isUser
                    ? 'bg-white/[0.08] border border-white/[0.12] text-zinc-100'
                    : 'bg-[#0c0d11] border border-white/[0.08] text-zinc-200'
                )}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap">{part.text}</p>
                ) : (
                  <div className="chat-message-content text-sm prose prose-sm prose-invert max-w-none prose-p:my-1 prose-headings:my-2 prose-pre:my-2">
                    <MarkdownRenderer content={part.text} compact />
                  </div>
                )}
              </div>
            );
          }

          if (isToolUIPart(part)) {
            const toolName = getToolName(part);
            const repoName = extractRepoArg(part.input);
            const isPending =
              part.state === 'input-streaming' || part.state === 'input-available';
            const isError = part.state === 'output-error' || part.state === 'output-denied';

            return (
              <div
                key={part.toolCallId || `tool-${idx}`}
                data-tool-name={toolName}
                data-tool-state={part.state}
                className={cn(
                  'inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border font-mono text-[11px]',
                  isError
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : isPending
                      ? 'bg-[#0c0d11] text-zinc-200'
                      : 'bg-[#0c0d11] border-white/[0.1] text-zinc-300'
                )}
                style={
                  isPending
                    ? {
                        borderColor: 'var(--chat-border-accent)',
                        backgroundColor: 'var(--chat-surface-tint)',
                      }
                    : undefined
                }
              >
                {isPending ? (
                  <Loader2
                    size={12}
                    className="animate-spin shrink-0"
                    style={{ color: 'var(--chat-accent)' }}
                    aria-hidden="true"
                  />
                ) : isError ? (
                  <AlertCircle size={12} className="text-rose-400 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2
                    size={12}
                    className="shrink-0"
                    style={{ color: 'var(--chat-accent)' }}
                    aria-hidden="true"
                  />
                )}
                <Wrench size={11} className="text-zinc-500 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {formatToolLabel(toolName, part.state, repoName)}
                </span>
              </div>
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}

function extractRepoArg(input: unknown): string | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const record = input as Record<string, unknown>;
  return typeof record.repo_name === 'string' && record.repo_name.trim()
    ? record.repo_name.trim()
    : undefined;
}

function formatToolLabel(
  toolName: string,
  state: string,
  repoName?: string
): string {
  if (toolName === 'fetch_project_code') {
    const target = repoName ? `"${repoName}"` : 'repository';
    if (state === 'input-streaming' || state === 'input-available') {
      return `fetch_project_code // Inspecting ${target}…`;
    }
    if (state === 'output-error' || state === 'output-denied') {
      return `fetch_project_code // Failed loading ${target}`;
    }
    return `fetch_project_code // Context loaded (${target})`;
  }

  return `${toolName} // ${state}`;
}
