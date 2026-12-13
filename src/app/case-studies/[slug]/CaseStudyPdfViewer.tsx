'use client';

import dynamic from 'next/dynamic';

const PdfViewer = dynamic(
  () => import('@/components/ui/PdfViewer').then((mod) => mod.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#0c0d11]">
        <div className="animate-pulse font-mono text-xs text-zinc-500">
          Loading PDF viewer…
        </div>
      </div>
    ),
  }
);

interface CaseStudyPdfViewerProps {
  url: string;
  title: string;
}

export function CaseStudyPdfViewer({ url, title }: CaseStudyPdfViewerProps) {
  return <PdfViewer url={url} title={title} embedded />;
}
