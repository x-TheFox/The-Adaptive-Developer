'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  Database,
  Edit2,
  Loader2,
  Plus,
  Radio,
  Save,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  adminFetch,
  formatAdminDateTime,
  getSourceMeta,
  slugifyInput,
  toNullableString,
} from '../_components/admin-api';
import {
  ConfirmDialog,
  MarkdownField,
  StudioBadge,
  StudioBanner,
  StudioEmptyState,
  StudioLoading,
  StudioModal,
  StudioPageHeader,
  studioInputClass,
  studioLabelClass,
  studioMonoHintClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

type NowStatus = 'Not started' | 'In progress' | 'Done';

interface NowPageItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: NowStatus;
  category: string | null;
  content: string | null;
  sortOrder: number | null;
  source: string;
  notionId: string | null;
  updatedAt: string;
}

interface NowFormState {
  slug: string;
  title: string;
  description: string;
  status: NowStatus;
  category: string;
  content: string;
  sortOrder: string;
}

const NOW_STATUSES: NowStatus[] = ['In progress', 'Not started', 'Done'];
const NOW_CATEGORY_PRESETS = ['working-on', 'learning', 'goals', 'vibe'];

const EMPTY_FORM: NowFormState = {
  slug: '',
  title: '',
  description: '',
  status: 'In progress',
  category: 'working-on',
  content: '',
  sortOrder: '0',
};

function nowStatusTone(status: NowStatus) {
  switch (status) {
    case 'In progress':
      return 'success' as const;
    case 'Done':
      return 'info' as const;
    default:
      return 'neutral' as const;
  }
}

