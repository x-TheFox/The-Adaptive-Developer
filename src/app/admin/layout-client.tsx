'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { MotionConfig } from 'framer-motion';
import {
  LayoutDashboard,
  User,
  Sparkles,
  BriefcaseBusiness,
  FolderKanban,
  Radio,
  Code2,
  Award,
  BookOpen,
  Network,
  Info,
  RefreshCw,
  LogOut,
  ArrowUpRight,
  Menu,
  Plug,
  X,
  Terminal,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Telemetry',
    items: [
      { href: '/admin', label: 'Dashboard', code: 'SYS', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Identity & Hero',
    items: [
      { href: '/admin/profile', label: 'Profile', code: 'PRF', icon: User },
      { href: '/admin/hero', label: 'Hero Content', code: 'HRO', icon: Sparkles },
      { href: '/admin/about', label: 'About', code: 'ABT', icon: Info },
    ],
  },
  {
    label: 'Portfolio & Timeline',
    items: [
      { href: '/admin/experience', label: 'Experience', code: 'EXP', icon: BriefcaseBusiness },
      { href: '/admin/projects', label: 'Projects', code: 'PRJ', icon: FolderKanban },
      { href: '/admin/now', label: 'Now Page', code: 'NOW', icon: Radio },
      { href: '/admin/skills', label: 'Skills', code: 'SKL', icon: Code2 },
      { href: '/admin/certificates', label: 'Certificates', code: 'CRT', icon: Award },
    ],
  },
  {
    label: 'Deep Dives & Sync',
    items: [
      { href: '/admin/case-studies', label: 'Case Studies', code: 'CST', icon: BookOpen },
      { href: '/admin/architecture', label: 'Architecture', code: 'ARC', icon: Network },
      { href: '/admin/sync', label: 'Sync & Logs', code: 'SYN', icon: RefreshCw },
      { href: '/admin/mcp', label: 'MCP Connector', code: 'MCP', icon: Plug },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  if (isLoginPage) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="admin-studio min-h-screen bg-[#07070a] text-zinc-100">
          {children}
        </div>
      </MotionConfig>
    );
  }

  const activeItem =
    ALL_NAV_ITEMS.find((item) => item.href === pathname) ??
    ALL_NAV_ITEMS.find((item) => item.href !== '/admin' && pathname.startsWith(item.href));

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/cms/auth', { method: 'DELETE' });
      router.push('/admin/login');
      router.refresh();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="admin-studio min-h-screen bg-[#07070a] text-zinc-100">
        <a
          href="#admin-main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-[#5B8DEF] focus:px-3 focus:py-2 focus:text-xs focus:font-mono focus:text-[#07070a]"
        >
          Skip to main content
        </a>

        {/* Mobile Header */}
        <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-[#0c0d11]/95 backdrop-blur-md border-b border-white/[0.08] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.1] bg-[#11131a] text-[#7FA6C9] shrink-0">
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-100 truncate">
                {activeItem?.label ?? 'Admin Studio'}
              </p>
              <p className="text-[10px] font-mono text-zinc-500 truncate" translate="no">
                {pathname}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#11131a] px-2.5 py-1.5 text-xs font-mono text-zinc-300 hover:text-white transition-colors"
            >
              Site
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
              className="p-2 rounded-md border border-white/[0.08] bg-[#11131a] text-zinc-300 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
            >
              {sidebarOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Sidebar / Mobile Drawer */}
        <aside
          aria-label="Admin Studio navigation"
          className={cn(
            'fixed top-0 left-0 z-50 h-screen w-64 bg-[#0c0d11] border-r border-white/[0.08] flex flex-col transition-transform duration-200 overscroll-contain lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {/* Brand Header */}
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF] rounded-md"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#11131a] text-[#7FA6C9]">
                <Terminal className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-zinc-100">
                  Adaptive Studio
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500" translate="no">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#3ECF8E]" />
                  CMS // 12 MODULES
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="px-2.5 text-[10px] font-mono text-zinc-500 tracking-wider">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive =
                      item.href === '/admin'
                        ? pathname === '/admin'
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                          isActive
                            ? 'bg-white/[0.07] text-zinc-50 font-medium border border-white/[0.09]'
                            : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent'
                        )}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0 transition-colors',
                              isActive ? 'text-[#5B8DEF]' : 'text-zinc-500 group-hover:text-zinc-300'
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          translate="no"
                          className={cn(
                            'text-[10px] font-mono px-1.5 py-0.5 rounded border',
                            isActive
                              ? 'border-[#5B8DEF]/35 bg-[#5B8DEF]/12 text-[#8FB2F5]'
                              : 'border-transparent text-zinc-600 group-hover:text-zinc-400'
                          )}
                        >
                          {item.code}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Footer Actions */}
          <div className="p-3 border-t border-white/[0.08] space-y-1.5 bg-[#0a0b0f]">
            <Link
              href="/"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
            >
              <span>View Public Portfolio</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#EE9B98] hover:bg-[#E26D69]/12 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26D69]"
            >
              <span>{isLoggingOut ? 'Signing Out…' : 'Sign Out'}</span>
              {isLoggingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </aside>

        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Workspace */}
        <main
          id="admin-main-content"
          className="lg:pl-64 pt-14 lg:pt-0 min-h-screen"
        >
          {/* Desktop Telemetry Top Strip */}
          <div className="hidden lg:flex items-center justify-between h-12 px-8 border-b border-white/[0.07] bg-[#0c0d11]/60">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-500" translate="no">
              <span className="text-zinc-400">studio</span>
              <span>/</span>
              <span className="text-zinc-200">{activeItem?.label ?? 'Admin'}</span>
              <span className="ml-2 rounded border border-white/[0.08] bg-[#11131a] px-1.5 py-0.5 text-[10px] text-zinc-400">
                {pathname}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500" translate="no">
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3ECF8E]" />
                session active
              </span>
            </div>
          </div>

          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
