'use client';

import { Award, Building2, Calendar, ExternalLink } from 'lucide-react';
import { PERSONA_CONFIGS } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { cn } from '@/lib/utils';
import type { CertificateData } from './types';

interface CertificatesProps {
  certificates?: CertificateData[];
  className?: string;
}

const SECTION_TITLES: Record<string, string> = {
  recruiter: 'Verified Credentials',
  engineer: 'Technical Certifications',
  designer: 'Credentials & Training',
  cto: 'Executive & Cloud Credentials',
  gamer: 'Unlocked Credentials',
  curious: 'Certifications',
};

export function Certificates({ certificates = [], className }: CertificatesProps) {
  const { persona, isAdapting } = usePersona();
  const tokens = PERSONA_CONFIGS[persona].tokens;

  const sortedCertificates = [...certificates].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    const getRelevance = (cert: CertificateData) => {
      const text = cert.skills.join(' ').toLowerCase();
      if (persona === 'engineer') {
        return text.includes('cloud') || text.includes('development') ? 1 : 0;
      }
      if (persona === 'cto') {
        return text.includes('architecture') || text.includes('leadership') ? 1 : 0;
      }
      return 0;
    };
    return getRelevance(b) - getRelevance(a);
  });

  return (
    <section
      id="certificates"
      data-section="certificates"
      className={cn(
        'relative border-b border-white/[0.08] py-24 px-6',
        isAdapting && 'opacity-75 transition-opacity duration-200',
        className
      )}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 border-b border-white/[0.06] pb-8">
          <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
            Credentials Ledger
          </div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {SECTION_TITLES[persona] || 'Certifications'}
          </h2>
          <p className="mt-2 max-w-2xl text-base text-zinc-400">
            Verified technical certifications and formal engineering credentials.
          </p>
        </div>

        {sortedCertificates.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No certifications published yet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sortedCertificates.map((cert) => (
              <article
                key={cert.id}
                className="flex flex-col rounded-xl border border-white/[0.08] bg-[#0c0d11] p-6 transition-colors hover:border-white/[0.18]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#12141b]"
                    style={{ color: tokens.accentPrimary }}
                  >
                    <Award className="h-4 w-4" aria-hidden="true" />
                  </div>
                  {cert.featured && (
                    <span
                      className="rounded-full px-2.5 py-0.5 font-mono text-[10px]"
                      style={{
                        color: tokens.accentSecondary,
                        backgroundColor: tokens.surfaceTint,
                        border: `1px solid ${tokens.borderAccent}`,
                      }}
                    >
                      Featured
                    </span>
                  )}
                </div>

                <h3 className="font-display text-lg font-semibold text-white">
                  {cert.name}
                </h3>

                <div className="mt-2 flex items-center gap-2 text-sm text-zinc-400">
                  <Building2 className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  <span>{cert.issuer}</span>
                </div>

                {cert.issueDate && (
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-xs text-zinc-500 tabular-nums">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{cert.issueDate}</span>
                  </div>
                )}

                {cert.skills.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cert.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {cert.credentialUrl && (
                  <div className="mt-auto border-t border-white/[0.06] pt-4 mt-5">
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs transition-colors hover:text-white"
                      style={{ color: tokens.accentSecondary }}
                    >
                      <span>Verify credential</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
