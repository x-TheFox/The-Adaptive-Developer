'use client';

import { AnimateIn } from '@/components/animations/AnimateIn';

export function PageLoading({ message = 'Loading…' }: { message?: string }) {
  return (
    <div className="min-h-screen bg-[#07070a] px-6 py-20 text-zinc-100">
      <div className="mx-auto w-full max-w-5xl">
        <AnimateIn distance={8} duration={0.2}>
          <div className="space-y-8" role="status" aria-live="polite">
            <div className="space-y-3 border-b border-white/[0.08] pb-8">
              <div className="h-3 w-28 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-10 w-2/3 animate-pulse rounded-lg bg-[#0c0d11] border border-white/[0.06]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-white/[0.05]" />
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11]"
                >
                  <div className="aspect-video animate-pulse bg-white/[0.04]" />
                  <div className="space-y-3 p-5">
                    <div className="h-3 w-20 animate-pulse rounded bg-white/[0.06]" />
                    <div className="h-5 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                    <div className="h-3 w-full animate-pulse rounded bg-white/[0.04]" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-white/[0.04]" />
                  </div>
                </div>
              ))}
            </div>

            <div className="font-mono text-xs text-zinc-500">{message}</div>
          </div>
        </AnimateIn>
      </div>
    </div>
  );
}
