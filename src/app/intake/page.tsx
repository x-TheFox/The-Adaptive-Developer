'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Code,
  FileText,
  HelpCircle,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface IntakeFormData {
  role: string;
  techStack: string;
  context: string;
  timeline: string;
  team: string;
  notes: string;
  email: string;
  phone: string;
}

interface ConversationState {
  iteration: number;
  questions: string[];
  answers: string[];
}

const STEPS = [
  { id: 'role', title: 'What role are you hiring for?', icon: Briefcase },
  { id: 'techStack', title: 'What tech stack is involved?', icon: Code },
  { id: 'context', title: 'Tell me about the project', icon: FileText },
  { id: 'timeline', title: "What's the timeline?", icon: Clock },
  { id: 'team', title: 'Describe the team structure', icon: Users },
  { id: 'email', title: "What's your email?", icon: Mail },
  { id: 'phone', title: 'Phone number (optional)', icon: Phone },
  { id: 'notes', title: 'Anything else to share?', icon: MessageSquare },
] as const;

const TIMELINE_OPTIONS = [
  { value: 'urgent', label: 'Urgent (ASAP)' },
  { value: '1-2-weeks', label: '1-2 weeks' },
  { value: '1-month', label: 'Within a month' },
  { value: 'flexible', label: 'Flexible' },
  { value: 'exploring', label: 'Just exploring' },
] as const;

export default function IntakePage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<IntakeFormData>({
    role: '',
    techStack: '',
    context: '',
    timeline: '',
    team: '',
    notes: '',
    email: '',
    phone: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [response, setResponse] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [conversation, setConversation] = useState<ConversationState>({
    iteration: 1,
    questions: [],
    answers: [],
  });
  const [followUpAnswers, setFollowUpAnswers] = useState<string[]>([]);
  const [showFollowUp, setShowFollowUp] = useState(false);

  const currentField = STEPS[currentStep].id as keyof IntakeFormData;
  const CurrentIcon = STEPS[currentStep].icon;
  const isLastStep = currentStep === STEPS.length - 1;
  const isComplete = response !== null;

  const router = useRouter();

  useEffect(() => {
    if (!window.history.state || !window.history.state.isIntake) {
      window.history.replaceState({ isIntake: true, step: 0 }, '');
    } else {
      const s = window.history.state?.step ?? 0;
      setCurrentStep(s);
    }

    const onPop = (e: PopStateEvent) => {
      const state = e.state as { isIntake?: boolean; step?: number } | null;
      if (state && state.isIntake) {
        setCurrentStep(state.step ?? 0);
      }
    };

    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      const next = currentStep + 1;
      setCurrentStep(next);
      window.history.pushState({ isIntake: true, step: next }, '');
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      window.history.back();
    } else {
      router.back();
    }
  };

  const handleFieldChange = (value: string) => {
    setFormData((prev) => ({ ...prev, [currentField]: value }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          iteration: conversation.iteration,
          previousQuestions: conversation.questions,
          previousAnswers: conversation.answers,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to process intake');
      }

      const data = await res.json();

      if (data.type === 'questions' && data.questions?.length > 0) {
        setConversation((prev) => ({
          ...prev,
          questions: data.questions,
        }));
        setFollowUpAnswers(new Array(data.questions.length).fill(''));
        setShowFollowUp(true);
      } else {
        setResponse(data.response);
      }
    } catch (err) {
      setError('Something went wrong processing your intake. Please try again.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFollowUpSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          iteration: 2,
          previousQuestions: conversation.questions,
          previousAnswers: followUpAnswers,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to process follow-up');
      }

      const data = await res.json();
      setResponse(data.response);
    } catch (err) {
      setError('Something went wrong processing your answers. Please try again.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isLastStep) {
        void handleSubmit();
      } else {
        handleNext();
      }
    }
  };

  if (isComplete) {
    return <ResponseView response={response!} formData={formData} />;
  }

  if (showFollowUp) {
    return (
      <FollowUpView
        questions={conversation.questions}
        answers={followUpAnswers}
        onAnswerChange={(index, value) => {
          const newAnswers = [...followUpAnswers];
          newAnswers[index] = value;
          setFollowUpAnswers(newAnswers);
        }}
        onSubmit={handleFollowUpSubmit}
        onBack={() => setShowFollowUp(false)}
        isSubmitting={isSubmitting}
        error={error}
      />
    );
  }

  const progressPct = Math.round(((currentStep + 1) / STEPS.length) * 100);

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-[#07070a] px-6 py-16 text-zinc-100">
      <div className="w-full max-w-2xl rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6 sm:p-10">
        {/* Progress Header */}
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between font-mono text-xs text-zinc-500 tabular-nums">
            <span>
              Step {String(currentStep + 1).padStart(2, '0')} /{' '}
              {String(STEPS.length).padStart(2, '0')}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: 'var(--accent-primary, #7FA6C9)' }}
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            <div className="mb-6 flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#12141b]"
                style={{ color: 'var(--accent-primary, #7FA6C9)' }}
              >
                <CurrentIcon className="h-4 w-4" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white md:text-3xl">
                {STEPS[currentStep].title}
              </h1>
            </div>

            <div className="mb-8">
              {currentField === 'timeline' ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {TIMELINE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleFieldChange(option.value)}
                      className={cn(
                        'rounded-lg border p-3.5 text-left text-sm transition-colors cursor-pointer',
                        formData.timeline === option.value
                          ? 'border-[var(--border-accent)] bg-[var(--surface-tint)] text-white'
                          : 'border-white/[0.08] bg-[#12141b] text-zinc-300 hover:border-white/[0.18]'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : currentField === 'email' ? (
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  value={formData.email}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={getPlaceholder('email')}
                  aria-label={STEPS[currentStep].title}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#07070a] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                />
              ) : currentField === 'phone' ? (
                <input
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  inputMode="tel"
                  value={formData.phone}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={getPlaceholder('phone')}
                  aria-label={STEPS[currentStep].title}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#07070a] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                />
              ) : (
                <textarea
                  value={formData[currentField]}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={getPlaceholder(currentField)}
                  rows={currentField === 'context' || currentField === 'notes' ? 5 : 3}
                  aria-label={STEPS[currentStep].title}
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#07070a] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                />
              )}
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#12141b] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/[0.2] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {currentStep === 0 ? 'Back to site' : 'Back'}
              </button>

              {isLastStep ? (
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-primary, #7FA6C9)' }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Processing…
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Submit Intake
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.08] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-white/[0.14] cursor-pointer"
                >
                  Next
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="mt-4 text-center text-xs text-red-400">
                {error}
              </p>
            )}
          </motion.div>
        </AnimatePresence>

        <p className="mt-8 text-center font-mono text-[11px] text-zinc-600">
          Press Enter to continue, or use Back / Next controls
        </p>
      </div>
    </div>
  );
}

