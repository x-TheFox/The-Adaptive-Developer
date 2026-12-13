'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERSONA_CONFIGS, PERSONA_TYPES, type PersonaType } from '@/types/persona';
import { adminFetch, toNullableString } from '../_components/admin-api';
import {
  StudioBadge,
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

interface HeroContentRecord {
  id: string;
  persona: PersonaType;
  headline: string;
  subheadline: string;
  ctaText: string | null;
  ctaHref: string | null;
  secondaryCtaText: string | null;
  secondaryCtaHref: string | null;
  accentColor: string | null;
  showStats: boolean;
}

const LEGACY_GRADIENT_TO_HEX: Record<string, string> = {
  'from-blue-600 to-blue-500': PERSONA_CONFIGS.recruiter.tokens.accentPrimary,
  'from-green-600 to-green-500': PERSONA_CONFIGS.engineer.tokens.accentPrimary,
  'from-purple-600 to-purple-500': PERSONA_CONFIGS.designer.tokens.accentPrimary,
  'from-amber-600 to-amber-500': PERSONA_CONFIGS.cto.tokens.accentPrimary,
  'from-red-600 to-red-500': PERSONA_CONFIGS.gamer.tokens.accentPrimary,
  'from-zinc-600 to-zinc-500': PERSONA_CONFIGS.curious.tokens.accentPrimary,
};

function resolveAccentHex(accentColor: string | null | undefined, persona: PersonaType): string {
  if (!accentColor) return PERSONA_CONFIGS[persona].tokens.accentPrimary;
  if (accentColor.startsWith('#')) return accentColor;
  return LEGACY_GRADIENT_TO_HEX[accentColor] ?? PERSONA_CONFIGS[persona].tokens.accentPrimary;
}

export default function HeroAdminPage() {
  const [activePersona, setActivePersona] = useState<PersonaType>('recruiter');
  const [contentMap, setContentMap] = useState<Partial<Record<PersonaType, HeroContentRecord>>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<Record<PersonaType, HeroContentRecord>>('/api/cms/hero').then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setContentMap(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load hero content.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentContent = contentMap[activePersona];
  const personaConfig = PERSONA_CONFIGS[activePersona];
  const resolvedPreviewHex = resolveAccentHex(currentContent?.accentColor, activePersona);

  const updateField = <K extends keyof HeroContentRecord>(
    field: K,
    value: HeroContentRecord[K]
  ) => {
    setContentMap((prev) => {
      const existing = prev[activePersona];
      if (!existing) return prev;
      return {
        ...prev,
        [activePersona]: {
          ...existing,
          [field]: value,
        },
      };
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentContent) return;

    if (!currentContent.headline.trim() || !currentContent.subheadline.trim()) {
      setBanner({ type: 'error', text: 'Headline and subheadline are required.' });
      return;
    }

    setIsSaving(true);
    setBanner(null);

    const payload = {
      persona: activePersona,
      headline: currentContent.headline.trim(),
      subheadline: currentContent.subheadline.trim(),
      ctaText: toNullableString(currentContent.ctaText),
      ctaHref: toNullableString(currentContent.ctaHref),
      secondaryCtaText: toNullableString(currentContent.secondaryCtaText),
      secondaryCtaHref: toNullableString(currentContent.secondaryCtaHref),
      accentColor: toNullableString(currentContent.accentColor),
      showStats: Boolean(currentContent.showStats),
    };

    const res = await adminFetch<HeroContentRecord>('/api/cms/hero', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      const saved = res.data;
      setContentMap((prev) => ({
        ...prev,
        [activePersona]: saved,
      }));
      setBanner({
        type: 'success',
        text: `Saved hero variant for ${personaConfig.name}.`,
      });
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to save hero variant.' });
    }
    setIsSaving(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="ADAPTIVE COPY // /api/cms/hero"
        title="Persona Hero Content"
        description="Configure tailored headlines, CTAs, stats visibility, and Obsidian semantic accent tokens for each visitor persona."
        actions={
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || isLoading || !currentContent}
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
                Save Persona
              </>
            )}
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {/* Persona Selector Strip */}
      <div
        role="tablist"
        aria-label="Persona variants"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
      >
        {PERSONA_TYPES.map((personaId) => {
          const cfg = PERSONA_CONFIGS[personaId];
          const active = activePersona === personaId;
          return (
            <button
              key={personaId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActivePersona(personaId)}
              className={cn(
                'rounded-xl border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                active
                  ? 'bg-[#121520] border-white/[0.22]'
                  : 'bg-[#0c0d11] border-white/[0.08] hover:border-white/[0.15]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cfg.tokens.accentPrimary }}
                  aria-hidden="true"
                />
                <span className="text-[10px] font-mono text-zinc-500">{cfg.webglGeometry}</span>
              </div>
              <p className="mt-2 text-xs font-semibold text-zinc-100 truncate">{cfg.name}</p>
              <p className="text-[11px] font-mono text-zinc-500 truncate">{cfg.tone}</p>
            </button>
          );
        })}
      </div>

      {isLoading || !currentContent ? (
        <StudioLoading label="Loading persona hero configurations…" />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Form Editor */}
          <StudioCard
            title={`${personaConfig.name} Variant`}
            telemetry={`tone: ${personaConfig.tone} · scroll: ${personaConfig.scrollPhysics}`}
            className="xl:col-span-7"
          >
            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label htmlFor="hero-headline" className={studioLabelClass}>
                  Headline *
                </label>
                <input
                  id="hero-headline"
                  type="text"
                  autoComplete="off"
                  value={currentContent.headline || ''}
                  onChange={(e) => updateField('headline', e.target.value)}
                  placeholder="Full-Stack Software Engineer…"
                  className={studioInputClass}
                  required
                />
              </div>

              <div>
                <label htmlFor="hero-subheadline" className={studioLabelClass}>
                  Subheadline *
                </label>
                <textarea
                  id="hero-subheadline"
                  rows={3}
                  value={currentContent.subheadline || ''}
                  onChange={(e) => updateField('subheadline', e.target.value)}
                  placeholder="Supporting value proposition for this visitor persona…"
                  className={studioInputClass}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="hero-cta-text" className={studioLabelClass}>
                    Primary CTA Text
                  </label>
                  <input
                    id="hero-cta-text"
                    type="text"
                    autoComplete="off"
                    value={currentContent.ctaText || ''}
                    onChange={(e) => updateField('ctaText', e.target.value)}
                    placeholder="Download Resume…"
                    className={studioInputClass}
                  />
                </div>

                <div>
                  <label htmlFor="hero-cta-href" className={studioLabelClass}>
                    Primary CTA Href
                  </label>
                  <input
                    id="hero-cta-href"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={currentContent.ctaHref || ''}
                    onChange={(e) => updateField('ctaHref', e.target.value)}
                    placeholder="/resume.pdf or #projects…"
                    className={cn(studioInputClass, 'font-mono')}
                  />
                </div>

                <div>
                  <label htmlFor="hero-sec-cta-text" className={studioLabelClass}>
                    Secondary CTA Text
                  </label>
                  <input
                    id="hero-sec-cta-text"
                    type="text"
                    autoComplete="off"
                    value={currentContent.secondaryCtaText || ''}
                    onChange={(e) => updateField('secondaryCtaText', e.target.value)}
                    placeholder="View Experience…"
                    className={studioInputClass}
                  />
                </div>

                <div>
                  <label htmlFor="hero-sec-cta-href" className={studioLabelClass}>
                    Secondary CTA Href
                  </label>
                  <input
                    id="hero-sec-cta-href"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={currentContent.secondaryCtaHref || ''}
                    onChange={(e) => updateField('secondaryCtaHref', e.target.value)}
                    placeholder="#experience…"
                    className={cn(studioInputClass, 'font-mono')}
                  />
                </div>
              </div>

              {/* Semantic Token Accent Presets */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="hero-accent-token" className={cn(studioLabelClass, 'mb-0')}>
                    Semantic Accent Token
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateField('accentColor', personaConfig.tokens.accentPrimary)
                    }
                    className={cn(studioSecondaryBtnClass, 'px-2.5 py-1 text-xs font-mono')}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset to {personaConfig.tokens.accentPrimary}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PERSONA_TYPES.map((presetId) => {
                    const preset = PERSONA_CONFIGS[presetId];
                    const hex = preset.tokens.accentPrimary;
                    const isSelected =
                      currentContent.accentColor === hex ||
                      resolveAccentHex(currentContent.accentColor, activePersona) === hex;

                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => updateField('accentColor', hex)}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                          isSelected
                            ? 'border-white/[0.25] bg-[#141723]'
                            : 'border-white/[0.08] bg-[#11131a] hover:border-white/[0.16]'
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: hex }}
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="block text-xs font-medium text-zinc-200 truncate">
                              {preset.name}
                            </span>
                            <span className="block text-[10px] font-mono text-zinc-500">
                              {hex}
                            </span>
                          </span>
                        </span>
                        {currentContent.accentColor === hex && (
                          <Check className="w-3.5 h-3.5 text-zinc-200 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <input
                    id="hero-accent-token"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={currentContent.accentColor || ''}
                    onChange={(e) => updateField('accentColor', e.target.value)}
                    placeholder="#5B8DEF…"
                    className={cn(studioInputClass, 'font-mono text-xs')}
                  />
                  <p className={cn(studioMonoHintClass, 'mt-1')}>
                    Stores hex semantic token (e.g. {personaConfig.tokens.accentPrimary}) or custom CSS class.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#11131a] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-zinc-100 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#7FA6C9]" aria-hidden="true" />
                    Show Portfolio Stats Strip
                  </p>
                  <p className={studioMonoHintClass}>
                    Displays experience/shipping/availability telemetry in hero
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(currentContent.showStats)}
                  onClick={() => updateField('showStats', !currentContent.showStats)}
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                    currentContent.showStats
                      ? 'border-[#3ECF8E]/35 bg-[#3ECF8E]/15 text-[#74DFB0]'
                      : 'border-white/[0.1] bg-[#0c0d11] text-zinc-400'
                  )}
                >
                  {currentContent.showStats ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </form>
          </StudioCard>

          {/* Live Editorial Preview */}
          <StudioCard
            title="Live Variant Preview"
            telemetry={`accent: ${resolvedPreviewHex}`}
            className="xl:col-span-5"
          >
            <div className="rounded-xl border border-white/[0.08] bg-[#07070a] p-6 space-y-5 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full blur-3xl opacity-20"
                style={{ backgroundColor: resolvedPreviewHex }}
              />

              <div className="relative space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-mono"
                    style={{
                      color: resolvedPreviewHex,
                      borderColor: `${resolvedPreviewHex}40`,
                      backgroundColor: `${resolvedPreviewHex}14`,
                    }}
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    {personaConfig.name}
                  </span>
                  <StudioBadge tone="neutral">{personaConfig.webglGeometry}</StudioBadge>
                </div>

                <h3 className="text-2xl font-semibold tracking-tight text-zinc-50 text-balance">
                  {currentContent.headline || 'Untitled Headline'}
                </h3>

                <p className="text-sm text-zinc-400 leading-relaxed">
                  {currentContent.subheadline || 'Add a subheadline to preview persona copy.'}
                </p>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {currentContent.ctaText && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-[#07070a]"
                      style={{ backgroundColor: resolvedPreviewHex }}
                    >
                      {currentContent.ctaText}
                    </span>
                  )}
                  {currentContent.secondaryCtaText && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11131a] px-3.5 py-2 text-xs font-medium text-zinc-200">
                      {currentContent.secondaryCtaText}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>

                {currentContent.showStats && (
                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/[0.08]">
                    {[
                      { value: '5+', label: 'Years' },
                      { value: '50+', label: 'Shipped' },
                      { value: '100%', label: 'Remote' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-lg border border-white/[0.07] bg-[#0c0d11] p-2.5 text-center"
                      >
                        <div
                          className="text-sm font-semibold telemetry-num"
                          style={{ color: resolvedPreviewHex }}
                        >
                          {stat.value}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500">{stat.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-white/[0.06] text-[11px] font-mono text-zinc-500 space-y-1">
                  <p>primary href: {currentContent.ctaHref || 'none'}</p>
                  <p>secondary href: {currentContent.secondaryCtaHref || 'none'}</p>
                  <p>priorities: {personaConfig.priorities.join(', ')}</p>
                </div>
              </div>
            </div>
          </StudioCard>
        </div>
      )}
    </div>
  );
}
