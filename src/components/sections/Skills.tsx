'use client';

import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { cn } from '@/lib/utils';
import type { SkillData } from './types';

interface SkillsProps {
  skills?: SkillData[];
  className?: string;
}

type SkillCategory = 'frontend' | 'backend' | 'devops' | 'design' | 'leadership' | 'other';

const PERSONA_SKILL_CONFIG: Record<
  PersonaType,
  {
    categories: SkillCategory[];
    displayStyle: 'bars' | 'grid' | 'tree' | 'tags';
    showYears: boolean;
    showLevel: boolean;
    groupBy: 'category' | 'none';
    title: string;
    subtitle: string;
  }
> = {
  recruiter: {
    categories: ['frontend', 'backend', 'leadership', 'devops', 'design', 'other'],
    displayStyle: 'grid',
    showYears: true,
    showLevel: false,
    groupBy: 'category',
    title: 'Core Competencies',
    subtitle: 'Verified capabilities across frontend, backend, and delivery.',
  },
  engineer: {
    categories: ['frontend', 'backend', 'devops', 'other'],
    displayStyle: 'bars',
    showYears: true,
    showLevel: true,
    groupBy: 'category',
    title: 'Technical Stack',
    subtitle: 'Languages, runtimes, and infrastructure tools used in production.',
  },
  designer: {
    categories: ['design', 'frontend', 'other'],
    displayStyle: 'grid',
    showYears: false,
    showLevel: true,
    groupBy: 'none',
    title: 'Design & UI Craft',
    subtitle: 'Motion systems, component engineering, and visual tooling.',
  },
  cto: {
    categories: ['leadership', 'backend', 'devops', 'frontend', 'other'],
    displayStyle: 'tree',
    showYears: true,
    showLevel: false,
    groupBy: 'category',
    title: 'Architectural Capabilities',
    subtitle: 'Systems engineering, observability, and technical leadership.',
  },
  gamer: {
    categories: ['frontend', 'backend', 'design', 'other'],
    displayStyle: 'tags',
    showYears: false,
    showLevel: false,
    groupBy: 'none',
    title: 'Real-Time & Graphics Stack',
    subtitle: 'WebGL shaders, physics loops, and interactive pipelines.',
  },
  curious: {
    categories: ['frontend', 'backend', 'design', 'devops', 'leadership', 'other'],
    displayStyle: 'grid',
    showYears: false,
    showLevel: false,
    groupBy: 'category',
    title: 'Skills & Tooling',
    subtitle: 'Technologies and disciplines across recent work.',
  },
};

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  frontend: 'Frontend & UI',
  backend: 'Backend & Data',
  devops: 'Infrastructure & Ops',
  design: 'Design & Motion',
  leadership: 'Architecture & Leadership',
  other: 'Other',
};

function normalizeCategory(category: string): SkillCategory {
  const normalized = category.toLowerCase();
  if (['frontend', 'backend', 'devops', 'design', 'leadership'].includes(normalized)) {
    return normalized as SkillCategory;
  }
  return 'other';
}

interface NormalizedSkill extends SkillData {
  normalizedCategory: SkillCategory;
}

