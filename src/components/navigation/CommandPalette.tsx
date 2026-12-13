'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  Briefcase,
  Cpu,
  FileText,
  FolderOpen,
  Home,
  MessageSquare,
  Radio,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
  Grid3X3,
} from 'lucide-react';
import {
  PERSONA_CONFIGS,
  PERSONA_TYPES,
  type PersonaType,
} from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import { playFoley, unlockAudio } from '@/lib/audio/foley';

const ROUTE_ITEMS = [
  { label: 'Home Overview', href: '/', icon: Home, keywords: ['home', 'landing'] },
  { label: 'Projects Archive', href: '/projects', icon: FolderOpen, keywords: ['work', 'demos'] },
  { label: 'Case Studies', href: '/case-studies', icon: FileText, keywords: ['design', 'research'] },
  { label: 'Architecture', href: '/architecture', icon: Cpu, keywords: ['system', 'diagrams'] },
  { label: 'Now Log', href: '/now', icon: Radio, keywords: ['current', 'focus'] },
  { label: 'Project Intake', href: '/intake', icon: Briefcase, keywords: ['contact', 'hire'] },
  { label: 'Admin Studio', href: '/admin', icon: Settings, keywords: ['cms', 'dashboard'] },
] as const;

const SECTION_ITEMS = [
  { id: 'hero', label: 'Hero', keywords: ['top', 'intro'] },
  { id: 'experience', label: 'Experience Timeline', keywords: ['career', 'history', 'roles'] },
  { id: 'projects', label: 'Featured Projects', keywords: ['work', 'webgl'] },
  { id: 'architecture', label: 'System Architecture', keywords: ['flythrough', 'topology'] },
  { id: 'case-studies', label: 'Case Studies Preview', keywords: ['design', 'pdf'] },
  { id: 'skills', label: 'Technical Skills', keywords: ['stack', 'capabilities'] },
  { id: 'about', label: 'About & Profile', keywords: ['bio', 'location'] },
  { id: 'certificates', label: 'Certifications', keywords: ['credentials'] },
  { id: 'contact', label: 'Contact & Links', keywords: ['email', 'reach out'] },
] as const;

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const { persona, manualPersona, setManualPersona } = usePersona();

  const open = useExperienceStore((s) => s.commandPaletteOpen);
  const setOpen = useExperienceStore((s) => s.setCommandPaletteOpen);
  const quality = useExperienceStore((s) => s.quality);
  const setQuality = useExperienceStore((s) => s.setQuality);
  const soundEnabled = useExperienceStore((s) => s.soundEnabled);
  const toggleSound = useExperienceStore((s) => s.toggleSound);
  const voxelSnap = useExperienceStore((s) => s.telemetry.voxelSnap);
  const setVoxelSnap = useExperienceStore((s) => s.setVoxelSnap);
  const triggerShockwave = useExperienceStore((s) => s.triggerShockwave);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const nextOpen = !useExperienceStore.getState().commandPaletteOpen;
        if (nextOpen) {
          playFoley('palette-open');
        }
        useExperienceStore.getState().setCommandPaletteOpen(nextOpen);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeWithSelect = () => {
    playFoley('palette-select');
    setOpen(false);
  };

  const navigateRoute = (href: string) => {
    closeWithSelect();
    router.push(href);
  };

  const navigateSection = (id: string) => {
    closeWithSelect();
    if (pathname === '/') {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    router.push(`/#${id}`);
  };

  const handleSelectPersona = (next: PersonaType | 'auto') => {
    unlockAudio();
    playFoley('persona-shift');
    setManualPersona(next);
    setOpen(false);
  };

  const handleToggleQuality = () => {
    setQuality(quality === 'high' ? 'low' : 'high');
    closeWithSelect();
  };

  const handleToggleAudio = () => {
    const nextEnabled = !soundEnabled;
    toggleSound();
    if (nextEnabled) {
      unlockAudio();
      playFoley('palette-select');
    }
    setOpen(false);
  };

  const handleOpenChat = () => {
    closeWithSelect();
    window.dispatchEvent(new CustomEvent('open-chat'));
    const chatButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Open chat"]'
    );
    if (chatButton) {
      chatButton.click();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-[16vh] z-50 w-[min(92vw,36rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0c0d11]/95 shadow-2xl shadow-black/80 outline-none">
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <Dialog.Description className="sr-only">
            Search routes, homepage sections, persona perspectives, and system controls.
          </Dialog.Description>

          <Command
            label="Command palette"
            className="flex flex-col text-zinc-200"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
              <Search className="h-4 w-4 text-zinc-500 shrink-0" aria-hidden="true" />
              <Command.Input
                placeholder="Jump to route, section, persona, or setting…"
                className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <kbd className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                ESC
              </kbd>
            </div>

            <Command.List className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
              <Command.Empty className="py-8 text-center font-mono text-xs text-zinc-500">
                No matching commands found.
              </Command.Empty>

              <Command.Group
                heading="Routes"
                className="px-1 py-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-500"
              >
                {ROUTE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.href}
                      value={`${item.label} ${item.href}`}
                      keywords={[...item.keywords]}
                      onSelect={() => navigateRoute(item.href)}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        {item.href}
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />

              <Command.Group
                heading="Sections"
                className="px-1 py-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-500"
              >
                {SECTION_ITEMS.map((sec) => (
                  <Command.Item
                    key={sec.id}
                    value={`${sec.label} #${sec.id}`}
                    keywords={[...sec.keywords]}
                    onSelect={() => navigateSection(sec.id)}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                  >
                    <span>{sec.label}</span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      #{sec.id}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />

              <Command.Group
                heading="Persona Perspective"
                className="px-1 py-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-500"
              >
                <Command.Item
                  value="Auto AI Adaptive Persona"
                  onSelect={() => handleSelectPersona('auto')}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--accent-primary)' }}
                      aria-hidden="true"
                    />
                    <span>Auto (AI Adaptive)</span>
                  </span>
                  {manualPersona === 'auto' && (
                    <span className="font-mono text-[10px] text-zinc-400">ACTIVE</span>
                  )}
                </Command.Item>

                {PERSONA_TYPES.map((type) => {
                  const cfg = PERSONA_CONFIGS[type];
                  const active = manualPersona === type;
                  return (
                    <Command.Item
                      key={type}
                      value={`Switch persona ${cfg.name} ${type}`}
                      onSelect={() => handleSelectPersona(type)}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: cfg.tokens.accentPrimary }}
                        />
                        <span>{cfg.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {active ? 'LOCKED' : cfg.webglGeometry}
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />

              <Command.Group
                heading="Experience Controls"
                className="px-1 py-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-500"
              >
                <Command.Item
                  value="Toggle Quality High Low Graphics WebGL"
                  onSelect={handleToggleQuality}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                    <span>Toggle Graphics Quality</span>
                  </span>
                  <span className="font-mono text-[11px] uppercase text-zinc-400">
                    {quality}
                  </span>
                </Command.Item>

                <Command.Item
                  value="Toggle Procedural Audio Sound Foley"
                  onSelect={handleToggleAudio}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    {soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                    )}
                    <span>Toggle Procedural Audio</span>
                  </span>
                  <span className="font-mono text-[11px] uppercase text-zinc-400">
                    {soundEnabled ? 'On' : 'Off'}
                  </span>
                </Command.Item>

                <Command.Item
                  value="Open AI Assistant Chat"
                  onSelect={handleOpenChat}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <MessageSquare className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                    <span>Open AI Assistant Chat</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">Ask</span>
                </Command.Item>

                {persona === 'gamer' && (
                  <>
                    <Command.Item
                      value="Toggle Voxel Snap Grid Shader"
                      onSelect={() => {
                        setVoxelSnap(!voxelSnap);
                        playFoley('voxel-snap');
                        setOpen(false);
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                    >
                      <span className="flex items-center gap-2.5">
                        <Grid3X3 className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                        <span>Toggle Voxel Snap</span>
                      </span>
                      <span className="font-mono text-[11px] uppercase text-zinc-400">
                        {voxelSnap ? 'On' : 'Off'}
                      </span>
                    </Command.Item>

                    <Command.Item
                      value="Trigger Shockwave Pulse Playground"
                      onSelect={() => {
                        triggerShockwave({ x: 0, y: 0 });
                        playFoley('shockwave');
                        setOpen(false);
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 aria-selected:bg-white/[0.08] aria-selected:text-white"
                    >
                      <span className="flex items-center gap-2.5">
                        <Zap className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                        <span>Trigger Shockwave Pulse</span>
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500">Pulse</span>
                    </Command.Item>
                  </>
                )}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
