'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  Loader2,
  RefreshCw,
  Search,
  Terminal,
  Webhook,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  adminFetch,
  formatAdminDateTime,
  getSourceMeta,
} from '../_components/admin-api';
import {
  StudioBadge,
  StudioBanner,
  StudioCard,
  StudioLoading,
  StudioPageHeader,
  studioInputClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

interface SyncLogEntry {
  id: string;
  source: string;
  status: string;
  itemsUpdated: number | null;
  details: Record<string, unknown> | null;
  timestamp: string;
}

interface SyncPostResult {
  success: boolean;
  message?: string;
  paths?: string[];
  notionSync?: {
    caseStudies: { synced: number; errors: number };
    architecture: { synced: number; errors: number };
  };
}

const PRIMARY_SOURCE_FILTERS = ['all', 'mcp', 'notion-webhook', 'manual', 'cms'] as const;

const subscribeEmpty = () => () => {};
const getWindowOrigin = () => window.location.origin;
const getServerOrigin = () => 'https://yourdomain.com';

export default function SyncAdminPage() {
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastResult, setLastResult] = useState<SyncPostResult | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'error'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const webhookOrigin = useSyncExternalStore(
    subscribeEmpty,
    getWindowOrigin,
    getServerOrigin
  );

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    const res = await adminFetch<{ logs?: SyncLogEntry[] }>('/api/cms/sync');
    if (res.ok && res.raw && Array.isArray(res.raw.logs)) {
      setLogs(res.raw.logs as SyncLogEntry[]);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to load sync logs.' });
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    adminFetch<{ logs?: SyncLogEntry[] }>('/api/cms/sync').then((res) => {
      if (!active) return;
      if (res.ok && res.raw && Array.isArray(res.raw.logs)) {
        setLogs(res.raw.logs as SyncLogEntry[]);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load sync logs.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    setBanner(null);
    setLastResult(null);

    const res = await adminFetch<SyncPostResult>('/api/cms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (res.ok && res.raw) {
      const payload = res.raw as unknown as SyncPostResult;
      setLastResult(payload);
      setBanner({
        type: 'success',
        text: payload.message || 'ISR paths revalidated and local Notion records synced.',
      });
      await fetchLogs();
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Manual sync failed.' });
    }
    setIsSyncing(false);
  };

  const extraSources = useMemo(() => {
    const primarySet = new Set<string>(PRIMARY_SOURCE_FILTERS);
    return Array.from(new Set(logs.map((l) => l.source))).filter((s) => !primarySet.has(s));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (sourceFilter !== 'all' && log.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.source.toLowerCase().includes(q) ||
        log.status.toLowerCase().includes(q) ||
        JSON.stringify(log.details ?? {}).toLowerCase().includes(q)
      );
    });
  }, [logs, sourceFilter, statusFilter, searchQuery]);

  const countForSource = (src: string) =>
    src === 'all' ? logs.length : logs.filter((l) => l.source === src).length;

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="OPERATIONS // /api/cms/sync"
        title="Sync & Revalidation Logs"
        description="Trigger manual ISR cache revalidation + Notion push, and audit sync telemetry across MCP, webhooks, and CMS edits."
        actions={
          <>
            <button
              type="button"
              onClick={() => void fetchLogs()}
              disabled={isLoading}
              className={studioSecondaryBtnClass}
            >
              <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} aria-hidden="true" />
              Refresh Logs
            </button>
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={isSyncing}
              className={studioPrimaryBtnClass}
            >
              {isSyncing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Syncing…
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Sync &amp; Revalidate
                </>
              )}
            </button>
          </>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Last Sync Result */}
      {lastResult && (
        <StudioCard
          title="Latest Manual Sync Output"
          telemetry="POST /api/cms/sync"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/[0.08] bg-[#11131a] p-4">
              <p className="text-xs font-mono text-zinc-400">Revalidated Routes</p>
              <p className="mt-1.5 text-2xl font-semibold telemetry-num text-[#74DFB0]">
                {lastResult.paths?.length ?? 0}
              </p>
              {lastResult.paths && lastResult.paths.length > 0 && (
                <p className="mt-1 text-[11px] font-mono text-zinc-500 truncate">
                  {lastResult.paths.join(', ')}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#11131a] p-4">
              <p className="text-xs font-mono text-zinc-400">Case Studies → Notion</p>
              <p className="mt-1.5 text-2xl font-semibold telemetry-num text-zinc-100">
                {lastResult.notionSync?.caseStudies.synced ?? 0} synced
              </p>
              <p className="mt-1 text-[11px] font-mono text-zinc-500 telemetry-num">
                {lastResult.notionSync?.caseStudies.errors ?? 0} errors
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#11131a] p-4">
              <p className="text-xs font-mono text-zinc-400">Architecture → Notion</p>
              <p className="mt-1.5 text-2xl font-semibold telemetry-num text-zinc-100">
                {lastResult.notionSync?.architecture.synced ?? 0} synced
              </p>
              <p className="mt-1 text-[11px] font-mono text-zinc-500 telemetry-num">
                {lastResult.notionSync?.architecture.errors ?? 0} errors
              </p>
            </div>
          </div>
        </StudioCard>
      )}

      {/* Source Architecture Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            source: 'mcp',
            title: 'MCP Server',
            desc: 'Claude/Codex stdio & HTTP tool mutations calling revalidatePortfolioPaths.',
            icon: Terminal,
          },
          {
            source: 'notion-webhook',
            title: 'Notion Webhook',
            desc: 'HMAC-verified Notion database update notifications to /api/notion/revalidate.',
            icon: Webhook,
          },
          {
            source: 'manual',
            title: 'Manual Trigger',
            desc: 'Admin Studio Sync & Revalidate invocations pushing local Notion items.',
            icon: RefreshCw,
          },
          {
            source: 'cms',
            title: 'CMS Writes',
            desc: 'Automatic ISR invalidations from Experience, Projects, and Now Studio CRUD.',
            icon: Database,
          },
        ].map((item) => {
          const Icon = item.icon;
          const meta = getSourceMeta(item.source);
          return (
            <div
              key={item.source}
              className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                <StudioBadge tone={meta.tone}>{meta.label}</StudioBadge>
              </div>
              <h2 className="text-sm font-semibold text-zinc-100">{item.title}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Filter Bar + Log Stream */}
      <StudioCard
        title="Sync Activity Stream"
        telemetry={`${filteredLogs.length} OF ${logs.length} EVENTS`}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {[...PRIMARY_SOURCE_FILTERS, ...extraSources].map((src) => {
                const active = sourceFilter === src;
                const count = countForSource(src);
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSourceFilter(src)}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                      active
                        ? 'border-[#5B8DEF]/45 bg-[#5B8DEF]/18 text-[#8FB2F5]'
                        : 'border-white/[0.08] bg-[#11131a] text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {src} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Filter sync logs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter paths or details…"
                  className={cn(studioInputClass, 'pl-8 py-1.5 text-xs w-52')}
                />
              </div>

              <select
                aria-label="Filter by sync status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'success' | 'error')
                }
                className={cn(studioInputClass, 'w-auto py-1.5 text-xs font-mono')}
              >
                <option value="all">all statuses</option>
                <option value="success">success</option>
                <option value="error">error</option>
              </select>
            </div>
          </div>

          {isLoading ? (
            <StudioLoading label="Fetching sync logs…" />
          ) : filteredLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/[0.1] bg-[#07070a] py-12 text-center text-xs font-mono text-zinc-500">
              {logs.length === 0
                ? 'No sync activity recorded yet. Click Sync & Revalidate to run a sync.'
                : 'No sync logs match the active filters.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#07070a]">
              {filteredLogs.map((log) => {
                const sourceMeta = getSourceMeta(log.source);
                const isSuccess = log.status === 'success';
                return (
                  <div key={log.id} className="p-4 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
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
                        <StudioBadge tone={sourceMeta.tone}>{sourceMeta.label}</StudioBadge>
                        <StudioBadge tone={isSuccess ? 'success' : 'error'}>
                          {log.status}
                        </StudioBadge>
                        <span className="text-xs telemetry-num text-zinc-300">
                          {log.itemsUpdated ?? 0} items updated
                        </span>
                      </div>

                      <span className="text-xs telemetry-num text-zinc-500">
                        {formatAdminDateTime(log.timestamp)}
                      </span>
                    </div>

                    {log.details && (
                      <details>
                        <summary className="text-[11px] font-mono text-zinc-500 cursor-pointer hover:text-zinc-300">
                          View event payload
                        </summary>
                        <pre className="mt-2 rounded-md border border-white/[0.07] bg-[#0c0d11] p-3 text-[11px] font-mono text-zinc-300 overflow-x-auto">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </StudioCard>

      {/* Webhook Endpoint Reference */}
      <StudioCard title="Webhook Endpoint Reference" telemetry="NOTION & REVALIDATION">
        <div className="space-y-3 text-xs text-zinc-400 leading-relaxed">
          <div className="flex items-start gap-2.5">
            <Cloud className="w-4 h-4 text-[#5B8DEF] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-zinc-200 font-medium">Revalidation Endpoint</p>
              <code className="mt-1.5 inline-block rounded border border-white/[0.08] bg-[#11131a] px-3 py-1.5 font-mono text-[#8FB2F5]">
                {webhookOrigin}/api/notion/revalidate
              </code>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-[#9D7FEA] mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              Authenticates via <code className="text-zinc-200">x-notion-signature</code> signed with{' '}
              <code className="text-zinc-200">NOTION_WEBHOOK_SECRET</code> or Bearer{' '}
              <code className="text-zinc-200">REVALIDATION_SECRET</code>.
            </p>
          </div>
        </div>
      </StudioCard>
    </div>
  );
}