export function Skills({ skills = [], className }: SkillsProps) {
  const { persona, isAdapting } = usePersona();
  const config = PERSONA_SKILL_CONFIG[persona];
  const tokens = PERSONA_CONFIGS[persona].tokens;

  const normalizedSkills: NormalizedSkill[] = skills.map((s) => ({
    ...s,
    normalizedCategory: normalizeCategory(s.category),
  }));

  // Respect persona visibility first
  const visibleForPersona = normalizedSkills.filter((s) => {
    const skillPersonas = s.personas && s.personas.length > 0 ? s.personas : ['global'];
    return skillPersonas.includes('global') || skillPersonas.includes(persona);
  });

  // Apply category filter, falling back to all visible skills if category slice is empty
  const categoryFiltered = visibleForPersona.filter((s) =>
    config.categories.includes(s.normalizedCategory)
  );
  const filteredSkills = categoryFiltered.length > 0 ? categoryFiltered : visibleForPersona;

  const groupedSkills: Record<string, NormalizedSkill[]> =
    config.groupBy === 'category'
      ? filteredSkills.reduce<Record<string, NormalizedSkill[]>>((acc, skill) => {
          const key = skill.normalizedCategory;
          if (!acc[key]) acc[key] = [];
          acc[key].push(skill);
          return acc;
        }, {})
      : { all: filteredSkills };

  return (
    <section
      id="skills"
      data-section="skills"
      className={cn(
        'relative border-b border-white/[0.08] py-24 px-6',
        isAdapting && 'opacity-75 transition-opacity duration-200',
        className
      )}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 border-b border-white/[0.06] pb-8">
          <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
            Capability Matrix
          </div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {config.title}
          </h2>
          <p className="mt-2 max-w-2xl text-base text-zinc-400">{config.subtitle}</p>
        </div>

        {filteredSkills.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No skills published yet
            </p>
          </div>
        ) : config.displayStyle === 'bars' ? (
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            {Object.entries(groupedSkills).map(([category, items]) => (
              <div
                key={category}
                className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6"
              >
                <h3 className="mb-5 font-mono text-xs uppercase tracking-wider text-zinc-400">
                  {CATEGORY_LABELS[category as SkillCategory] || category}
                </h3>
                <div className="space-y-4">
                  {items.map((skill) => (
                    <div key={skill.id || skill.name}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="font-medium text-zinc-200">{skill.name}</span>
                        <span className="font-mono text-xs text-zinc-400 tabular-nums">
                          {config.showYears && skill.years ? `${skill.years}y · ` : ''}
                          {config.showLevel ? `${skill.level}%` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full transition-[width] duration-500"
                          style={{
                            width: `${skill.level}%`,
                            backgroundColor: tokens.accentPrimary,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : config.displayStyle === 'tree' ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {Object.entries(groupedSkills).map(([category, items]) => (
              <div
                key={category}
                className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6"
              >
                <div className="mb-5 flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tokens.accentPrimary }}
                  />
                  <h3 className="font-display text-base font-semibold text-white">
                    {CATEGORY_LABELS[category as SkillCategory] || category}
                  </h3>
                </div>
                <ul className="space-y-3">
                  {items.map((skill) => (
                    <li
                      key={skill.id || skill.name}
                      className="flex items-center justify-between border-b border-white/[0.05] pb-2 text-sm last:border-0 last:pb-0"
                    >
                      <span className="text-zinc-200">{skill.name}</span>
                      {config.showYears && skill.years ? (
                        <span className="font-mono text-xs text-zinc-500 tabular-nums">
                          {skill.years}y
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : config.displayStyle === 'tags' ? (
          <div className="flex flex-wrap gap-2.5">
            {filteredSkills.map((skill) => (
              <span
                key={skill.id || skill.name}
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0c0d11] px-4 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-[var(--border-accent)]"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: tokens.accentPrimary }}
                />
                {skill.name}
              </span>
            ))}
          </div>
        ) : (
          <div className="space-y-10">
            {Object.entries(groupedSkills).map(([category, items]) => (
              <div key={category}>
                {config.groupBy === 'category' && (
                  <h3 className="mb-4 font-mono text-xs uppercase tracking-wider text-zinc-400">
                    {CATEGORY_LABELS[category as SkillCategory] || category}
                  </h3>
                )}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {items.map((skill) => (
                    <div
                      key={skill.id || skill.name}
                      className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4 transition-colors hover:border-white/[0.16]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-zinc-100 truncate">
                          {skill.name}
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: tokens.accentPrimary }}
                        />
                      </div>
                      {(config.showYears && skill.years) || config.showLevel ? (
                        <div className="mt-2 font-mono text-[11px] text-zinc-500 tabular-nums">
                          {config.showYears && skill.years ? `${skill.years} yrs` : ''}
                          {config.showYears && skill.years && config.showLevel ? ' · ' : ''}
                          {config.showLevel ? `${skill.level}%` : ''}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
