'use client';

import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BriefcaseBusiness,
  Building2,
  Calendar,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Save,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  adminFetch,
  getSourceMeta,
  toNullableString,
} from '../_components/admin-api';
import {
  ChipInput,
  ConfirmDialog,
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

interface ExperienceItem {
  id: string;
  slug: string;
  company: string;
  role: string;
  period: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  description: string;
  achievements: string[];
  techStack: string[];
  teamSize: number | null;
  featured: boolean;
  sortOrder: number;
  source: string;
  notionId: string | null;
}

interface ExperienceFormState {
  company: string;
  role: string;
  period: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
  achievements: string[];
  techStack: string[];
  teamSize: string;
  sortOrder: string;
  featured: boolean;
}

const EMPTY_FORM: ExperienceFormState = {
  company: '',
  role: '',
  period: '',
  location: '',
  startDate: '',
  endDate: '',
  current: false,
  description: '',
  achievements: [],
  techStack: [],
  teamSize: '',
  sortOrder: '0',
  featured: false,
};

export default function ExperienceAdminPage() {
  const [items, setItems] = useState<ExperienceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExperienceItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExperienceItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [form, setForm] = useState<ExperienceFormState>(EMPTY_FORM);
  const [newAchievement, setNewAchievement] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<ExperienceItem[]>('/api/cms/experience').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setItems(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load experience entries.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(items.length),
    });
    setNewAchievement('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ExperienceItem) => {
    setEditingItem(item);
    setForm({
      company: item.company,
      role: item.role,
      period: item.period,
      location: item.location ?? '',
      startDate: item.startDate ?? '',
      endDate: item.endDate ?? '',
      current: Boolean(item.current),
      description: item.description ?? '',
      achievements: Array.isArray(item.achievements) ? item.achievements : [],
      techStack: Array.isArray(item.techStack) ? item.techStack : [],
      teamSize: item.teamSize != null ? String(item.teamSize) : '',
      sortOrder: String(item.sortOrder ?? 0),
      featured: Boolean(item.featured),
    });
    setNewAchievement('');
    setFormError(null);
    setModalOpen(true);
  };

  const addAchievement = () => {
    const trimmed = newAchievement.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, achievements: [...prev.achievements, trimmed] }));
    setNewAchievement('');
  };

  const updateAchievement = (index: number, value: string) => {
    setForm((prev) => ({
      ...prev,
      achievements: prev.achievements.map((item, i) => (i === index ? value : item)),
    }));
  };

  const moveAchievement = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= form.achievements.length) return;
    setForm((prev) => {
      const next = [...prev.achievements];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, achievements: next };
    });
  };

  const removeAchievement = (index: number) => {
    setForm((prev) => ({
      ...prev,
      achievements: prev.achievements.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.company.trim() || !form.role.trim() || !form.period.trim()) {
      setFormError('Company, role, and period are required.');
      return;
    }

    const teamSizeParsed = form.teamSize.trim() ? Number(form.teamSize.trim()) : null;
    if (
      teamSizeParsed !== null &&
      (!Number.isInteger(teamSizeParsed) || teamSizeParsed <= 0)
    ) {
      setFormError('Team size must be a positive whole number.');
      return;
    }

    const sortOrderParsed = Number.parseInt(form.sortOrder.trim() || '0', 10);
    const cleanedAchievements = form.achievements.map((a) => a.trim()).filter(Boolean);
    const pendingAchievement = newAchievement.trim();
    if (pendingAchievement) {
      cleanedAchievements.push(pendingAchievement);
    }

    const payload = {
      ...(editingItem ? { id: editingItem.id } : {}),
      company: form.company.trim(),
      role: form.role.trim(),
      period: form.period.trim(),
      location: toNullableString(form.location),
      startDate: toNullableString(form.startDate),
      endDate: form.current ? null : toNullableString(form.endDate),
      current: form.current,
      description: form.description.trim(),
      achievements: cleanedAchievements,
      techStack: form.techStack.map((t) => t.trim()).filter(Boolean),
      teamSize: teamSizeParsed,
      sortOrder: Number.isNaN(sortOrderParsed) ? 0 : sortOrderParsed,
      featured: form.featured,
    };

    setIsSaving(true);
    const res = await adminFetch<ExperienceItem>('/api/cms/experience', {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      if (editingItem) {
        setItems((prev) =>
          prev
            .map((item) => (item.id === saved.id ? saved : item))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        setBanner({ type: 'success', text: `Updated role at ${saved.company}.` });
      } else {
        setItems((prev) => [...prev, saved].sort((a, b) => a.sortOrder - b.sortOrder));
        setBanner({ type: 'success', text: `Added role at ${saved.company}.` });
      }
      setModalOpen(false);
    } else if (res.status !== 401) {
      setFormError(res.error || 'Failed to save experience entry.');
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await adminFetch(`/api/cms/experience?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted ${deleteTarget.role} at ${deleteTarget.company}.` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete experience entry.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="CAREER // /api/cms/experience"
        title="Experience Timeline"
        description="Manage work history, current roles, quantified achievements, team sizing, and stack badges."
        actions={
          <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Role
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading ? (
        <StudioLoading label="Loading experience timeline…" />
      ) : items.length === 0 ? (
        <StudioEmptyState
          icon={<BriefcaseBusiness className="w-5 h-5" aria-hidden="true" />}
          title="No experience entries yet"
          description="Add roles, milestones, achievements, and tech stacks to populate the Experience section."
          action={
            <button type="button" onClick={openCreateModal} className={studioPrimaryBtnClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add First Role
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const sourceMeta = getSourceMeta(item.source);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 transition-colors hover:border-white/[0.15]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-zinc-500 telemetry-num">
                        #{item.sortOrder}
                      </span>
                      <h2 className="text-base font-semibold text-zinc-100">{item.role}</h2>
                      {item.current && <StudioBadge tone="success">Current</StudioBadge>}
                      {item.featured && (
                        <StudioBadge tone="warning">
                          <Star className="w-3 h-3" aria-hidden="true" />
                          Featured
                        </StudioBadge>
                      )}
                      <StudioBadge tone={sourceMeta.tone}>{sourceMeta.label}</StudioBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 text-zinc-200 font-medium">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                        {item.company}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-zinc-400">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                        {item.period}
                      </span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                          {item.location}
                        </span>
                      )}
                      {item.teamSize && (
                        <span className="inline-flex items-center gap-1.5 telemetry-num">
                          <Users className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                          team of {item.teamSize}
                        </span>
                      )}
                    </div>

                    {item.description && (
                      <p className="text-sm text-zinc-400 leading-relaxed max-w-3xl">
                        {item.description}
                      </p>
                    )}

                    {item.achievements && item.achievements.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {item.achievements.map((ach, idx) => (
                          <li
                            key={`${item.id}-ach-${idx}`}
                            className="flex items-start gap-2 text-xs text-zinc-300"
                          >
                            <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                            <span>{ach}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {item.techStack && item.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {item.techStack.map((tech) => (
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

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.role} at ${item.company}`}
                      className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.role} at ${item.company}`}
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
        title={editingItem ? 'Edit Experience Entry' : 'Add Experience Entry'}
        subtitle={editingItem ? `id: ${editingItem.id}` : 'POST /api/cms/experience'}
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
              <label htmlFor="exp-company" className={studioLabelClass}>
                Company *
              </label>
              <input
                id="exp-company"
                type="text"
                autoComplete="off"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Acme Systems…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="exp-role" className={studioLabelClass}>
                Role *
              </label>
              <input
                id="exp-role"
                type="text"
                autoComplete="off"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Staff Full-Stack Engineer…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="exp-period" className={studioLabelClass}>
                Display Period *
              </label>
              <input
                id="exp-period"
                type="text"
                autoComplete="off"
                value={form.period}
                onChange={(e) => setForm({ ...form, period: e.target.value })}
                placeholder="2023 – Present…"
                className={studioInputClass}
                required
              />
            </div>

            <div>
              <label htmlFor="exp-location" className={studioLabelClass}>
                Location
              </label>
              <input
                id="exp-location"
                type="text"
                autoComplete="off"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Chennai, IN / Remote…"
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="exp-start-date" className={studioLabelClass}>
                Start Date
              </label>
              <input
                id="exp-start-date"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="exp-end-date" className={studioLabelClass}>
                End Date
              </label>
              <input
                id="exp-end-date"
                type="date"
                disabled={form.current}
                value={form.current ? '' : form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={studioInputClass}
              />
            </div>

            <div>
              <label htmlFor="exp-team-size" className={studioLabelClass}>
                Team Size
              </label>
              <input
                id="exp-team-size"
                type="number"
                min={1}
                step={1}
                value={form.teamSize}
                onChange={(e) => setForm({ ...form, teamSize: e.target.value })}
                placeholder="8…"
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>

            <div>
              <label htmlFor="exp-sort-order" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="exp-sort-order"
                type="number"
                step={1}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.current}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    current: e.target.checked,
                    endDate: e.target.checked ? '' : prev.endDate,
                  }))
                }
                className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#3ECF8E]"
              />
              Current position
            </label>
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
              />
              Featured highlight
            </label>
          </div>

          <div>
            <label htmlFor="exp-description" className={studioLabelClass}>
              Role Summary
            </label>
            <textarea
              id="exp-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Owned architecture and delivery across…"
              className={studioInputClass}
            />
          </div>

          {/* Dynamic Achievements List */}
          <div className="space-y-2.5">
            <label htmlFor="exp-new-achievement" className={studioLabelClass}>
              Key Achievements ({form.achievements.length})
            </label>
            <div className="flex gap-2">
              <input
                id="exp-new-achievement"
                type="text"
                autoComplete="off"
                value={newAchievement}
                onChange={(e) => setNewAchievement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAchievement();
                  }
                }}
                placeholder="Reduced p95 API latency by 45%…"
                className={studioInputClass}
              />
              <button
                type="button"
                onClick={addAchievement}
                disabled={!newAchievement.trim()}
                className={cn(studioSecondaryBtnClass, 'px-3 shrink-0')}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </div>

            {form.achievements.length > 0 && (
              <div className="space-y-2 pt-1">
                {form.achievements.map((ach, index) => (
                  <div key={`ach-edit-${index}`} className="flex items-center gap-2">
                    <span className="w-6 text-center text-[11px] font-mono text-zinc-500 telemetry-num shrink-0">
                      {index + 1}.
                    </span>
                    <input
                      type="text"
                      aria-label={`Achievement ${index + 1}`}
                      value={ach}
                      onChange={(e) => updateAchievement(index, e.target.value)}
                      className={studioInputClass}
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveAchievement(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move achievement ${index + 1} up`}
                        className="rounded-md border border-white/[0.08] bg-[#11131a] p-2 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveAchievement(index, 1)}
                        disabled={index === form.achievements.length - 1}
                        aria-label={`Move achievement ${index + 1} down`}
                        className="rounded-md border border-white/[0.08] bg-[#11131a] p-2 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAchievement(index)}
                        aria-label={`Remove achievement ${index + 1}`}
                        className="rounded-md border border-white/[0.08] bg-[#11131a] p-2 text-zinc-400 hover:border-[#E26D69]/35 hover:text-[#EE9B98] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className={studioMonoHintClass}>
              Press Enter to add each quantified outcome. Blank rows are skipped on save.
            </p>
          </div>

          <ChipInput
            id="exp-tech-stack"
            label="Tech Stack"
            values={form.techStack}
            onChange={(next) => setForm({ ...form, techStack: next })}
            placeholder="TypeScript, Next.js, PostgreSQL…"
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
                  {editingItem ? 'Update Role' : 'Create Role'}
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Experience Entry"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.role}" at ${deleteTarget.company}? This deletes the row from Postgres and revalidates the portfolio.`
            : ''
        }
        isProcessing={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
