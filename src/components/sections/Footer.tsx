'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  Download,
  Eye,
  Github,
  Globe,
  Linkedin,
  Mail,
  Twitter,
  X,
} from 'lucide-react';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';
import type { ProfileData } from './types';

interface FooterProps {
  profile?: Pick<ProfileData, 'name' | 'email' | 'resumeUrl' | 'socialLinks'>;
  className?: string;
}

const socialIconMap: Record<string, React.ReactNode> = {
  github: <Github className="h-4 w-4" aria-hidden="true" />,
  linkedin: <Linkedin className="h-4 w-4" aria-hidden="true" />,
  twitter: <Twitter className="h-4 w-4" aria-hidden="true" />,
  email: <Mail className="h-4 w-4" aria-hidden="true" />,
};

const FOOTER_LINKS = [
  { label: 'Projects', href: '/projects' },
  { label: 'Architecture', href: '/architecture' },
  { label: 'Case Studies', href: '/case-studies' },
  { label: 'Now', href: '/now' },
  { label: 'Intake', href: '/intake' },
] as const;

export function Footer({ profile, className }: FooterProps) {
  const [showResume, setShowResume] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const currentYear = new Date().getFullYear();
  const hasResume = Boolean(profile?.resumeUrl && profile.resumeUrl.length > 0);

  useEffect(() => {
    if (!showResume || !hasResume) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowResume(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      lastFocusedRef.current?.focus();
    };
  }, [showResume, hasResume]);

  const scrollToTop = () => {
    playFoley('click');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {showResume && hasResume && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Resume preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overscroll-contain"
          onClick={() => setShowResume(false)}
        >
          <div
            className="relative h-[85vh] w-full max-w-4xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#0c0d11] overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
              <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                Resume
              </h3>
              <div className="flex items-center gap-2">
                <a
                  href={profile?.resumeUrl || ''}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#12141b] px-3 py-1.5 font-mono text-xs text-white transition-colors hover:border-white/[0.22]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </a>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => setShowResume(false)}
                  aria-label="Close resume modal"
                  className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <iframe
              src={`${profile?.resumeUrl}#toolbar=0`}
              className="h-[calc(85vh-52px)] w-full"
              title="Resume document"
            />
          </div>
        </div>
      )}

      <footer
        className={cn(
          'relative border-t border-white/[0.08] bg-[#07070a] px-6 py-14 pb-24 sm:pb-16',
          className
        )}
      >
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            <div>
              <Link
                href="/"
                className="font-display text-lg font-semibold tracking-tight text-white"
              >
                {profile?.name || 'Sam Adrian'}
              </Link>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
                Full-stack engineering, applied AI systems, and interactive WebGL interfaces.
              </p>

              {hasResume && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playFoley('click');
                      setShowResume(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11] px-3.5 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview Resume
                  </button>
                  <a
                    href={profile?.resumeUrl || ''}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-3.5 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download PDF
                  </a>
                </div>
              )}

              <nav aria-label="Footer navigation" className="mt-6 flex flex-wrap gap-5">
                {FOOTER_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="font-mono text-xs text-zinc-500 transition-colors hover:text-zinc-200"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="flex flex-col md:items-end">
              <div className="font-mono text-xs uppercase tracking-wider text-zinc-500">
                Connect
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {profile?.socialLinks &&
                  Object.entries(profile.socialLinks).map(([platform, url]) => (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={platform}
                      title={platform.charAt(0).toUpperCase() + platform.slice(1)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0c0d11] text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white"
                    >
                      {socialIconMap[platform.toLowerCase()] || (
                        <Globe className="h-4 w-4" aria-hidden="true" />
                      )}
                    </a>
                  ))}

                {profile?.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    aria-label="Send email"
                    title="Send Email"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0c0d11] text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>

              {profile?.email && (
                <a
                  href={`mailto:${profile.email}`}
                  className="mt-4 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
                >
                  {profile.email}
                </a>
              )}
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-6 sm:flex-row">
            <p className="font-mono text-xs text-zinc-500 tabular-nums">
              © {currentYear} {profile?.name || 'Sam Adrian'}. Next.js · Three.js · Postgres.
            </p>

            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0c0d11] px-3.5 py-1.5 font-mono text-xs text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              Top
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
