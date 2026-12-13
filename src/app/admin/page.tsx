'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Cloud,
  Cpu,
  Database,
  Key,
  Laptop,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERSONA_CONFIGS, PERSONA_TYPES } from '@/types/persona';
import type { AnalyticsSummary } from '@/lib/contracts/cms';
import {
  adminFetch,
  formatAdminDateTime,
  getSourceMeta,
} from './_components/admin-api';
import {
  StudioBadge,
  StudioBanner,
  StudioCard,
  StudioPageHeader,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from './_components/studio-ui';

interface ServiceStatus {
  name: string;
  status: 'healthy' | 'degraded' | 'down' | 'not-configured';
  latency?: number;
  error?: string;
  details?: Record<string, unknown>;
}

interface HealthCheckResponse {
  overall: 'healthy' | 'degraded' | 'down';
  timestamp: string;
  services: ServiceStatus[];
  environment: {
    nodeEnv: string;
    configured: Record<string, boolean>;
  };
}

interface ChatTestResult {
  name: string;
  status: 'pass' | 'fail' | 'skip';
  latency?: number;
  error?: string;
  details?: Record<string, unknown>;
}

interface ChatHealthResponse {
  overall: 'pass' | 'partial' | 'fail';
  timestamp: string;
  tests: ChatTestResult[];
  summary: {
    passed: number;
    failed: number;
    skipped: number;
  };
}

interface SyncLogEntry {
  id: string;
  source: string;
  status: string;
  itemsUpdated: number | null;
  details: Record<string, unknown> | null;
  timestamp: string;
}

const SERVICE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Database (Neon)': Database,
  'Notion API': Cloud,
  'Groq API': Cpu,
  'OpenRouter API': Cpu,
  UploadThing: Upload,
};

const HEALTH_TONE = {
  healthy: 'success',
  degraded: 'warning',
  down: 'error',
  'not-configured': 'neutral',
} as const;

const CHAT_TONE = {
  pass: 'success',
  partial: 'warning',
  fail: 'error',
  skip: 'neutral',
} as const;

