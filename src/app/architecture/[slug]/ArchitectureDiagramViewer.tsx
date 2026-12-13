'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';

const PdfViewer = dynamic(
  () => import('@/components/ui/PdfViewer').then((mod) => mod.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#0c0d11]">
        <div className="animate-pulse font-mono text-xs text-zinc-500">
          Loading diagram viewer…
        </div>
      </div>
    ),
  }
);

interface ArchitectureDiagramViewerProps {
  diagramUrl: string;
  title: string;
}

export function ArchitectureDiagramViewer({
  diagramUrl,
  title,
}: ArchitectureDiagramViewerProps) {
  const isPdf =
    diagramUrl.toLowerCase().endsWith('.pdf') ||
    diagramUrl.includes('/f/') ||
    diagramUrl.includes('uploadthing');

  if (isPdf) {
    return <PdfViewer url={diagramUrl} title={title} embedded />;
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11]">
      <div className="relative aspect-video">
        <Image
          src={diagramUrl}
          alt={`${title} diagram`}
          fill
          unoptimized
          className="object-contain"
        />
      </div>
    </div>
  );
}