function FollowUpView({
  questions,
  answers,
  onAnswerChange,
  onSubmit,
  onBack,
  isSubmitting,
  error,
}: {
  questions: string[];
  answers: string[];
  onAnswerChange: (index: number, value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error: string | null;
}) {
  return (
    <div className="min-h-screen bg-[#07070a] px-6 py-16 text-zinc-100">
      <div className="mx-auto max-w-3xl rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6 sm:p-10">
        <div className="mb-10 text-center">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-[#12141b]"
            style={{ color: 'var(--accent-primary, #7FA6C9)' }}
          >
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">
            A few clarifying questions
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Adding brief context ensures an accurate architectural and availability response.
          </p>
        </div>

        <div className="space-y-6">
          {questions.map((question, index) => (
            <div key={index} className="space-y-2">
              <label className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/[0.1] bg-[#12141b] font-mono text-[11px] text-zinc-300">
                  {index + 1}
                </span>
                <span className="text-sm font-medium text-zinc-200">{question}</span>
              </label>
              <textarea
                value={answers[index] ?? ''}
                onChange={(e) => onAnswerChange(index, e.target.value)}
                placeholder="Type your response…"
                rows={3}
                className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#07070a] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus-visible:border-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              />
            </div>
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-center text-xs text-red-400">
            {error}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#12141b] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/[0.2] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to form
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary, #7FA6C9)' }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Processing…
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Get Response
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function ResponseView({
  response,
  formData,
}: {
  response: string;
  formData: IntakeFormData;
}) {
  return (
    <div className="min-h-screen bg-[#07070a] px-6 py-16 text-zinc-100">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-white">
            Intake Logged
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Tailored technical alignment summary generated from your submission.
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.1] bg-[#0c0d11] p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            <Sparkles
              className="h-3.5 w-3.5"
              style={{ color: 'var(--accent-primary, #7FA6C9)' }}
              aria-hidden="true"
            />
            <span>AI-Tailored Summary</span>
          </div>

          <div className="prose prose-invert prose-zinc max-w-none prose-p:text-zinc-300 prose-headings:font-display">
            <ReactMarkdown>{response}</ReactMarkdown>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-zinc-500">
            Submission Summary
          </h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-mono text-xs text-zinc-500">Role</dt>
              <dd className="text-zinc-200">{formData.role || 'Not specified'}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-zinc-500">Timeline</dt>
              <dd className="text-zinc-200">{formData.timeline || 'Not specified'}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-zinc-500">Tech Stack</dt>
              <dd className="text-zinc-200">{formData.techStack || 'Not specified'}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-zinc-500">Contact</dt>
              <dd className="text-zinc-200">{formData.email || 'Not provided'}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11] px-5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.22] hover:text-white"
          >
            Back to Portfolio
          </Link>
          <Link
            href="/projects"
            className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary, #7FA6C9)' }}
          >
            Browse Projects
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function getPlaceholder(field: string): string {
  const placeholders: Record<string, string> = {
    role: 'e.g., Senior Full-Stack Engineer, AI Systems Architect…',
    techStack: 'e.g., TypeScript, Next.js, Postgres, Three.js…',
    context: 'Tell me about the product, system bottlenecks, or delivery goals…',
    team: 'e.g., 6-person engineering team, early-stage startup…',
    email: 'name@company.com…',
    phone: '+1 (555) 123-4567 (optional)…',
    notes: 'Any additional context, constraints, or links…',
  };
  return placeholders[field] || '';
}
