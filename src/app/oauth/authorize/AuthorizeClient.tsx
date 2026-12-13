'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Plug,
  ShieldCheck,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  studioDangerBtnClass,
  studioInputClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '@/app/admin/_components/studio-ui';

interface AuthorizeClientProps {
  clientId: string;
  clientName: string;
  redirectUri: string;
  redirectHost: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  state?: string;
  scope: string;
  resource?: string;
  hasActiveSession: boolean;
}

export function AuthorizeClient({
  clientId,
  clientName,
  redirectUri,
  redirectHost,
  codeChallenge,
  codeChallengeMethod,
  state,
  scope,
  resource,
  hasActiveSession,
}: AuthorizeClientProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function submitDecision(action: 'approve' | 'deny') {
    setError('');

    if (action === 'approve' && !hasActiveSession) {
      if (!username.trim()) {
        setError('Enter your Admin Studio username.');
        usernameRef.current?.focus();
        return;
      }
      if (!password) {
        setError('Enter your Admin Studio password.');
        passwordRef.current?.focus();
        return;
      }
    }

    setSubmitting(action);

    try {
      const response = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          clientId,
          redirectUri,
          codeChallenge,
          codeChallengeMethod,
          state,
          scope,
          resource,
          ...(hasActiveSession
            ? {}
            : { username: username.trim(), password }),
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        redirectUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.success || !data.redirectUrl) {
        setError(data.error || 'Authorization failed. Check credentials and try again.');
        setSubmitting(null);
        return;
      }

      window.location.assign(data.redirectUrl);
    } catch {
      setError('Unable to reach authorization endpoint. Please try again.');
      setSubmitting(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-xs font-mono text-zinc-400 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF] rounded"
          >
            samadrian.pro
          </Link>
          <span className="text-[11px] font-mono text-zinc-500" translate="no">
            MCP // OAUTH 2.1
          </span>
        </div>

        <div className="rounded-xl bg-[#0c0d11] border border-white/[0.09] p-6 sm:p-7 shadow-2xl space-y-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#5B8DEF]/30 bg-[#5B8DEF]/10 px-2.5 py-1 text-[11px] font-mono text-[#8FB2F5]">
              <Plug className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CONNECTOR AUTHORIZATION</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50 text-balance">
              Authorize <span className="text-[#8FB2F5]">{clientName}</span>
            </h1>
            <p className="text-sm text-zinc-400">
              Grant this external AI app MCP access to read and manage your portfolio CMS,
              experience history, Notion sync, and analytics.
            </p>
          </div>

          <div className="rounded-lg bg-[#11131a] border border-white/[0.08] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Callback Host</span>
              <span className="font-mono text-zinc-200 truncate">{redirectHost}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Requested Scope</span>
              <span className="font-mono text-[#74DFB0]">{scope}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Security</span>
              <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
                <ShieldCheck className="w-3.5 h-3.5 text-[#3ECF8E]" aria-hidden="true" />
                PKCE S256
              </span>
            </div>
            {resource && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Endpoint</span>
                <span className="font-mono text-zinc-300 truncate">{resource}</span>
              </div>
            )}
          </div>

          {hasActiveSession ? (
            <div className="rounded-lg border border-[#3ECF8E]/30 bg-[#3ECF8E]/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#9CE8C4]">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#3ECF8E]" aria-hidden="true" />
              <span>Signed in via active Admin Studio session.</span>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitDecision('approve');
              }}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="oauth-username"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Admin Username
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    ref={usernameRef}
                    id="oauth-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter admin username…"
                    disabled={submitting !== null}
                    className={cn(studioInputClass, 'pl-10')}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="oauth-password"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Admin Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    ref={passwordRef}
                    id="oauth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password…"
                    disabled={submitting !== null}
                    className={cn(studioInputClass, 'pl-10 pr-10')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <button type="submit" className="sr-only" aria-hidden="true" tabIndex={-1} />
            </form>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#E26D69]/40 bg-[#E26D69]/12 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#F5B7B5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E26D69]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void submitDecision('deny')}
              disabled={submitting !== null}
              className={cn(studioSecondaryBtnClass, 'sm:w-auto w-full')}
            >
              {submitting === 'deny' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Denying…
                </>
              ) : (
                'Cancel'
              )}
            </button>

            <button
              type="button"
              onClick={() => void submitDecision('approve')}
              disabled={submitting !== null}
              className={cn(studioPrimaryBtnClass, 'sm:flex-1 w-full')}
            >
              {submitting === 'approve' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Authorizing…
                </>
              ) : hasActiveSession ? (
                'Approve & Connect App'
              ) : (
                'Sign In & Authorize App'
              )}
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] font-mono text-zinc-500">
          Tokens are revocable anytime in{' '}
          <Link href="/admin/mcp" className="text-zinc-300 underline hover:text-white">
            /admin/mcp
          </Link>
          . Client ID: <span className="text-zinc-400">{clientId}</span>
        </p>
      </div>
    </div>
  );
}

export function AuthorizeErrorView({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl bg-[#0c0d11] border border-[#E26D69]/35 p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#EE9B98] text-xs font-mono">
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
          <span>OAUTH AUTHORIZATION ERROR</span>
        </div>
        <h1 className="text-lg font-semibold text-zinc-100">{title}</h1>
        <p className="text-sm text-zinc-400">{detail}</p>
        <div className="pt-2">
          <Link href="/" className={cn(studioDangerBtnClass, 'w-full')}>
            Return to Portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}
