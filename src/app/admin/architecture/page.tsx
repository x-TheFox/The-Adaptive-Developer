'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Cloud,
  Cpu,
  Database,
  Edit2,
  ExternalLink,
  Loader2,
  Network,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  adminFetch,
  getSourceMeta,
  isSafeImageSrc,
  slugifyInput,
  toNullableString,
} from '../_components/admin-api';
import {
  ChipInput,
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
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

interface ArchitectureDocRecord {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  type: string;
  featured: boolean;
  coverImage: string | null;
  diagramUrl: string | null;
  techStack: string[] | null;
  relatedProjectId: string | null;
  content: string | null;
  sortOrder: number | null;
  source: 'notion' | 'local';
  notionId: string | null;
}

interface ArchFormState {
  title: string;
  slug: string;
  description: string;
  type: string;
  featured: boolean;
  coverImage: string;
  diagramUrl: string;
  relatedProjectId: string;
  techStack: string[];
  content: string;
  sortOrder: string;
}

const ARCH_TYPES = [
  'system-design',
  'infrastructure',
  'api-design',
  'data-model',
  'methodology',
] as const;

const EMPTY_FORM: ArchFormState = {
  title: '',
  slug: '',
  description: '',
  type: 'system-design',
  featured: false,
  coverImage: '',
  diagramUrl: '',
  relatedProjectId: '',
  techStack: [],
  content: '',
  sortOrder: '0',
};

export default function ArchitectureAdminPage() {
  const [docs, setDocs] = useState<ArchitectureDocRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ArchitectureDocRecord | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ArchitectureDocRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [form, setForm] = useState<ArchFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<ArchitectureDocRecord[]>('/api/cms/architecture').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setDocs(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load architecture docs.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setSlugTouched(false);
    setForm({ ...EMPTY_FORM, sortOrder: String(docs.length) });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ArchitectureDocRecord) => {
    setEditingItem(item);
    setSlugTouched(true);
    setForm({
      title: item.title,
      slug: item.slug,
      description: item.description ?? '',
      type: item.type || 'system-design',
      featured: Boolean(item.featured),
      coverImage: item.coverImage ?? '',
      diagramUrl: item.diagramUrl ?? '',
      relatedProjectId: item.relatedProjectId ?? '',
      techStack: Array.isArray(item.techStack) ? item.techStack : [],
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

    const sortOrderVal = Number.parseInt(form.sortOrder.trim() || '0', 10);
    const payload = {
      ...(editingItem ? { id: editingItem.id } : {}),
      title: form.title.trim(),
      slug: normalizedSlug,
      description: toNullableString(form.description),
      type: form.type,
      featured: form.featured,
      coverImage: toNullableString(form.coverImage),
      diagramUrl: toNullableString(form.diagramUrl),
      relatedProjectId: toNullableString(form.relatedProjectId),
      techStack: form.techStack,
      content: toNullableString(form.content),
      sortOrder: Number.isNaN(sortOrderVal) ? 0 : sortOrderVal,
    };

    setIsSaving(true);
    const res = await adminFetch<ArchitectureDocRecord>('/api/cms/architecture', {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      if (editingItem) {
        setDocs((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
        setBanner({ type: 'success', text: `Updated architecture doc "${saved.title}".` });
      } else {
        setDocs((prev) => [...prev, saved]);
        setBanner({ type: 'success', text: `Created architecture doc "${saved.title}".` });
      }
      setModalOpen(false);
    } else if (res.status !== 401) {
      setFormError(res.error || 'Failed to save architecture doc.');
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    const res = await adminFetch(
      `/api/cms/architecture?id=${encodeURIComponent(deleteTarget.id)}`,
      { method: 'DELETE' }
    );

    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted architecture doc "${deleteTarget.title}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete architecture doc.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="SYSTEMS // /api/cms/architecture"
        title="Architecture Blueprints"
        description="Document distributed system topologies, APIs, data models, Mermaid diagrams, and Notion-synced RFCs."
        actions={
          <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Architecture Doc
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading ? (
        <StudioLoading label="Loading architecture blueprints…" />
      ) : docs.length === 0 ? (
        <StudioEmptyState
          icon={<Network className="w-5 h-5" aria-hidden="true" />}
          title="No architecture docs yet"
          description="Create architecture specifications with Mermaid diagrams and stack metadata."
          action={
            <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Architecture Doc
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => {
            const isNotionLinked = doc.source === 'notion' || Boolean(doc.notionId);
            const sourceMeta = getSourceMeta(isNotionLinked ? 'notion' : doc.source);

            return (
              <article
                key={doc.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 transition-colors hover:border-white/[0.15]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {isSafeImageSrc(doc.coverImage) ? (
                      <Image
                        src={doc.coverImage}
                        alt={doc.title}
                        width={84}
                        height={64}
                        unoptimized
                        className="h-16 w-21 rounded-lg border border-white/[0.08] object-cover bg-[#11131a] shrink-0"
                      />
                    ) : (
                      <div className="flex h-16 w-21 items-center justify-center rounded-lg border border-white/[0.08] bg-[#11131a] text-zinc-500 shrink-0">
                        <Cpu className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                          #{doc.sortOrder ?? 0}
                        </span>
                        <h2 className="text-base font-semibold text-zinc-100 truncate">
                          {doc.title}
                        </h2>
                        <span className="text-xs font-mono text-zinc-500">/{doc.slug}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <StudioBadge tone="info">{doc.type}</StudioBadge>
                        {doc.featured && (
                          <StudioBadge tone="warning">
                            <Star className="w-3 h-3" aria-hidden="true" />
                            featured
                          </StudioBadge>
                        )}
                        <StudioBadge tone={sourceMeta.tone}>
                          {isNotionLinked ? (
                            <Cloud className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Database className="w-3 h-3" aria-hidden="true" />
                          )}
                          {sourceMeta.label}
                        </StudioBadge>
                      </div>

                      {doc.description && (
                        <p className="text-sm text-zinc-400 line-clamp-2 max-w-3xl">
                          {doc.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {(doc.techStack || []).map((tech) => (
                          <span
                            key={tech}
                            className="rounded border border-white/[0.08] bg-[#11131a] px-2 py-0.5 text-[11px] font-mono text-zinc-300"
                          >
                            {tech}
                          </span>
                        ))}
                        {doc.diagramUrl && (
                          <a
                            href={doc.diagramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[#5B8DEF]/30 bg-[#5B8DEF]/10 px-2 py-0.5 text-[11px] font-mono text-[#8FB2F5] hover:text-white transition-colors"
                          >
                            Diagram
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(doc)}
                      aria-label={`Edit ${doc.title}`}
                      className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(doc)}
                      aria-label={`Delete ${doc.title}`}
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

      <StudioModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingItem ? `Edit Architecture Doc · ${editingItem.title}` : 'New Architecture Doc'
        }
        subtitle={editingItem ? `slug: ${editingItem.slug}` : 'POST /api/cms/architecture'}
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
              <label htmlFor="arch-title" className={studioLabelClass}>
                Title *
              </label>
              <input
                id="arch-title"
                type="text"
                autoComplete="off"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Adaptive Event Pipeline…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="arch-slug" className={studioLabelClass}>
                Slug *
              </label>
              <input
                id="arch-slug"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                placeholder="adaptive-event-pipeline…"
                className={cn(studioInputClass, 'font-mono')}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="arch-description" className={studioLabelClass}>
              Description
            </label>
            <textarea
              id="arch-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Concise overview of components, data flow, and SLAs…"
              className={studioInputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="arch-type" className={studioLabelClass}>
                Blueprint Type
              </label>
              <select
                id="arch-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className={studioInputClass}
              >
                {ARCH_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="arch-related" className={studioLabelClass}>
                Related Project Slug/ID
              </label>
              <input
                id="arch-related"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.relatedProjectId}
                onChange={(e) => setForm({ ...form, relatedProjectId: e.target.value })}
                placeholder="optional project slug…"
                className={cn(studioInputClass, 'font-mono')}
              />
            </div>
            <div>
              <label htmlFor="arch-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="arch-sort"
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="arch-cover" className={studioLabelClass}>
                Cover Image URL
              </label>
              <input
                id="arch-cover"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                placeholder="https://…"
                className={studioInputClass}
              />
            </div>
            <div>
              <label htmlFor="arch-diagram" className={studioLabelClass}>
                Diagram URL
              </label>
              <input
                id="arch-diagram"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.diagramUrl}
                onChange={(e) => setForm({ ...form, diagramUrl: e.target.value })}
                placeholder="https://…"
                className={studioInputClass}
              />
            </div>
          </div>

          <ChipInput
            id="arch-stack"
            label="Tech Stack"
            values={form.techStack}
            onChange={(next) => setForm({ ...form, techStack: next })}
            placeholder="PostgreSQL, Drizzle, Redis, Vercel…"
          />

          <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
            />
            Featured architecture doc
          </label>

          <MarkdownField
            id="arch-content"
            label="Specification (Markdown & Mermaid)"
            value={form.content}
            onChange={(next) => setForm({ ...form, content: next })}
            placeholder="# System Topology&#10;&#10;```mermaid&#10;flowchart LR&#10;  Client --> EdgeAPI --> Postgres&#10;```"
            rows={10}
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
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
                  {editingItem ? 'Update Doc' : 'Create Doc'}
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Architecture Doc"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? ${
                deleteTarget.notionId
                  ? 'This will also archive the linked page in Notion.'
                  : 'This deletes the document from Postgres.'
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
