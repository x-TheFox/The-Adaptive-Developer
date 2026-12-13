'use client';

import Link from 'next/link';
import { ArrowRight, Calendar, Mail, MessageSquare } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

interface ContactProps {
  email?: string;
  className?: string;
}

const PERSONA_CONTACT_CONFIG: Record<
  PersonaType,
  {
    headline: string;
    subheadline: string;
    primaryLabel: string;
    preferIntake: boolean;
  }
> = {
  recruiter: {
    headline: 'Discuss a Role or Team Fit',
    subheadline:
      'Open to high-ownership full-stack and AI systems roles. Use the structured intake or email directly.',
    primaryLabel: 'Start Role Intake',
    preferIntake: true,
  },
  engineer: {
    headline: 'Build Together',
    subheadline:
      'Up for technical collaborations, architecture reviews, or open-source systems discussions.',
    primaryLabel: 'Open Intake Brief',
    preferIntake: false,
  },
  designer: {
    headline: 'Craft an Interface',
    subheadline:
      'Looking to pair expressive interaction design with resilient production code? Let’s connect.',
    primaryLabel: 'Start Project Intake',
    preferIntake: true,
  },
  cto: {
    headline: 'Talk Architecture & Strategy',
    subheadline:
      'Need technical leadership, AI pipeline design, or full-stack execution? Share your context.',
    primaryLabel: 'Schedule Strategic Intake',
    preferIntake: true,
  },
  gamer: {
    headline: 'Collaborate on Interactive Tech',
    subheadline:
      'Interested in WebGL shaders, interactive demos, or real-time web mechanics? Reach out.',
    primaryLabel: 'Send Project Brief',
    preferIntake: false,
  },
  curious: {
    headline: 'Get in Touch',
    subheadline:
      'Have a question, project idea, or opportunity in mind? Start a guided intake or write directly.',
    primaryLabel: 'Start Guided Intake',
    preferIntake: true,
  },
};

export function Contact({ email, className }: ContactProps) {
  const { persona } = usePersona();
  const config = PERSONA_CONTACT_CONFIG[persona];
  const tokens = PERSONA_CONFIGS[persona].tokens;

  return (
    <section
      id="contact"
      data-section="contact"
      className={cn('relative py-24 px-6', className)}
    >
      <div className="mx-auto max-w-4xl">
        <div
          className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0c0d11] p-8 md:p-12"
          style={{
            boxShadow: `0 24px 80px -32px ${tokens.accentGlow}`,
          }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px"
            style={{ backgroundColor: tokens.accentPrimary }}
          />

          <div className="text-center">
            <div className="mb-3 font-mono text-xs uppercase tracking-wider text-zinc-500">
              Next Step
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl text-balance">
              {config.headline}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-zinc-400">
              {config.subheadline}
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/intake"
                data-track="contact-cta-primary"
                onClick={() => playFoley('click')}
                className="inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-medium text-[#07070a] transition-opacity hover:opacity-90"
                style={{ backgroundColor: tokens.accentPrimary }}
              >
                {config.preferIntake ? (
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{config.primaryLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              {email && (
                <a
                  href={`mailto:${email}`}
                  data-track="contact-cta-secondary"
                  onClick={() => playFoley('click')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-6 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-white/[0.22] hover:text-white"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Send Direct Email</span>
                </a>
              )}
            </div>

            {email && (
              <p className="mt-7 font-mono text-xs text-zinc-500">
                Direct:{' '}
                <a
                  href={`mailto:${email}`}
                  className="text-zinc-300 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white"
                >
                  {email}
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
