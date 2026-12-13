'use client';

import { useEffect, useState } from 'react';
import {
  Award,
  Book,
  Briefcase,
  Calendar,
  CheckCircle,
  Clock,
  Code2,
  Database,
  Layers,
  Lightbulb,
  Loader2,
  Plus,
  Rocket,
  Save,
  Server,
  Smile,
  Star,
  Target,
  Terminal,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { adminFetch, toNullableString } from '../_components/admin-api';
import {
  MarkdownField,
  StudioBanner,
  StudioCard,
  StudioLoading,
  StudioPageHeader,
  studioInputClass,
  studioLabelClass,
  studioMonoHintClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

interface Highlight {
  label: string;
  value: string;
  icon: string;
}

interface AboutSectionRecord {
  id: string;
  title: string | null;
  content: string | null;
  highlights: Highlight[];
  showTimeline: boolean;
}

const ICON_OPTIONS = [
  { value: 'layers', label: 'Layers', icon: Layers },
  { value: 'server', label: 'Server', icon: Server },
  { value: 'code', label: 'Code', icon: Code2 },
  { value: 'terminal', label: 'Terminal', icon: Terminal },
  { value: 'database', label: 'Database', icon: Database },
  { value: 'rocket', label: 'Rocket', icon: Rocket },
  { value: 'calendar', label: 'Calendar', icon: Calendar },
  { value: 'clock', label: 'Clock', icon: Clock },
  { value: 'trophy', label: 'Trophy', icon: Trophy },
  { value: 'award', label: 'Award', icon: Award },
  { value: 'star', label: 'Star', icon: Star },
  { value: 'target', label: 'Target', icon: Target },
  { value: 'trending-up', label: 'Trending Up', icon: TrendingUp },
  { value: 'check', label: 'Check', icon: CheckCircle },
  { value: 'briefcase', label: 'Briefcase', icon: Briefcase },
  { value: 'users', label: 'Users', icon: Users },
  { value: 'lightbulb', label: 'Lightbulb', icon: Lightbulb },
  { value: 'book', label: 'Book', icon: Book },
  { value: 'zap', label: 'Zap', icon: Zap },
  { value: 'smile', label: 'Smile', icon: Smile },
];

export default function AboutAdminPage() {
  const [about, setAbout] = useState<AboutSectionRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<AboutSectionRecord>('/api/cms/about').then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setAbout({
          ...res.data,
          highlights: Array.isArray(res.data.highlights) ? res.data.highlights : [],
          showTimeline: Boolean(res.data.showTimeline),
        });
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load About section.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateField = <K extends keyof AboutSectionRecord>(
    field: K,
    value: AboutSectionRecord[K]
  ) => {
    setAbout((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const addHighlight = () => {
    setAbout((prev) =>
      prev
        ? {
            ...prev,
            highlights: [...prev.highlights, { label: '', value: '', icon: 'rocket' }],
          }
        : prev
    );
  };

  const updateHighlight = (index: number, field: keyof Highlight, value: string) => {
    setAbout((prev) => {
      if (!prev) return prev;
      const next = [...prev.highlights];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, highlights: next };
    });
  };

  const removeHighlight = (index: number) => {
    setAbout((prev) =>
      prev
        ? {
            ...prev,
            highlights: prev.highlights.filter((_, i) => i !== index),
          }
        : prev
    );
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!about) return;

    const cleanedHighlights = about.highlights
      .map((h) => ({
        label: h.label.trim(),
        value: h.value.trim(),
        icon: h.icon || 'rocket',
      }))
      .filter((h) => h.label.length > 0 || h.value.length > 0);

    const incomplete = cleanedHighlights.find((h) => !h.label || !h.value);
    if (incomplete) {
      setBanner({
        type: 'error',
        text: 'Each highlight needs both a value and a label (or remove empty rows).',
      });
      return;
    }

    setIsSaving(true);
    setBanner(null);

    const res = await adminFetch<AboutSectionRecord>('/api/cms/about', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: toNullableString(about.title),
        content: toNullableString(about.content),
        highlights: cleanedHighlights,
        showTimeline: Boolean(about.showTimeline),
      }),
    });

    if (res.ok && res.data) {
      setAbout({
        ...res.data,
        highlights: Array.isArray(res.data.highlights) ? res.data.highlights : [],
        showTimeline: Boolean(res.data.showTimeline),
      });
      setBanner({ type: 'success', text: 'About section saved successfully.' });
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to save About section.' });
    }
    setIsSaving(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="NARRATIVE // /api/cms/about"
        title="About Section"
        description="Edit the homepage narrative, Markdown bio copy, stat highlights, and timeline display flag."
        actions={
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || isLoading || !about}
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
                Save Changes
              </>
            )}
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading || !about ? (
        <StudioLoading label="Loading About section…" />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <StudioCard title="Section Heading & Layout" telemetry="HOMEPAGE ABOUT">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-8">
                <label htmlFor="about-title" className={studioLabelClass}>
                  Section Title
                </label>
                <input
                  id="about-title"
                  type="text"
                  autoComplete="off"
                  value={about.title || ''}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="About Me…"
                  className={studioInputClass}
                />
              </div>

              <div className="sm:col-span-4">
                <span className={studioLabelClass}>Timeline Display</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={about.showTimeline}
                  onClick={() => updateField('showTimeline', !about.showTimeline)}
                  className={cn(
                    'w-full rounded-lg border px-3.5 py-2.5 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                    about.showTimeline
                      ? 'border-[#3ECF8E]/35 bg-[#3ECF8E]/12 text-[#74DFB0]'
                      : 'border-white/[0.1] bg-[#11131a] text-zinc-400'
                  )}
                >
                  {about.showTimeline ? 'showTimeline: true' : 'showTimeline: false'}
                </button>
              </div>
            </div>
          </StudioCard>

          <StudioCard title="Editorial Narrative" telemetry="MARKDOWN / PARAGRAPHS">
            <MarkdownField
              id="about-content"
              label="About Content"
              value={about.content || ''}
              onChange={(next) => updateField('content', next)}
              placeholder="Write your narrative using double line breaks for paragraphs…"
              rows={9}
            />
          </StudioCard>

          <StudioCard
            title="Key Highlights"
            telemetry={`${about.highlights.length} METRICS`}
            action={
              <button
                type="button"
                onClick={addHighlight}
                className={cn(studioSecondaryBtnClass, 'px-3 py-1.5 text-xs')}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Highlight
              </button>
            }
          >
            {about.highlights.length === 0 ? (
              <p className="py-6 text-center text-xs font-mono text-zinc-500">
                No highlights added yet. Add highlight cards to summarize focus areas.
              </p>
            ) : (
              <div className="space-y-3">
                {about.highlights.map((highlight, index) => (
                  <div
                    key={`highlight-${index}`}
                    className="grid grid-cols-1 gap-3 rounded-lg border border-white/[0.08] bg-[#11131a] p-3.5 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-3">
                      <label htmlFor={`hl-icon-${index}`} className={studioLabelClass}>
                        Icon
                      </label>
                      <select
                        id={`hl-icon-${index}`}
                        value={highlight.icon || 'rocket'}
                        onChange={(e) => updateHighlight(index, 'icon', e.target.value)}
                        className={studioInputClass}
                      >
                        {!ICON_OPTIONS.some((o) => o.value === highlight.icon) && highlight.icon && (
                          <option value={highlight.icon}>{highlight.icon}</option>
                        )}
                        {ICON_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label htmlFor={`hl-value-${index}`} className={studioLabelClass}>
                        Value
                      </label>
                      <input
                        id={`hl-value-${index}`}
                        type="text"
                        autoComplete="off"
                        value={highlight.value}
                        onChange={(e) => updateHighlight(index, 'value', e.target.value)}
                        placeholder="Full-Stack & AI…"
                        className={studioInputClass}
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label htmlFor={`hl-label-${index}`} className={studioLabelClass}>
                        Label
                      </label>
                      <input
                        id={`hl-label-${index}`}
                        type="text"
                        autoComplete="off"
                        value={highlight.label}
                        onChange={(e) => updateHighlight(index, 'label', e.target.value)}
                        placeholder="Focus…"
                        className={studioInputClass}
                      />
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeHighlight(index)}
                        aria-label={`Remove highlight ${index + 1}`}
                        className="rounded-lg border border-white/[0.08] bg-[#0c0d11] p-2.5 text-zinc-400 hover:border-[#E26D69]/35 hover:text-[#EE9B98] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
                <p className={studioMonoHintClass}>
                  Icons match the lucide icon mapping in the public About section.
                </p>
              </div>
            )}
          </StudioCard>

          {/* Live Preview */}
          <StudioCard title="Live Section Preview" telemetry="RENDER CHECK">
            <div className="rounded-xl border border-white/[0.08] bg-[#07070a] p-6 space-y-5">
              <h3 className="text-xl font-semibold text-zinc-100">
                {about.title || 'About Me'}
              </h3>
              <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
                {(about.content || '')
                  .split('\n\n')
                  .filter(Boolean)
                  .map((paragraph, i) => (
                    <p key={`preview-p-${i}`}>{paragraph}</p>
                  ))}
              </div>
              {about.highlights.length > 0 && (
                <div className="grid grid-cols-1 gap-3 pt-4 border-t border-white/[0.08] sm:grid-cols-3">
                  {about.highlights.map((highlight, i) => {
                    const IconComp =
                      ICON_OPTIONS.find((o) => o.value === highlight.icon)?.icon ?? Rocket;
                    return (
                      <div
                        key={`preview-hl-${i}`}
                        className="rounded-lg border border-white/[0.08] bg-[#0c0d11] p-4 text-center"
                      >
                        <IconComp
                          className="w-4 h-4 mx-auto mb-2 text-[#7FA6C9]"
                          aria-hidden="true"
                        />
                        <div className="text-base font-semibold text-zinc-100">
                          {highlight.value || '—'}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                          {highlight.label || 'Label'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </StudioCard>
        </form>
      )}
    </div>
  );
}