export default function NowAdminPage() {
  const [items, setItems] = useState<NowPageItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NowPageItem | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NowPageItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | NowStatus>('all');

  const [form, setForm] = useState<NowFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<NowPageItem[]>('/api/cms/now').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setItems(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load Now page entries.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSlugTouched(false);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(items.length),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: NowPageItem) => {
    setEditingItem(item);
    setSlugTouched(true);
    setForm({
      slug: item.slug,
      title: item.title,
      description: item.description ?? '',
      status: item.status || 'In progress',
      category: item.category ?? 'working-on',
      content: item.content ?? '',
      sortOrder: String(item.sortOrder ?? 0),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: !editingItem && !slugTouched ? slugifyInput(value, '') : prev.slug,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedSlug = form.slug.trim();
    if (!form.title.trim() || !normalizedSlug) {
      setFormError('Title and slug are required.');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(normalizedSlug)) {
      setFormError('Slug may only contain letters, numbers, hyphens, and underscores.');
      return;
    }

    const sortOrderParsed = Number.parseInt(form.sortOrder.trim() || '0', 10);
    const payload = {
      ...(editingItem ? { id: editingItem.id } : {}),
      slug: normalizedSlug,
      title: form.title.trim(),
      description: toNullableString(form.description),
      status: form.status,
      category: toNullableString(form.category),
      content: toNullableString(form.content),
      sortOrder: Number.isNaN(sortOrderParsed) ? 0 : sortOrderParsed,
    };

    setIsSaving(true);
    const res = await adminFetch<NowPageItem>('/api/cms/now', {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      if (editingItem) {
        setItems((prev) =>
          prev
            .map((entry) => (entry.id === saved.id ? saved : entry))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        );
        setBanner({ type: 'success', text: `Updated Now entry "${saved.title}".` });
      } else {
        setItems((prev) =>
          [...prev, saved].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        );
        setBanner({ type: 'success', text: `Created Now entry "${saved.title}".` });
      }
      setModalOpen(false);
    } else if (res.status !== 401) {
      setFormError(res.error || 'Failed to save Now entry.');
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await adminFetch(`/api/cms/now?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted Now entry "${deleteTarget.title}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete Now entry.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="LIVE FOCUS // /api/cms/now"
        title="Now Page Studio"
        description="Manage current focus items, learning tracks, and goals. Entries marked In progress render on /now."
        actions={
          <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Now Entry
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0c0d11] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', ...NOW_STATUSES] as const).map((status) => {
            const count =
              status === 'all'
                ? items.length
                : items.filter((item) => item.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                  active
                    ? 'bg-[#5B8DEF]/20 text-[#8FB2F5] border border-[#5B8DEF]/35'
                    : 'bg-[#11131a] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
                )}
              >
                {status === 'all' ? 'All' : status} ({count})
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-mono text-zinc-500">
          {items.filter((i) => i.status === 'In progress').length} live on /now
        </span>
      </div>

      {isLoading ? (
        <StudioLoading label="Loading Now page entries…" />
      ) : filteredItems.length === 0 ? (
        <StudioEmptyState
          icon={<Radio className="w-5 h-5" aria-hidden="true" />}
          title="No Now page entries found"
          description="Create an entry with status In progress to highlight what you are currently building or exploring."
          action={
            <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Now Entry
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isNotionLinked = item.source === 'notion' || Boolean(item.notionId);
            const sourceMeta = getSourceMeta(isNotionLinked ? 'notion' : item.source);

            return (
              <article
                key={item.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 transition-colors hover:border-white/[0.16]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                        #{item.sortOrder ?? 0}
                      </span>
                      <h2 className="text-base font-semibold text-zinc-100">{item.title}</h2>
                      <span className="text-xs font-mono text-zinc-500">/{item.slug}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <StudioBadge tone={nowStatusTone(item.status)}>
                        {item.status === 'In progress' ? 'Live · In progress' : item.status}
                      </StudioBadge>
                      {item.category && <StudioBadge tone="neutral">{item.category}</StudioBadge>}
                      <StudioBadge tone={sourceMeta.tone}>
                        {isNotionLinked ? (
                          <Cloud className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Database className="w-3 h-3" aria-hidden="true" />
                        )}
                        {sourceMeta.label}
                      </StudioBadge>
                      <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                        updated {formatAdminDateTime(item.updatedAt)}
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-sm text-zinc-400 leading-relaxed max-w-3xl">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.title}`}
                      className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-lg border border-white/[0.08] bg-[#11131a] p-2 text-zinc-400 hover:border-[#E26D69]/35 hover:bg-[#E26D69]/10 hover:text-[#EE9B98] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26D69]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <StudioModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? `Edit Now Entry · ${editingItem.title}` : 'Add Now Entry'}
        subtitle={editingItem ? `slug: ${editingItem.slug}` : 'POST /api/cms/now'}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-[#E26D69]/30 bg-[#E26D69]/10 px-3.5 py-2.5 text-xs text-[#EE9B98]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="now-title" className={studioLabelClass}>
                Title *
              </label>
              <input
                id="now-title"
                type="text"
                autoComplete="off"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="WebGL Shader Systems…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="now-slug" className={studioLabelClass}>
                Slug *
              </label>
              <input
                id="now-slug"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                placeholder="webgl-shader-systems…"
                className={cn(studioInputClass, 'font-mono')}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="now-status" className={studioLabelClass}>
                Status
              </label>
              <select
                id="now-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as NowStatus })}
                className={studioInputClass}
              >
                {NOW_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <p className={cn(studioMonoHintClass, 'mt-1')}>
                Only &ldquo;In progress&rdquo; publishes to /now.
              </p>
            </div>

            <div>
              <label htmlFor="now-category" className={studioLabelClass}>
                Category
              </label>
              <input
                id="now-category"
                type="text"
                list="now-category-presets"
                autoComplete="off"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="working-on…"
                className={studioInputClass}
              />
              <datalist id="now-category-presets">
                {NOW_CATEGORY_PRESETS.map((preset) => (
                  <option key={preset} value={preset} />
                ))}
              </datalist>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {NOW_CATEGORY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setForm({ ...form, category: preset })}
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-mono border transition-colors cursor-pointer',
                      form.category === preset
                        ? 'border-[#5B8DEF]/40 bg-[#5B8DEF]/15 text-[#8FB2F5]'
                        : 'border-white/[0.08] bg-[#11131a] text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="now-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="now-sort"
                type="number"
                step={1}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div>
            <label htmlFor="now-desc" className={studioLabelClass}>
              Summary / Subtitle
            </label>
            <textarea
              id="now-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short context displayed on the Now section card…"
              className={studioInputClass}
            />
          </div>

          <MarkdownField
            id="now-content"
            label="Detailed Notes (Markdown)"
            value={form.content}
            onChange={(next) => setForm({ ...form, content: next })}
            placeholder="## Current Focus&#10;&#10;What I am shipping, reading, and testing this month…"
            rows={10}
          />

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className={studioSecondaryBtnClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={isSaving} className={studioPrimaryBtnClass}>
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" aria-hidden="true" />
                  {editingItem ? 'Update Entry' : 'Create Entry'}
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Now Entry"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? ${
                deleteTarget.notionId
                  ? 'This entry is linked to Notion and will also be archived in Notion.'
                  : 'This removes the item from Postgres and revalidates /now.'
              }`
            : ''
        }
        isProcessing={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
