'use client';

import { ExternalLink } from 'lucide-react';

export function DiagramLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400 transition-colors hover:text-white"
    >
      <ExternalLink className="h-3 w-3" aria-hidden="true" />
      <span>Diagram</span>
    </a>
  );
}
