'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Terminal,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { studioInputClass, studioPrimaryBtnClass } from '../_components/studio-ui';

interface FieldErrors {
  username?: string;
  password?: string;
}

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (!username.trim()) {
      errors.username = 'Enter your admin username.';
    }
    if (!password) {
      errors.password = 'Enter your admin password.';
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    const errors = validate();
    setFieldErrors(errors);

    if (errors.username) {
      usernameRef.current?.focus();
      return;
    }
    if (errors.password) {
      passwordRef.current?.focus();
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/cms/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = (await response.json()) as { success?: boolean; error?: string };

      if (!response.ok || !data.success) {
        setServerError(
          data.error || 'Authentication failed. Check your credentials and try again.'
        );
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setServerError('Unable to reach the authentication endpoint. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07070a] admin-grid-backdrop flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF] rounded"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Portfolio
          </Link>
          <span className="text-[11px] font-mono text-zinc-500" translate="no">
            AUTH // GATEWAY
          </span>
        </div>

        <div className="rounded-xl bg-[#0c0d11] border border-white/[0.09] p-7 sm:p-8 shadow-2xl">
          <div className="mb-7 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-md border border-white/[0.09] bg-[#11131a] px-2.5 py-1 text-[11px] font-mono text-[#7FA6C9]">
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span translate="no">ADAPTIVE STUDIO</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50 text-balance">
              Sign In to Admin Studio
            </h1>
            <p className="text-sm text-zinc-400">
              Authenticate to manage CMS content, persona presets, and live sync telemetry.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  ref={usernameRef}
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                  placeholder="Enter admin username…"
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'username-error' : undefined}
                  disabled={isLoading}
                  className={cn(
                    studioInputClass,
                    'pl-10',
                    fieldErrors.username && 'border-[#E26D69]/60 focus-visible:ring-[#E26D69]/70'
                  )}
                />
              </div>
              {fieldErrors.username && (
                <p id="username-error" className="mt-1.5 text-xs text-[#EE9B98]">
                  {fieldErrors.username}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  ref={passwordRef}
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Enter admin password…"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                  disabled={isLoading}
                  className={cn(
                    studioInputClass,
                    'pl-10 pr-10',
                    fieldErrors.password && 'border-[#E26D69]/60 focus-visible:ring-[#E26D69]/70'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="password-error" className="mt-1.5 text-xs text-[#EE9B98]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-lg border border-[#E26D69]/30 bg-[#E26D69]/10 px-3.5 py-2.5 text-xs text-[#EE9B98]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className={cn(studioPrimaryBtnClass, 'w-full py-2.5 mt-2')}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] font-mono text-zinc-600">
          HMAC-SHA256 revocable admin sessions · HTTP-only cookie
        </p>
      </div>
    </div>
  );
}
