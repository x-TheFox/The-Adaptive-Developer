'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  Code2,
  Database,
  Github,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERSONA_CONFIGS, PERSONA_TYPES } from '@/types/persona';
import { adminFetch, getSourceMeta, toNullableString } from '../_components/admin-api';
import {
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

interface SkillRecord {
  id: string;
  name: string;
  category: string;
  level: number;
  years: number | null;
  icon: string | null;
  sortOrder: number | null;
  notionId: string | null;
  source: 'notion' | 'local' | 'github';
  personas: string[] | null;
}

interface GitHubSkill {
  name: string;
  level: number;
  category: string;
  source: 'github';
  confidence: number;
  selected?: boolean;
}

const CATEGORIES = [
  'Frontend',
  'Backend',
  'Database',
  'DevOps',
  'Mobile',
  'AI/ML',
  'Design',
  'Tools',
  'Language',
  'Other',
];

const PERSONA_OPTIONS = [
  { value: 'global', label: 'Global (All)' },
  ...PERSONA_TYPES.map((id) => ({ value: id, label: PERSONA_CONFIGS[id].name })),
];

export default function SkillsAdminPage() {
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SkillRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // GitHub sync state
  const [githubUsername, setGithubUsername] = useState('');
  const [isLoadingGitHub, setIsLoadingGitHub] = useState(false);
  const [githubSkills, setGithubSkills] = useState<GitHubSkill[]>([]);
  const [githubStats, setGithubStats] = useState<{
    languagesFound: number;
    topicsFound: number;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const [newSkill, setNewSkill] = useState({
    name: '',
    category: 'Frontend',
    level: 80,
    years: '',
    icon: '',
    sortOrder: '0',
    personas: ['global'] as string[],
  });

  const fetchSkills = useCallback(async () => {
    setIsLoading(true);
    const res = await adminFetch<SkillRecord[]>('/api/cms/skills');
    if (res.ok && Array.isArray(res.data)) {
      setSkills(res.data);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to load skills.' });
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    adminFetch<SkillRecord[]>('/api/cms/skills').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setSkills(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load skills.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const uniqueCategories = useMemo(
    () => Array.from(new Set(skills.map((s) => s.category))).sort((a, b) => a.localeCompare(b)),
    [skills]
  );

  const filteredSkills = useMemo(() => {
    if (activeCategory === 'all') return skills;
    return skills.filter((s) => s.category.toLowerCase() === activeCategory.toLowerCase());
  }, [skills, activeCategory]);

  const togglePersona = (persona: string) => {
    setNewSkill((prev) => {
      if (persona === 'global') {
        return { ...prev, personas: ['global'] };
      }
      const withoutGlobal = prev.personas.filter((p) => p !== 'global');
      if (withoutGlobal.includes(persona)) {
        const next = withoutGlobal.filter((p) => p !== persona);
        return { ...prev, personas: next.length === 0 ? ['global'] : next };
      }
      return { ...prev, personas: [...withoutGlobal, persona] };
    });
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.name.trim()) return;

    const yearsVal = newSkill.years.trim() ? Number.parseInt(newSkill.years, 10) : null;
    const sortOrderVal = Number.parseInt(newSkill.sortOrder.trim() || '0', 10);

    setIsSaving(true);
    setBanner(null);

    const res = await adminFetch<SkillRecord>('/api/cms/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newSkill.name.trim(),
        category: newSkill.category,
        level: newSkill.level,
        years: yearsVal !== null && !Number.isNaN(yearsVal) ? yearsVal : null,
        icon: toNullableString(newSkill.icon),
        sortOrder: Number.isNaN(sortOrderVal) ? 0 : sortOrderVal,
        personas: newSkill.personas,
      }),
    });

    if (res.ok && res.data) {
      setSkills((prev) => [...prev, res.data as SkillRecord]);
      setBanner({ type: 'success', text: `Added skill "${res.data.name}".` });
      setShowAddModal(false);
      setNewSkill({
        name: '',
        category: 'Frontend',
        level: 80,
        years: '',
        icon: '',
        sortOrder: '0',
        personas: ['global'],
      });
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to add skill.' });
    }
    setIsSaving(false);
  };

  const handleDeleteSkill = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    const res = await adminFetch(`/api/cms/skills?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      setSkills((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setBanner({ type: 'success', text: `Deleted skill "${deleteTarget.name}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete skill.' });
    }
    setIsDeleting(false);
  };

  const fetchGitHubSkills = async () => {
    if (!githubUsername.trim()) {
      setBanner({ type: 'error', text: 'Enter a GitHub username to analyze.' });
      return;
    }

    setIsLoadingGitHub(true);
    setBanner(null);
    setGithubSkills([]);
    setGithubStats(null);

    const res = await adminFetch<{
      skills?: GitHubSkill[];
      stats?: { languagesFound: number; topicsFound: number };
    }>(`/api/github/skills?username=${encodeURIComponent(githubUsername.trim())}`);

    if (res.ok && res.raw) {
      const extracted = Array.isArray(res.raw.skills)
        ? (res.raw.skills as GitHubSkill[])
        : [];
      setGithubSkills(extracted.map((s) => ({ ...s, selected: true })));
      if (res.raw.stats) {
        setGithubStats(res.raw.stats as { languagesFound: number; topicsFound: number });
      }
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to analyze GitHub profile.' });
    }
    setIsLoadingGitHub(false);
  };

  const toggleGitHubSkill = (index: number) => {
    setGithubSkills((prev) =>
      prev.map((s, i) => (i === index ? { ...s, selected: !s.selected } : s))
    );
  };

  const importGitHubSkills = async () => {
    const selected = githubSkills.filter((s) => s.selected);
    if (selected.length === 0) return;

    setIsImporting(true);
    const res = await adminFetch<{
      imported?: number;
      updated?: number;
      skipped?: number;
    }>('/api/github/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skills: selected }),
    });

    if (res.ok && res.raw) {
      const imported = Number(res.raw.imported ?? 0);
      const updated = Number(res.raw.updated ?? 0);
      const skipped = Number(res.raw.skipped ?? 0);
      setBanner({
        type: 'success',
        text: `GitHub sync complete — imported ${imported}, updated ${updated}, skipped ${skipped}.`,
      });
      setShowGitHubModal(false);
      setGithubSkills([]);
      setGithubStats(null);
      await fetchSkills();
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to import GitHub skills.' });
    }
    setIsImporting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="CAPABILITIES // /api/cms/skills"
        title="Skills Matrix"
        description="Manage local proficiency ratings, persona visibility filters, and automated GitHub repository skill extraction."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowGitHubModal(true)}
              className={studioSecondaryBtnClass}
            >
              <Github className="w-4 h-4" aria-hidden="true" />
              Sync from GitHub
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className={studioPrimaryBtnClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Skill
            </button>
          </>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#0c0d11] p-3">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={cn(
            'rounded-md px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
            activeCategory === 'all'
              ? 'bg-[#5B8DEF]/20 text-[#8FB2F5] border border-[#5B8DEF]/35'
              : 'bg-[#11131a] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
          )}
        >
          All ({skills.length})
        </button>
        {uniqueCategories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setActiveCategory(category)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
              activeCategory === category
                ? 'bg-[#5B8DEF]/20 text-[#8FB2F5] border border-[#5B8DEF]/35'
                : 'bg-[#11131a] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
            )}
          >
            {category} ({skills.filter((s) => s.category === category).length})
          </button>
        ))}
      </div>

      {isLoading ? (
        <StudioLoading label="Loading skills matrix…" />
      ) : filteredSkills.length === 0 ? (
        <StudioEmptyState
          icon={<Code2 className="w-5 h-5" aria-hidden="true" />}
          title="No skills found"
          description="Add a skill manually or analyze your public GitHub repositories."
          action={
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className={studioPrimaryBtnClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Skill
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSkills.map((skill) => {
            const sourceMeta = getSourceMeta(skill.source);
            const personasList = Array.isArray(skill.personas) ? skill.personas : ['global'];

            return (
              <article
                key={skill.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4 flex flex-col justify-between gap-4 transition-colors hover:border-white/[0.15]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {skill.icon && (
                        <span className="text-lg shrink-0" aria-hidden="true">
                          {skill.icon}
                        </span>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-zinc-100 truncate">
                          {skill.name}
                        </h2>
                        <p className="text-xs font-mono text-zinc-500">
                          {skill.category}
                          {skill.years != null ? ` · ${skill.years}y` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <StudioBadge tone={sourceMeta.tone}>
                        {skill.source === 'github' ? (
                          <Github className="w-3 h-3" aria-hidden="true" />
                        ) : skill.source === 'notion' ? (
                          <Cloud className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Database className="w-3 h-3" aria-hidden="true" />
                        )}
                        {sourceMeta.label}
                      </StudioBadge>
                      {skill.source !== 'notion' && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(skill)}
                          aria-label={`Delete ${skill.name}`}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-[#E26D69]/12 hover:text-[#EE9B98] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26D69]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-500 font-mono">proficiency</span>
                      <span className="telemetry-num text-zinc-200">{skill.level}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#5B8DEF]"
                        style={{ width: `${skill.level}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 pt-2 border-t border-white/[0.06]">
                  {personasList.map((p) => (
                    <span
                      key={p}
                      className="rounded border border-white/[0.08] bg-[#11131a] px-1.5 py-0.5 text-[10px] font-mono text-zinc-400"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Skill Modal */}
      <StudioModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Skill"
        subtitle="POST /api/cms/skills"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddSkill} className="space-y-4">
          <div>
            <label htmlFor="skill-name" className={studioLabelClass}>
              Skill Name *
            </label>
            <input
              id="skill-name"
              type="text"
              autoComplete="off"
              value={newSkill.name}
              onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
              placeholder="TypeScript…"
              className={studioInputClass}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="skill-category" className={studioLabelClass}>
                Category
              </label>
              <select
                id="skill-category"
                value={newSkill.category}
                onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
                className={studioInputClass}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="skill-years" className={studioLabelClass}>
                Years
              </label>
              <input
                id="skill-years"
                type="number"
                min={0}
                max={60}
                value={newSkill.years}
                onChange={(e) => setNewSkill({ ...newSkill, years: e.target.value })}
                placeholder="4…"
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div>
            <label htmlFor="skill-level" className={studioLabelClass}>
              Proficiency: <span className="telemetry-num text-[#8FB2F5]">{newSkill.level}%</span>
            </label>
            <div className="rounded-lg border border-white/[0.1] bg-[#11131a] px-3.5 py-2.5">
              <input
                id="skill-level"
                type="range"
                min={0}
                max={100}
                step={5}
                value={newSkill.level}
                onChange={(e) =>
                  setNewSkill({ ...newSkill, level: Number.parseInt(e.target.value, 10) })
                }
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="skill-icon" className={studioLabelClass}>
                Icon / Emoji
              </label>
              <input
                id="skill-icon"
                type="text"
                autoComplete="off"
                value={newSkill.icon}
                onChange={(e) => setNewSkill({ ...newSkill, icon: e.target.value })}
                placeholder="⚛️ or code…"
                className={studioInputClass}
              />
            </div>
            <div>
              <label htmlFor="skill-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="skill-sort"
                type="number"
                value={newSkill.sortOrder}
                onChange={(e) => setNewSkill({ ...newSkill, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div>
            <span className={studioLabelClass}>Persona Visibility</span>
            <div className="flex flex-wrap gap-1.5">
              {PERSONA_OPTIONS.map((option) => {
                const selected = newSkill.personas.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => togglePersona(option.value)}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer',
                      selected
                        ? 'border-[#5B8DEF]/45 bg-[#5B8DEF]/18 text-[#8FB2F5]'
                        : 'border-white/[0.08] bg-[#11131a] text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className={cn(studioMonoHintClass, 'mt-1.5')}>
              Global displays the skill across all detected visitor personas.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className={studioSecondaryBtnClass}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !newSkill.name.trim()}
              className={studioPrimaryBtnClass}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" aria-hidden="true" />
                  Add Skill
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      {/* GitHub Sync Modal */}
      <StudioModal
        open={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        title="Sync Skills from GitHub"
        subtitle="GET & POST /api/github/skills"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <label htmlFor="gh-username" className="sr-only">
              GitHub Username
            </label>
            <input
              id="gh-username"
              type="text"
              spellCheck={false}
              autoComplete="off"
              value={githubUsername}
              onChange={(e) => setGithubUsername(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void fetchGitHubSkills();
                }
              }}
              placeholder="GitHub username (e.g. X-TheFox)…"
              className={studioInputClass}
            />
            <button
              type="button"
              onClick={() => void fetchGitHubSkills()}
              disabled={isLoadingGitHub || !githubUsername.trim()}
              className={cn(studioPrimaryBtnClass, 'shrink-0')}
            >
              {isLoadingGitHub ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              Analyze
            </button>
          </div>

          {githubStats && (
            <div className="flex flex-wrap gap-2">
              <StudioBadge tone="info">{githubStats.languagesFound} languages</StudioBadge>
              <StudioBadge tone="neutral">{githubStats.topicsFound} topics</StudioBadge>
              <StudioBadge tone="success">{githubSkills.length} detected</StudioBadge>
            </div>
          )}

          {isLoadingGitHub ? (
            <div className="py-10 text-center space-y-2">
              <Loader2
                className="w-6 h-6 animate-spin text-[#5B8DEF] mx-auto"
                aria-hidden="true"
              />
              <p className="text-xs font-mono text-zinc-400">
                Scanning GitHub repositories and language bytes…
              </p>
            </div>
          ) : githubSkills.length > 0 ? (
            <>
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>
                  {githubSkills.filter((s) => s.selected).length} of {githubSkills.length} selected
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setGithubSkills((prev) => prev.map((s) => ({ ...s, selected: true })))
                    }
                    className="text-[#8FB2F5] hover:text-white cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGithubSkills((prev) => prev.map((s) => ({ ...s, selected: false })))
                    }
                    className="text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {githubSkills.map((skill, index) => (
                  <button
                    key={`${skill.name}-${index}`}
                    type="button"
                    onClick={() => toggleGitHubSkill(index)}
                    className={cn(
                      'w-full flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                      skill.selected
                        ? 'border-[#5B8DEF]/45 bg-[#5B8DEF]/12'
                        : 'border-white/[0.08] bg-[#11131a] hover:border-white/[0.15]'
                    )}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          'flex h-4 w-4 items-center justify-center rounded border shrink-0',
                          skill.selected
                            ? 'border-[#5B8DEF] bg-[#5B8DEF] text-[#07070a]'
                            : 'border-zinc-600'
                        )}
                      >
                        {skill.selected && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                      <span className="text-sm font-medium text-zinc-100 truncate">
                        {skill.name}
                      </span>
                      <span className="text-xs font-mono text-zinc-500">({skill.category})</span>
                    </span>
                    <span className="telemetry-num text-xs text-zinc-300 shrink-0">
                      {skill.level}%
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowGitHubModal(false)}
                  className={studioSecondaryBtnClass}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void importGitHubSkills()}
                  disabled={isImporting || githubSkills.filter((s) => s.selected).length === 0}
                  className={studioPrimaryBtnClass}
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Importing…
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" aria-hidden="true" />
                      Import Selected
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs font-mono text-zinc-500">
              <AlertCircle className="w-6 h-6 mx-auto mb-2 opacity-60" aria-hidden="true" />
              Enter a public GitHub username and click Analyze to extract skills.
            </div>
          )}
        </div>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Skill"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" (${deleteTarget.category}) from your CMS skills list?`
            : ''
        }
        isProcessing={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteSkill}
      />
    </div>
  );
}