export default function AdminDashboard() {
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [chatHealth, setChatHealth] = useState<ChatHealthResponse | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30 | 90>(30);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [isLoadingChatHealth, setIsLoadingChatHealth] = useState(false);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [isLoadingSync, setIsLoadingSync] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchHealth = useCallback(async () => {
    setIsLoadingHealth(true);
    try {
      const response = await fetch('/api/health');
      const data = (await response.json()) as HealthCheckResponse;
      setHealth(data);
      setLastChecked(new Date());
    } catch (error) {
      console.error('Failed to fetch health:', error);
    } finally {
      setIsLoadingHealth(false);
    }
  }, []);

  const fetchChatHealth = useCallback(async (quick = true) => {
    setIsLoadingChatHealth(true);
    try {
      const response = await fetch(`/api/health/chat${quick ? '?quick=true' : ''}`);
      const data = (await response.json()) as ChatHealthResponse;
      setChatHealth(data);
    } catch (error) {
      console.error('Failed to fetch chat health:', error);
    } finally {
      setIsLoadingChatHealth(false);
    }
  }, []);

  const fetchSyncLogs = useCallback(async () => {
    const res = await adminFetch<{ logs?: SyncLogEntry[] }>('/api/cms/sync');
    if (res.ok && res.raw && Array.isArray(res.raw.logs)) {
      setSyncLogs(res.raw.logs as SyncLogEntry[]);
    }
  }, []);

  const fetchAnalytics = useCallback(async (days: number) => {
    setIsLoadingAnalytics(true);
    setAnalyticsError(null);
    const res = await adminFetch<AnalyticsSummary>(`/api/cms/analytics?days=${days}`);
    if (res.ok && res.data) {
      setAnalytics(res.data);
    } else if (res.status !== 401) {
      setAnalyticsError(res.error || 'Failed to load persona & behavior analytics');
    }
    setIsLoadingAnalytics(false);
  }, []);

  const handleSync = async () => {
    setIsLoadingSync(true);
    setBanner(null);
    const res = await adminFetch<{ message?: string }>('/api/cms/sync', {
      method: 'POST',
    });
    if (res.ok) {
      setBanner({
        type: 'success',
        text: 'Portfolio paths revalidated and Notion sync completed.',
      });
      await fetchSyncLogs();
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to run manual sync.' });
    }
    setIsLoadingSync(false);
  };

  useEffect(() => {
    void fetchHealth();
    void fetchChatHealth(true);
    void fetchSyncLogs();
  }, [fetchHealth, fetchChatHealth, fetchSyncLogs]);

  useEffect(() => {
    void fetchAnalytics(analyticsDays);
  }, [analyticsDays, fetchAnalytics]);

  const totalConsent = analytics
    ? analytics.consentCounts.accepted + analytics.consentCounts.declined
    : 0;
  const acceptedPct =
    totalConsent > 0 && analytics
      ? Math.round((analytics.consentCounts.accepted / totalConsent) * 100)
      : 0;
  const declinedPct = totalConsent > 0 ? 100 - acceptedPct : 0;

  const maxPersonaCount = analytics
    ? Math.max(
        1,
        ...PERSONA_TYPES.map((p) => analytics.personaBreakdown[p] ?? 0),
        analytics.unclassifiedCount
      )
    : 1;

  const totalDevices = analytics
    ? analytics.deviceBreakdown.desktop +
      analytics.deviceBreakdown.mobile +
      analytics.deviceBreakdown.tablet
    : 0;

  return (
    <div className="space-y-8">
      <StudioPageHeader
        telemetry="TELEMETRY // SYSTEM OVERVIEW"
        title="Admin Studio Dashboard"
        description="Live infrastructure probes, AI chat diagnostics, visitor persona telemetry, and multi-source ISR sync logs."
        actions={
          <>
            <button
              type="button"
              onClick={() => void fetchHealth()}
              disabled={isLoadingHealth}
              className={studioSecondaryBtnClass}
            >
              {isLoadingHealth ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              Check Health
            </button>
            <button
              type="button"
              onClick={handleSync}
              disabled={isLoadingSync}
              className={studioPrimaryBtnClass}
            >
              {isLoadingSync ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              {isLoadingSync ? 'Syncing…' : 'Sync Now'}
            </button>
          </>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Overall System Status Banner */}
      {health && (
        <div
          className={cn(
            'rounded-xl border px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-[#0c0d11]',
            health.overall === 'healthy' && 'border-[#3ECF8E]/30',
            health.overall === 'degraded' && 'border-[#D99B4E]/30',
            health.overall === 'down' && 'border-[#E26D69]/35'
          )}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-lg border shrink-0',
                health.overall === 'healthy' && 'bg-[#3ECF8E]/10 border-[#3ECF8E]/30 text-[#74DFB0]',
                health.overall === 'degraded' && 'bg-[#D99B4E]/10 border-[#D99B4E]/30 text-[#EBBF82]',
                health.overall === 'down' && 'bg-[#E26D69]/10 border-[#E26D69]/30 text-[#EE9B98]'
              )}
            >
              <Activity className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-zinc-100 capitalize">
                  System {health.overall}
                </h2>
                <StudioBadge tone={HEALTH_TONE[health.overall]}>
                  {health.environment.nodeEnv}
                </StudioBadge>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Probed {health.services.length} core integrations across Postgres, Notion, LLM inference, and storage.
              </p>
            </div>
          </div>
          {lastChecked && (
            <div className="flex items-center gap-1.5 text-xs telemetry-num text-zinc-500 shrink-0">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Last checked {formatAdminDateTime(lastChecked)}
            </div>
          )}
        </div>
      )}

      {/* Live Persona & Behavior Analytics */}
      <StudioCard
        title="Live Persona & Behavior Analytics"
        telemetry="GET /api/cms/analytics"
        action={
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Analytics time window"
              className="inline-flex rounded-lg border border-white/[0.08] bg-[#11131a] p-0.5"
            >
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setAnalyticsDays(days)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                    analyticsDays === days
                      ? 'bg-[#5B8DEF]/20 text-[#8FB2F5]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {days}d
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchAnalytics(analyticsDays)}
              disabled={isLoadingAnalytics}
              aria-label="Refresh analytics summary"
              className={cn(studioSecondaryBtnClass, 'px-2.5 py-1.5 text-xs')}
            >
              {isLoadingAnalytics ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        }
      >
        {analyticsError ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#E26D69]/30 bg-[#E26D69]/10 px-4 py-3 text-xs text-[#EE9B98]">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{analyticsError}</span>
          </div>
        ) : !analytics && isLoadingAnalytics ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs font-mono text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#7FA6C9]" aria-hidden="true" />
            Loading anonymized behavior telemetry…
          </div>
        ) : analytics ? (
          <div className="space-y-6">
            {/* Top KPI Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Total Sessions</span>
                  <Users className="w-3.5 h-3.5 text-[#7FA6C9]" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-semibold telemetry-num text-zinc-50">
                  {new Intl.NumberFormat().format(analytics.totalSessions)}
                </p>
                <p className="mt-1 text-[11px] font-mono text-zinc-500">all recorded fingerprints (hashed)</p>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Recent ({analytics.windowDays}d Window)</span>
                  <BarChart3 className="w-3.5 h-3.5 text-[#3ECF8E]" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-semibold telemetry-num text-zinc-50">
                  {new Intl.NumberFormat().format(analytics.recentSessionCount)}
                </p>
                <p className="mt-1 text-[11px] font-mono text-zinc-500">
                  active within last {analytics.windowDays} days
                </p>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4 sm:col-span-2">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Tracking Consent Split</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5B8DEF]" aria-hidden="true" />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-semibold telemetry-num text-[#74DFB0]">
                      {new Intl.NumberFormat().format(analytics.consentCounts.accepted)}
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      accepted ({acceptedPct}%)
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-semibold telemetry-num text-zinc-300">
                      {new Intl.NumberFormat().format(analytics.consentCounts.declined)}
                    </span>
                    <span className="text-xs font-mono text-zinc-500">
                      declined ({declinedPct}%)
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 h-2 w-full rounded-full bg-white/[0.06] overflow-hidden flex">
                  <div
                    className="h-full bg-[#3ECF8E] transition-[width] duration-300"
                    style={{ width: `${acceptedPct}%` }}
                  />
                  <div
                    className="h-full bg-zinc-600/70 transition-[width] duration-300"
                    style={{ width: `${declinedPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Persona Breakdown + Top Keywords + Devices */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* 6-Persona Distribution */}
              <div className="lg:col-span-6 rounded-lg border border-white/[0.07] bg-[#11131a] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                    6-Persona Distribution
                  </h3>
                  <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                    {analytics.unclassifiedCount} unclassified
                  </span>
                </div>

                <div className="space-y-2.5">
                  {PERSONA_TYPES.map((personaId) => {
                    const cfg = PERSONA_CONFIGS[personaId];
                    const count = analytics.personaBreakdown[personaId] ?? 0;
                    const barPct = Math.round((count / maxPersonaCount) * 100);
                    const sharePct =
                      analytics.totalSessions > 0
                        ? Math.round((count / analytics.totalSessions) * 100)
                        : 0;

                    return (
                      <div key={personaId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 text-zinc-200 min-w-0">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: cfg.tokens.accentPrimary }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{cfg.name}</span>
                            <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline">
                              {cfg.webglGeometry}
                            </span>
                          </span>
                          <span className="telemetry-num text-xs text-zinc-300 shrink-0">
                            {count}{' '}
                            <span className="text-zinc-500">({sharePct}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${count > 0 ? Math.max(barPct, 4) : 0}%`,
                              backgroundColor: cfg.tokens.accentPrimary,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hovered Keywords + Device Breakdown */}
              <div className="lg:col-span-6 grid grid-cols-1 gap-4">
                <div className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                      Top Hovered Keywords
                    </h3>
                    <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                      top {analytics.topHoveredKeywords.length}
                    </span>
                  </div>
                  {analytics.topHoveredKeywords.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-3">
                      No hovered keyword clusters aggregated yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {analytics.topHoveredKeywords.map((item) => (
                        <span
                          key={item.keyword}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#0c0d11] px-2.5 py-1 text-xs"
                        >
                          <span className="text-zinc-200">{item.keyword}</span>
                          <span className="telemetry-num text-[11px] text-[#7FA6C9]">
                            {item.count}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                      Device Breakdown
                    </h3>
                    <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                      {totalDevices} classified
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { key: 'desktop', label: 'Desktop', icon: Laptop, color: '#5B8DEF' },
                        { key: 'mobile', label: 'Mobile', icon: Smartphone, color: '#3ECF8E' },
                        { key: 'tablet', label: 'Tablet', icon: Tablet, color: '#D99B4E' },
                      ] as const
                    ).map((device) => {
                      const Icon = device.icon;
                      const count = analytics.deviceBreakdown[device.key] ?? 0;
                      const pct =
                        totalDevices > 0 ? Math.round((count / totalDevices) * 100) : 0;

                      return (
                        <div
                          key={device.key}
                          className="rounded-lg border border-white/[0.07] bg-[#0c0d11] p-3"
                        >
                          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{device.label}</span>
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between">
                            <span className="text-lg font-semibold telemetry-num text-zinc-100">
                              {count}
                            </span>
                            <span className="text-[11px] telemetry-num text-zinc-500">
                              {pct}%
                            </span>
                          </div>
                          <div className="mt-2 h-1 w-full rounded-full bg-white/[0.05] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${count > 0 ? Math.max(pct, 6) : 0}%`,
                                backgroundColor: device.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] font-mono text-zinc-500">
              <span>Anonymized aggregate telemetry (no PII or raw fingerprints exposed)</span>
              <span className="telemetry-num">
                generated {formatAdminDateTime(analytics.generatedAt)}
              </span>
            </div>
          </div>
        ) : null}
      </StudioCard>

      {/* Services Grid */}
      <StudioCard title="System Health Probes" telemetry="GET /api/health">
        {!health ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-mono text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#7FA6C9]" aria-hidden="true" />
            Probing core services…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {health.services.map((service) => {
              const Icon = SERVICE_ICONS[service.name] || Cloud;
              const tone = HEALTH_TONE[service.status];
              return (
                <div
                  key={service.name}
                  className="rounded-lg border border-white/[0.07] bg-[#11131a] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] bg-[#0c0d11] text-zinc-300 shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <h3 className="text-sm font-medium text-zinc-100 truncate">
                        {service.name}
                      </h3>
                    </div>
                    <StudioBadge tone={tone}>{service.status}</StudioBadge>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                    <span>
                      {service.latency !== undefined ? (
                        <span className="telemetry-num text-zinc-300">{service.latency} ms</span>
                      ) : (
                        'no probe latency'
                      )}
                    </span>
                  </div>
                  {service.error && (
                    <p className="text-xs text-[#EE9B98] truncate" title={service.error}>
                      {service.error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </StudioCard>

      {/* Chat Health Tests */}
      <StudioCard
        title="Chat Health Diagnostics"
        telemetry="GET /api/health/chat"
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchChatHealth(true)}
              disabled={isLoadingChatHealth}
              className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
            >
              {isLoadingChatHealth ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Quick Test
            </button>
            <button
              type="button"
              onClick={() => void fetchChatHealth(false)}
              disabled={isLoadingChatHealth}
              className={cn(studioPrimaryBtnClass, 'px-3 py-1.5 text-xs')}
            >
              {isLoadingChatHealth ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Full Test
            </button>
          </div>
        }
      >
        {chatHealth ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-white/[0.07] bg-[#11131a] px-4 py-3">
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4 h-4 text-[#7FA6C9]" aria-hidden="true" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100">
                      Chat Pipeline Status
                    </span>
                    <StudioBadge tone={CHAT_TONE[chatHealth.overall]}>
                      {chatHealth.overall}
                    </StudioBadge>
                  </div>
                  <p className="text-xs font-mono text-zinc-400 telemetry-num mt-0.5">
                    {chatHealth.summary.passed} passed · {chatHealth.summary.failed} failed ·{' '}
                    {chatHealth.summary.skipped} skipped
                  </p>
                </div>
              </div>
              <span className="text-xs telemetry-num text-zinc-500">
                {formatAdminDateTime(chatHealth.timestamp)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {chatHealth.tests.map((test) => (
                <div
                  key={test.name}
                  className="rounded-lg border border-white/[0.07] bg-[#11131a] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-medium text-zinc-100">{test.name}</h4>
                    <StudioBadge tone={CHAT_TONE[test.status]}>{test.status}</StudioBadge>
                  </div>
                  {test.latency !== undefined && (
                    <p className="text-[11px] telemetry-num text-zinc-400">
                      latency: {test.latency} ms
                    </p>
                  )}
                  {test.error && (
                    <p className="text-xs text-[#EE9B98] truncate" title={test.error}>
                      {test.error}
                    </p>
                  )}
                  {test.details && (
                    <details className="pt-1">
                      <summary className="text-[11px] font-mono text-zinc-500 cursor-pointer hover:text-zinc-300">
                        Inspect payload
                      </summary>
                      <pre className="mt-1.5 text-[11px] font-mono text-zinc-300 bg-[#07070a] border border-white/[0.07] p-2.5 rounded-md overflow-auto max-h-32">
                        {JSON.stringify(test.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs font-mono text-zinc-500">
            {isLoadingChatHealth
              ? 'Running AI chat health probes…'
              : 'Click Quick Test or Full Test to probe AI inference and tool calling.'}
          </div>
        )}
      </StudioCard>

      {/* Env Configuration + Recent Sync Logs */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <StudioCard
          title="Environment Configuration"
          telemetry="RUNTIME SECRETS"
          className="xl:col-span-5"
        >
          {health ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {Object.entries(health.environment.configured).map(([key, configured]) => (
                <div
                  key={key}
                  className={cn(
                    'rounded-lg border p-3 flex flex-col justify-between gap-2',
                    configured
                      ? 'border-[#3ECF8E]/25 bg-[#3ECF8E]/[0.04]'
                      : 'border-white/[0.08] bg-[#11131a]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    {configured ? (
                      <CheckCircle2 className="w-4 h-4 text-[#3ECF8E]" aria-hidden="true" />
                    ) : (
                      <Key className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                    )}
                    <span
                      className={cn(
                        'text-[10px] font-mono',
                        configured ? 'text-[#74DFB0]' : 'text-zinc-500'
                      )}
                    >
                      {configured ? 'set' : 'unset'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-200 capitalize truncate">
                    {key.replace(/([A-Z])/g, ' $1').trim()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs font-mono text-zinc-500 py-6 text-center">
              Loading environment flags…
            </p>
          )}
        </StudioCard>

        <StudioCard
          title="Recent Sync Logs"
          telemetry="mcp · notion-webhook · manual · cms"
          className="xl:col-span-7"
          action={
            <Link
              href="/admin/sync"
              className="inline-flex items-center gap-1 text-xs font-mono text-[#8FB2F5] hover:text-white transition-colors"
            >
              All Logs
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {syncLogs.length === 0 ? (
            <p className="py-8 text-center text-xs font-mono text-zinc-500">
              No sync or revalidation events recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06] -my-2">
              {syncLogs.slice(0, 6).map((log) => {
                const sourceMeta = getSourceMeta(log.source);
                const isSuccess = log.status === 'success';
                return (
                  <div
                    key={log.id}
                    className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isSuccess ? (
                        <CheckCircle2
                          className="w-4 h-4 text-[#3ECF8E] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="w-4 h-4 text-[#E26D69] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StudioBadge tone={sourceMeta.tone}>{sourceMeta.label}</StudioBadge>
                          <StudioBadge tone={isSuccess ? 'success' : 'error'}>
                            {log.status}
                          </StudioBadge>
                          <span className="text-xs telemetry-num text-zinc-300">
                            {log.itemsUpdated ?? 0} items updated
                          </span>
                        </div>
                        {log.details && Array.isArray(log.details.paths) && (
                          <p className="text-[11px] font-mono text-zinc-500 truncate">
                            paths: {(log.details.paths as string[]).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] telemetry-num text-zinc-500 shrink-0">
                      {formatAdminDateTime(log.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </StudioCard>
      </div>
    </div>
  );
}
