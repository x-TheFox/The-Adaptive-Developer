'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  BookOpen,
  Cloud,
  Database,
  Edit2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { UploadButton } from '@/lib/uploadthing';
import {
  adminFetch,
  formatAdminDate,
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

interface CaseStudyRecord {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  client: string | null;
  industry: string;
  type: string;
  featured: boolean;
  coverImage: string | null;
  pdfUrl: string | null;
  relatedProjectId: string | null;
  tags: string[] | null;
  date: string | null;
  content: string | null;
  sortOrder: number | null;
  source: 'notion' | 'local';
  notionId: string | null;
}

interface CaseStudyFormState {
  title: string;
  slug: string;
  description: string;
  client: string;
  industry: string;
  type: string;
  featured: boolean;
  coverImage: string;
  pdfUrl: string;
  relatedProjectId: string;
  tags: string[];
  date: string;
  content: string;
  sortOrder: string;
}

const INDUSTRIES = ['tech', 'finance', 'healthcare', 'retail', 'gaming', 'other'] as const;
const TYPES = [
  'product-design',
  'system-design',
  'ux-research',
  'branding',
  'full-project',
] as const;

const EMPTY_FORM: CaseStudyFormState = {
  title: '',
  slug: '',
  description: '',
  client: '',
  industry: 'tech',
  type: 'full-project',
  featured: false,
  coverImage: '',
  pdfUrl: '',
  relatedProjectId: '',
  tags: [],
  date: '',
  content: '',
  sortOrder: '0',
};

export default function CaseStudiesAdminPage() {
  const [caseStudies, setCaseStudies] = useState<CaseStudyRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CaseStudyRecord | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CaseStudyRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [form, setForm] = useState<CaseStudyFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<CaseStudyRecord[]>('/api/cms/case-studies').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setCaseStudies(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load case studies.' });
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
    setForm({ ...EMPTY_FORM, sortOrder: String(caseStudies.length) });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: CaseStudyRecord) => {
    setEditingItem(item);
    setSlugTouched(true);
    setForm({
      title: item.title,
      slug: item.slug,
      description: item.description ?? '',
      client: item.client ?? '',
      industry: item.industry || 'tech',
      type: item.type || 'full-project',
      featured: Boolean(item.featured),
      coverImage: item.coverImage ?? '',
      pdfUrl: item.pdfUrl ?? '',
      relatedProjectId: item.relatedProjectId ?? '',
      tags: Array.isArray(item.tags) ? item.tags : [],
      date: item.date ?? '',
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
      client: toNullableString(form.client),
      industry: form.industry,
      type: form.type,
      featured: form.featured,
      coverImage: toNullableString(form.coverImage),
      pdfUrl: toNullableString(form.pdfUrl),
      relatedProjectId: toNullableString(form.relatedProjectId),
      tags: form.tags,
      date: toNullableString(form.date),
      content: toNullableString(form.content),
      sortOrder: Number.isNaN(sortOrderVal) ? 0 : sortOrderVal,
    };

    setIsSaving(true);
    const res = await adminFetch<CaseStudyRecord>('/api/cms/case-studies', {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      if (editingItem) {
        setCaseStudies((prev) => prev.map((cs) => (cs.id === saved.id ? saved : cs)));
        setBanner({ type: 'success', text: `Updated case study "${saved.title}".` });
      } else {
        setCaseStudies((prev) => [...prev, saved]);
        setBanner({ type: 'success', text: `Created case study "${saved.title}".` });
      }
      setModalOpen(false);
    } else if (res.status !== 401) {
      setFormError(res.error || 'Failed to save case study.');
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    const res = await adminFetch(
      `/api/cms/case-studies?id=${encodeURIComponent(deleteTarget.id)}`,
      { method: 'DELETE' }
    );

    if (res.ok) {
      setCaseStudies((prev) => prev.filter((cs) => cs.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted case study "${deleteTarget.title}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete case study.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="EDITORIAL // /api/cms/case-studies"
        title="Case Studies"
        description="Author long-form design & engineering case studies with attached PDF decks, Notion sync, and Markdown previews."
        actions={
          <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Case Study
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading ? (
        <StudioLoading label="Loading case studies…" />
      ) : caseStudies.length === 0 ? (
        <StudioEmptyState
          icon={<BookOpen className="w-5 h-5" aria-hidden="true" />}
          title="No case studies published"
          description="Create deep-dive case studies documenting product discovery, architecture, and measurable impact."
          action={
            <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Case Study
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {caseStudies.map((cs) => {
            const isNotionLinked = cs.source === 'notion' || Boolean(cs.notionId);
            const sourceMeta = getSourceMeta(isNotionLinked ? 'notion' : cs.source);

            return (
              <article
                key={cs.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 transition-colors hover:border-white/[0.15]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {isSafeImageSrc(cs.coverImage) ? (
                      <Image
                        src={cs.coverImage}
                        alt={cs.title}
                        width={84}
                        height={64}
                        unoptimized
                        className="h-16 w-21 rounded-lg border border-white/[0.08] object-cover bg-[#11131a] shrink-0"
                      />
                    ) : (
                      <div className="flex h-16 w-21 items-center justify-center rounded-lg border border-white/[0.08] bg-[#11131a] text-zinc-500 shrink-0">
                        <BookOpen className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                          #{cs.sortOrder ?? 0}
                        </span>
                        <h2 className="text-base font-semibold text-zinc-100 truncate">
                          {cs.title}
                        </h2>
                        <span className="text-xs font-mono text-zinc-500">/{cs.slug}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <StudioBadge tone="neutral">{cs.industry}</StudioBadge>
                        <StudioBadge tone="info">{cs.type}</StudioBadge>
                        {cs.client && <StudioBadge tone="neutral">{cs.client}</StudioBadge>}
                        {cs.featured && (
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
                        {cs.date && (
                          <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                            {formatAdminDate(cs.date)}
                          </span>
                        )}
                      </div>

                      {cs.description && (
                        <p className="text-sm text-zinc-400 line-clamp-2 max-w-3xl">
                          {cs.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {(cs.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-white/[0.08] bg-[#11131a] px-2 py-0.5 text-[11px] font-mono text-zinc-300"
                          >
                            {tag}
                          </span>
                        ))}
                        {cs.pdfUrl && (
                          <a
                            href={cs.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[#5B8DEF]/30 bg-[#5B8DEF]/10 px-2 py-0.5 text-[11px] font-mono text-[#8FB2F5] hover:text-white transition-colors"
                          >
                            <FileText className="w-3 h-3" aria-hidden="true" />
                            PDF Deck
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(cs)}
                      aria-label={`Edit ${cs.title}`}
                      className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cs)}
                      aria-label={`Delete ${cs.title}`}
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
        title={editingItem ? `Edit Case Study · ${editingItem.title}` : 'New Case Study'}
        subtitle={editingItem ? `slug: ${editingItem.slug}` : 'POST /api/cms/case-studies'}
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
              <label htmlFor="cs-title" className={studioLabelClass}>
                Title *
              </label>
              <input
                id="cs-title"
                type="text"
                autoComplete="off"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Checkout Latency Overhaul…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="cs-slug" className={studioLabelClass}>
                Slug *
              </label>
              <input
                id="cs-slug"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                placeholder="checkout-latency-overhaul…"
                className={cn(studioInputClass, 'font-mono')}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="cs-description" className={studioLabelClass}>
              Summary
            </label>
            <textarea
              id="cs-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Executive abstract for the case study card…"
              className={studioInputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cs-client" className={studioLabelClass}>
                Client
              </label>
              <input
                id="cs-client"
                type="text"
                autoComplete="off"
                value={form.client}
                onChange={(e) => setForm({ ...form, client: e.target.value })}
                placeholder="Acme Corp…"
                className={studioInputClass}
              />
            </div>
            <div>
              <label htmlFor="cs-date" className={studioLabelClass}>
                Date
              </label>
              <input
                id="cs-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={studioInputClass}
              />
            </div>
            <div>
              <label htmlFor="cs-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="cs-sort"
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cs-industry" className={studioLabelClass}>
                Industry
              </label>
              <select
                id="cs-industry"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className={studioInputClass}
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cs-type" className={studioLabelClass}>
                Engagement Type
              </label>
              <select
                id="cs-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className={studioInputClass}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cs-related" className={studioLabelClass}>
                Related Project Slug/ID
              </label>
              <input
                id="cs-related"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.relatedProjectId}
                onChange={(e) => setForm({ ...form, relatedProjectId: e.target.value })}
                placeholder="optional project slug…"
                className={cn(studioInputClass, 'font-mono')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cs-cover" className={studioLabelClass}>
                Cover Image URL
              </label>
              <input
                id="cs-cover"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                placeholder="https://…"
                className={studioInputClass}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="cs-pdf" className={studioLabelClass}>
                Case Study PDF URL (16MB max)
              </label>
              <input
                id="cs-pdf"
                type="text"
                spellCheck={false}
                autoComplete="off"
                value={form.pdfUrl}
                onChange={(e) => setForm({ ...form, pdfUrl: e.target.value })}
                placeholder="https://…"
                className={studioInputClass}
              />
              <UploadButton
                endpoint="caseStudyPdf"
                onClientUploadComplete={(res) => {
                  const url = res?.[0]?.url || res?.[0]?.serverData?.url;
                  if (url) setForm((prev) => ({ ...prev, pdfUrl: url }));
                }}
                onUploadError={(error) => {
                  setFormError(`PDF upload failed: ${error.message}`);
                }}
              />
            </div>
          </div>

          <ChipInput
            id="cs-tags"
            label="Tags"
            values={form.tags}
            onChange={(next) => setForm({ ...form, tags: next })}
            placeholder="Next.js, UX Research, Performance…"
          />

          <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
            />
            Featured case study
          </label>

          <MarkdownField
            id="cs-content"
            label="Case Study Content (Markdown)"
            value={form.content}
            onChange={(next) => setForm({ ...form, content: next })}
            placeholder="# Context & Problem&#10;&#10;Detail constraints, solution design, and measurable impact…"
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
                  {editingItem ? 'Update Case Study' : 'Create Case Study'}
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Case Study"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? ${
                deleteTarget.notionId
                  ? 'This will also archive the linked page in Notion.'
                  : 'This deletes the case study from Postgres.'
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
