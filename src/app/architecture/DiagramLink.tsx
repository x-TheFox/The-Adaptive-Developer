'use client';

import { ExternalLink } from 'lucide-react';

export function DiagramLink({ url }: { url: string }) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400 transition-colors hover:text-white cursor-pointer"
    >
      <ExternalLink className="h-3 w-3" aria-hidden="true" />
      <span>Diagram</span>
    </button>
  );
}
