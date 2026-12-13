'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Cloud,
  Database,
  Edit2,
  ExternalLink,
  FolderKanban,
  Loader2,
  Plus,
  Save,
  Search,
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
  studioMonoHintClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

type ProjectStatus =
  | 'Not started'
  | 'In progress'
  | 'Done'
  | 'published'
  | 'draft'
  | 'in-progress';

type ProjectPriority = 'low' | 'medium' | 'high';

interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  category: string;
  priority: ProjectPriority;
  featured: boolean;
  techStack: string[];
  team: string[];
  repositoryUrl: string | null;
  coverImage: string | null;
  startDate: string | null;
  endDate: string | null;
  progress: number | null;
  content: string | null;
  sortOrder: number | null;
  source: string;
  notionId: string | null;
}

interface ProjectFormState {
  slug: string;
  title: string;
  description: string;
  status: ProjectStatus;
  category: string;
  priority: ProjectPriority;
  featured: boolean;
  techStack: string[];
  team: string[];
  repositoryUrl: string;
  coverImage: string;
  startDate: string;
  endDate: string;
  progress: number;
  content: string;
  sortOrder: string;
}

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'Not started', label: 'Not started' },
  { value: 'In progress', label: 'In progress' },
  { value: 'Done', label: 'Done' },
  { value: 'published', label: 'published (legacy)' },
  { value: 'in-progress', label: 'in-progress (legacy)' },
  { value: 'draft', label: 'draft (legacy)' },
];

const CATEGORY_OPTIONS = ['web', 'ai', 'game', 'design', 'other'];
const PRIORITY_OPTIONS: ProjectPriority[] = ['low', 'medium', 'high'];

const EMPTY_FORM: ProjectFormState = {
  slug: '',
  title: '',
  description: '',
  status: 'In progress',
  category: 'web',
  priority: 'medium',
  featured: false,
  techStack: [],
  team: [],
  repositoryUrl: '',
  coverImage: '',
  startDate: '',
  endDate: '',
  progress: 0,
  content: '',
  sortOrder: '0',
};

function statusTone(status: string) {
  switch (status.toLowerCase()) {
    case 'done':
    case 'published':
      return 'success' as const;
    case 'in progress':
    case 'in-progress':
      return 'info' as const;
    default:
      return 'neutral' as const;
  }
}

