'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Command, Menu, X } from 'lucide-react';
import { useExperienceStore } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import { PersonaSwitcher } from './PersonaSwitcher';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/projects', label: 'Projects' },
  { href: '/architecture', label: 'Architecture' },
  { href: '/case-studies', label: 'Case Studies' },
  { href: '/now', label: 'Now' },
  { href: '/intake', label: 'Intake' },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleCommandPalette = useExperienceStore((s) => s.toggleCommandPalette);

  const handleOpenPalette = () => {
    playFoley('palette-open');
    toggleCommandPalette();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07070a]/82 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-2.5 text-sm font-medium text-zinc-100 transition-colors hover:text-white"
        >
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center rounded border border-white/[0.12] bg-[#0c0d11] font-mono text-[10px]"
            style={{ color: 'var(--accent-primary)' }}
          >
            S
          </span>
          <span className="font-display tracking-tight font-semibold">
            Sam Adrian
          </span>
        </Link>

        {/* Desktop Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-white/[0.08] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <PersonaSwitcher />
          </div>

          <button
            type="button"
            onClick={handleOpenPalette}
            aria-label="Open command palette"
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors cursor-pointer',
              'border border-white/[0.08] bg-[#0c0d11] text-zinc-400',
              'hover:border-white/[0.18] hover:text-zinc-100'
            )}
          >
            <Command className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline font-mono text-[11px]">K</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] bg-[#0c0d11] text-zinc-300 hover:text-white md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#07070a]/96 px-4 py-4 md:hidden">
          <div className="mb-4 sm:hidden">
            <PersonaSwitcher align="left" />
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={cn(
                'rounded-md px-3 py-2 text-sm transition-colors',
                pathname === '/'
                  ? 'bg-white/[0.08] text-white'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
              )}
            >
              Overview
            </Link>
            {NAV_LINKS.map((link) => {
              const isActive =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'rounded-md px-3 py-2 text-sm transition-colors',
                    isActive
                      ? 'bg-white/[0.08] text-white'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
