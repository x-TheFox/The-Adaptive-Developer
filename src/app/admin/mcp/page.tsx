'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Plug,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { adminFetch, formatAdminDateTime } from '../_components/admin-api';
import {
  StudioBadge,
  StudioBanner,
  StudioCard,
  StudioLoading,
  StudioPageHeader,
  studioDangerBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

interface McpConnectorItem {
  id: string;
  clientId: string;
  clientName: string;
  scope: string;
  resource: string | null;
  expiresAt: string;
  refreshExpiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  active: boolean;
}

const subscribeEmpty = () => () => {};
const getWindowOrigin = () => window.location.origin;
const getServerOrigin = () => 'https://samadrian.pro';

export default function McpConnectorAdminPage() {
  const [connectors, setConnectors] = useState<McpConnectorItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const origin = useSyncExternalStore(
    subscribeEmpty,
    getWindowOrigin,
    getServerOrigin
  );

  const primaryConnectorUrl = `${origin}/mcp`;
  const legacyConnectorUrl = `${origin}/api/mcp`;

  const loadConnectors = useCallback(async () => {
    setIsLoading(true);
    const res = await adminFetch<{ connectors?: McpConnectorItem[] }>(
      '/api/cms/mcp-connectors'
    );
    if (res.ok && res.raw && Array.isArray(res.raw.connectors)) {
      setConnectors(res.raw.connectors as McpConnectorItem[]);
    } else if (res.status !== 401) {
      setBanner({
        type: 'error',
        text: res.error || 'Failed to load MCP connector sessions.',
      });
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    adminFetch<{ connectors?: McpConnectorItem[] }>('/api/cms/mcp-connectors').then(
      (res) => {
        if (!active) return;
        if (res.ok && res.raw && Array.isArray(res.raw.connectors)) {
          setConnectors(res.raw.connectors as McpConnectorItem[]);
        } else if (res.status !== 401) {
          setBanner({
            type: 'error',
            text: res.error || 'Failed to load MCP connector sessions.',
          });
        }
        setIsLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      setTimeout(() => {
        setCopiedUrl((prev) => (prev === text ? null : prev));
      }, 1800);
    } catch {
      setBanner({ type: 'error', text: 'Clipboard copy unavailable in this browser.' });
    }
  }

  async function handleRevoke(item: McpConnectorItem) {
    setRevokingId(item.id);
    setBanner(null);

    const res = await adminFetch('/api/cms/mcp-connectors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });

    if (res.ok) {
      setBanner({
        type: 'success',
        text: `Revoked MCP OAuth session for ${item.clientName}.`,
      });
      await loadConnectors();
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to revoke connector.' });
    }

    setRevokingId(null);
  }

  const activeCount = connectors.filter((c) => c.active).length;

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="MCP // CONNECTORS"
        title="MCP Connector Gateway"
        description="Link Claude, ChatGPT, Cursor, VS Code, or custom MCP clients using OAuth 2.1 (Admin login) or MCP_API_KEY."
        actions={
          <button
            type="button"
            onClick={() => void loadConnectors()}
            disabled={isLoading}
            className={studioSecondaryBtnClass}
          >
            <RefreshCw
              className={cn('w-4 h-4', isLoading && 'animate-spin')}
              aria-hidden="true"
            />
            Refresh
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      <div className="grid gap-4 md:grid-cols-3">
        <StudioCard className="md:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-[#8FB2F5]">
              <Plug className="w-4 h-4" aria-hidden="true" />
              <span>UNIVERSAL CONNECTOR URL</span>
            </div>
            <StudioBadge tone="success">OAuth 2.1 + Bearer Active</StudioBadge>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <code className="flex-1 rounded-lg border border-white/[0.1] bg-[#07070a] px-3.5 py-2.5 text-sm font-mono text-zinc-100 select-all">
              {primaryConnectorUrl}
            </code>
            <button
              type="button"
              onClick={() => void handleCopy(primaryConnectorUrl)}
              className={studioSecondaryBtnClass}
            >
              {copiedUrl === primaryConnectorUrl ? (
                <>
                  <Check className="w-4 h-4 text-[#3ECF8E]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  Copy URL
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-zinc-400">
            Paste <code className="text-zinc-200">{primaryConnectorUrl}</code> into Claude
            Custom Connectors, ChatGPT Connectors, Cursor, or MCP Inspector. You will be
            prompted to sign in with your Admin Studio credentials. Legacy alias:{' '}
            <code className="text-zinc-300">{legacyConnectorUrl}</code>.
          </p>
        </StudioCard>

        <StudioCard className="p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-[#74DFB0]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>AUTH CAPABILITIES</span>
            </div>
            <p className="text-2xl font-semibold text-zinc-100 tabular-nums">
              {activeCount} active
            </p>
            <p className="text-xs text-zinc-400">
              OAuth 2.1 PKCE (S256), RFC 7591 DCR, CIMD URL clients, RFC 9728 / 8414
              discovery, and Bearer API key fallback.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>44 Tools · 11 Resources</span>
          </div>
        </StudioCard>
      </div>

      <StudioCard className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Connected OAuth Apps</h2>
            <p className="text-xs text-zinc-400">
              Tokens granted after Admin Studio sign-in &amp; approval. Revoke anytime to
              disconnect an app immediately.
            </p>
          </div>
          <StudioBadge tone="neutral">{connectors.length} records</StudioBadge>
        </div>

        {isLoading ? (
          <StudioLoading label="Loading connected MCP apps…" />
        ) : connectors.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/[0.1] bg-[#07070a]/70 p-8 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-300">No OAuth connectors linked yet</p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Add <code className="text-zinc-300">{primaryConnectorUrl}</code> in any MCP
              client and complete login at <code>/oauth/authorize</code> to see the session
              tracked here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] font-mono text-[11px] text-zinc-500">
                  <th className="py-2.5 pr-4">Application</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Scope</th>
                  <th className="py-2.5 pr-4">Connected</th>
                  <th className="py-2.5 pr-4">Last Used</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {connectors.map((item) => (
                  <tr key={item.id} className="text-zinc-300">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-zinc-100">{item.clientName}</div>
                      <div className="font-mono text-[11px] text-zinc-500 truncate max-w-[260px]">
                        {item.clientId}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      {item.revokedAt ? (
                        <StudioBadge tone="error">Revoked</StudioBadge>
                      ) : item.active ? (
                        <StudioBadge tone="success">Active</StudioBadge>
                      ) : (
                        <StudioBadge tone="warning">Expired</StudioBadge>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-zinc-400">
                      {item.scope}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-zinc-400">
                      {formatAdminDateTime(item.createdAt)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-zinc-400">
                      {item.lastUsedAt ? formatAdminDateTime(item.lastUsedAt) : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={!item.active || revokingId === item.id}
                        onClick={() => void handleRevoke(item)}
                        className={cn(studioDangerBtnClass, 'px-2.5 py-1.5 text-xs')}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {revokingId === item.id ? 'Revoking…' : 'Revoke'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </StudioCard>
    </div>
  );
}