export default function ProjectsAdminPage() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProjectItem | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [form, setForm] = useState<ProjectFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<ProjectItem[]>('/api/cms/projects').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setProjects(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load projects.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((proj) => {
      if (statusFilter !== 'all' && proj.status !== statusFilter) return false;
      if (!q) return true;
      return (
        proj.title.toLowerCase().includes(q) ||
        proj.slug.toLowerCase().includes(q) ||
        (proj.description ?? '').toLowerCase().includes(q) ||
        (proj.techStack ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSlugTouched(false);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(projects.length),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ProjectItem) => {
    setEditingItem(item);
    setSlugTouched(true);
    setForm({
      slug: item.slug,
      title: item.title,
      description: item.description ?? '',
      status: item.status || 'Not started',
      category: item.category || 'other',
      priority: item.priority || 'medium',
      featured: Boolean(item.featured),
      techStack: Array.isArray(item.techStack) ? item.techStack : [],
      team: Array.isArray(item.team) ? item.team : [],
      repositoryUrl: item.repositoryUrl ?? '',
      coverImage: item.coverImage ?? '',
      startDate: item.startDate ?? '',
      endDate: item.endDate ?? '',
      progress: typeof item.progress === 'number' ? item.progress : 0,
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
      category: form.category.trim() || 'other',
      priority: form.priority,
      featured: form.featured,
      techStack: form.techStack.map((t) => t.trim()).filter(Boolean),
      team: form.team.map((m) => m.trim()).filter(Boolean),
      repositoryUrl: toNullableString(form.repositoryUrl),
      coverImage: toNullableString(form.coverImage),
      startDate: toNullableString(form.startDate),
      endDate: toNullableString(form.endDate),
      progress: Math.max(0, Math.min(100, Math.round(form.progress))),
      content: toNullableString(form.content),
      sortOrder: Number.isNaN(sortOrderParsed) ? 0 : sortOrderParsed,
    };

    setIsSaving(true);
    const res = await adminFetch<ProjectItem>('/api/cms/projects', {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      if (editingItem) {
        setProjects((prev) =>
          prev
            .map((p) => (p.id === saved.id ? saved : p))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        );
        setBanner({ type: 'success', text: `Updated project "${saved.title}".` });
      } else {
        setProjects((prev) =>
          [...prev, saved].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        );
        setBanner({ type: 'success', text: `Created project "${saved.title}".` });
      }
      setModalOpen(false);
    } else if (res.status !== 401) {
      setFormError(res.error || 'Failed to save project.');
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await adminFetch(`/api/cms/projects?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted project "${deleteTarget.title}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete project.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="PORTFOLIO // /api/cms/projects"
        title="Projects Studio"
        description="Author and manage portfolio projects with progress telemetry, Notion sync badges, and Markdown writeups."
        actions={
          <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Project
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-white/[0.08] bg-[#0c0d11] px-4 py-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search projects"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by title, slug, or tech…"
            className={cn(studioInputClass, 'pl-9 py-2')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="projects-status-filter" className="text-xs font-mono text-zinc-500">
            Status:
          </label>
          <select
            id="projects-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={cn(studioInputClass, 'w-auto py-1.5 text-xs font-mono')}
          >
            <option value="all">All ({projects.length})</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <StudioLoading label="Loading project records…" />
      ) : filteredProjects.length === 0 ? (
        <StudioEmptyState
          icon={<FolderKanban className="w-5 h-5" aria-hidden="true" />}
          title={projects.length === 0 ? 'No projects in Postgres yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create a local project override or new portfolio showcase entry with Markdown documentation.'
              : 'Try clearing your search or status filter.'
          }
          action={
            projects.length === 0 ? (
              <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Create Project
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredProjects.map((project) => {
            const isNotionLinked = project.source === 'notion' || Boolean(project.notionId);
            const sourceMeta = getSourceMeta(isNotionLinked ? 'notion' : project.source);
            const progressVal = typeof project.progress === 'number' ? project.progress : 0;

            return (
              <article
                key={project.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 transition-colors hover:border-white/[0.16]"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {isSafeImageSrc(project.coverImage) ? (
                      <Image
                        src={project.coverImage}
                        alt={project.title}
                        width={88}
                        height={64}
                        unoptimized
                        className="h-16 w-22 rounded-lg border border-white/[0.08] object-cover bg-[#11131a] shrink-0"
                      />
                    ) : (
                      <div className="flex h-16 w-22 items-center justify-center rounded-lg border border-white/[0.08] bg-[#11131a] text-zinc-500 shrink-0">
                        <FolderKanban className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                          #{project.sortOrder ?? 0}
                        </span>
                        <h2 className="text-base font-semibold text-zinc-100 truncate">
                          {project.title}
                        </h2>
                        <span className="text-xs font-mono text-zinc-500">/{project.slug}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <StudioBadge tone={statusTone(project.status)}>
                          {project.status}
                        </StudioBadge>
                        <StudioBadge tone="neutral">{project.category}</StudioBadge>
                        <StudioBadge
                          tone={
                            project.priority === 'high'
                              ? 'error'
                              : project.priority === 'medium'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          priority: {project.priority}
                        </StudioBadge>
                        {project.featured && (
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
                          {isNotionLinked ? 'notion-synced' : 'local'}
                        </StudioBadge>
                      </div>

                      {project.description && (
                        <p className="text-sm text-zinc-400 line-clamp-2 max-w-3xl">
                          {project.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <div className="h-1.5 w-28 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#5B8DEF]"
                              style={{ width: `${progressVal}%` }}
                            />
                          </div>
                          <span className="text-xs telemetry-num text-zinc-400">
                            {progressVal}%
                          </span>
                        </div>

                        {project.repositoryUrl && (
                          <a
                            href={project.repositoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-mono text-[#8FB2F5] hover:text-white transition-colors"
                          >
                            Repository
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      {project.techStack && project.techStack.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {project.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded border border-white/[0.08] bg-[#11131a] px-2 py-0.5 text-[11px] font-mono text-zinc-300"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(project)}
                      aria-label={`Edit ${project.title}`}
                      className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      aria-label={`Delete ${project.title}`}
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
        title={editingItem ? `Edit Project · ${editingItem.title}` : 'Create Project'}
        subtitle={editingItem ? `slug: ${editingItem.slug}` : 'POST /api/cms/projects'}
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
              <label htmlFor="proj-title" className={studioLabelClass}>
                Title *
              </label>
              <input
                id="proj-title"
                type="text"
                autoComplete="off"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Adaptive Portfolio Engine…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="proj-slug" className={studioLabelClass}>
                Slug *
              </label>
              <input
                id="proj-slug"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                placeholder="adaptive-portfolio-engine…"
                className={cn(studioInputClass, 'font-mono')}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="proj-desc" className={studioLabelClass}>
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Concise summary shown on project cards…"
              className={studioInputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="proj-status" className={studioLabelClass}>
                Status
              </label>
              <select
                id="proj-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                className={studioInputClass}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-category" className={studioLabelClass}>
                Category
              </label>
              <select
                id="proj-category"
                value={
                  CATEGORY_OPTIONS.includes(form.category) ? form.category : 'other'
                }
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={studioInputClass}
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-priority" className={studioLabelClass}>
                Priority
              </label>
              <select
                id="proj-priority"
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as ProjectPriority })
                }
                className={studioInputClass}
              >
                {PRIORITY_OPTIONS.map((pri) => (
                  <option key={pri} value={pri}>
                    {pri}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="proj-sort"
                type="number"
                step={1}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="proj-start-date" className={studioLabelClass}>
                Start Date
              </label>
              <input
                id="proj-start-date"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="proj-end-date" className={studioLabelClass}>
                End Date
              </label>
              <input
                id="proj-end-date"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="proj-progress" className={studioLabelClass}>
                Progress: <span className="telemetry-num text-[#8FB2F5]">{form.progress}%</span>
              </label>
              <div className="rounded-lg border border-white/[0.1] bg-[#11131a] px-3.5 py-2.5">
                <input
                  id="proj-progress"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={form.progress}
                  onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-repo" className={studioLabelClass}>
                Repository URL
              </label>
              <input
                id="proj-repo"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.repositoryUrl}
                onChange={(e) => setForm({ ...form, repositoryUrl: e.target.value })}
                placeholder="https://github.com/user/repo…"
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="proj-cover" className={studioLabelClass}>
                Cover Image URL or Path
              </label>
              <input
                id="proj-cover"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                placeholder="https://… or /images/cover.png…"
                className={studioInputClass}
              />
            </div>
          </div>

          {isSafeImageSrc(form.coverImage) && (
            <div className="rounded-lg border border-white/[0.08] bg-[#11131a] p-3 flex items-center gap-4">
              <Image
                src={form.coverImage}
                alt="Cover preview"
                width={120}
                height={68}
                unoptimized
                className="h-16 w-28 rounded-md object-cover border border-white/[0.08]"
              />
              <p className={studioMonoHintClass}>Cover image preview</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ChipInput
              id="proj-tech-stack"
              label="Tech Stack"
              values={form.techStack}
              onChange={(next) => setForm({ ...form, techStack: next })}
              placeholder="Next.js, Three.js, Drizzle…"
            />
            <ChipInput
              id="proj-team"
              label="Team / Contributors"
              values={form.team}
              onChange={(next) => setForm({ ...form, team: next })}
              placeholder="Sam Adrian…"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
            />
            Mark as featured project
          </label>

          <MarkdownField
            id="proj-content"
            label="Project Writeup (Markdown)"
            value={form.content}
            onChange={(next) => setForm({ ...form, content: next })}
            placeholder="# Architecture & Implementation&#10;&#10;Document design trade-offs, benchmarks, and deployment notes…"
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
                  {editingItem ? 'Update Project' : 'Create Project'}
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? ${
                deleteTarget.notionId
                  ? 'This project is linked to Notion and will also be archived in Notion.'
                  : 'This removes the record from Postgres and revalidates project routes.'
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
