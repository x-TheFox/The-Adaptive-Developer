'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';

const MermaidDiagram = dynamic(
  () => import('@/components/ui/MermaidDiagram').then((mod) => mod.MermaidDiagram),
  {
    ssr: false,
    loading: () => (
      <div className="my-4 rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4 font-mono text-xs text-zinc-500">
        Loading diagram…
      </div>
    ),
  }
);

interface MarkdownRendererProps {
  content: string;
  className?: string;
  compact?: boolean;
}

export function sanitizeContent(input: string) {
  if (!input) return input;

  function replaceAngleBrackets(s: string) {
    return s
      .replace(/\\u003c/g, '\\lt')
      .replace(/\\u003e/g, '\\gt')
      .replace(/&lt;|&#60;|&#x3c;/gi, '\\lt')
      .replace(/&gt;|&#62;|&#x3e;/gi, '\\gt')
      .replace(/</g, '\\lt')
      .replace(/>/g, '\\gt');
  }

  const mathFixed = input.replace(/(\${1,2})([\s\S]*?)\1/gm, (_match, delim, body) => {
    const fixedBody = replaceAngleBrackets(body);
    return `${delim}${fixedBody}${delim}`;
  });

  const headingFixed = mathFixed.replace(/(^|\n)(#{1,6}\s[^\n]*?)\\\./g, '$1$2.');

  return headingFixed;
}

export function MarkdownRenderer({
  content,
  className,
  compact = false,
}: MarkdownRendererProps) {
  const safeContent = sanitizeContent(content);

  return (
    <div
      className={cn(
        'markdown-content',
        compact ? 'prose-sm' : 'prose prose-lg',
        'prose-invert max-w-none',
        'prose-headings:font-display prose-headings:text-zinc-100 prose-headings:font-semibold',
        'prose-p:text-zinc-300 prose-p:leading-relaxed',
        'prose-strong:text-white prose-strong:font-semibold',
        'prose-em:text-zinc-200 prose-em:italic',
        'prose-hr:border-white/[0.08]',
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeKatex,
          rehypeHighlight,
          rehypeSlug,
          [rehypeAutolinkHeadings, { behavior: 'wrap' }],
        ]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-100">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-100">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-xl font-semibold text-zinc-100">
              {children}
            </h3>
          ),
          pre: ({ children }) => (
            <pre className="relative overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4">
              {children}
            </pre>
          ),
          code: ({ className: codeClassName, children }) => {
            const isInline = !codeClassName;
            if (isInline) {
              return (
                <code className="rounded border border-white/[0.08] bg-[#12141b] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--accent-secondary)]">
                  {children}
                </code>
              );
            }
            const match = /language-(\w+)/.exec(codeClassName || '');
            const lang = match?.[1];
            const codeText = String(children).replace(/\n$/, '');
            if (lang === 'mermaid') {
              return <MermaidDiagram chart={codeText} />;
            }
            return (
              <code className={cn(codeClassName, 'font-mono text-sm')}>
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="rounded-r-lg border-l-2 border-[var(--accent-primary)] bg-[#0c0d11] py-2 pl-4 italic text-zinc-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-white/[0.08] bg-[#0c0d11] px-4 py-2.5 text-left text-xs font-mono uppercase tracking-wider text-zinc-300">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-white/[0.06] px-4 py-2.5 text-sm text-zinc-300">
              {children}
            </td>
          ),
          a: ({ children, href }) => (
            <a
              href={href}
              className="text-[var(--accent-secondary)] underline decoration-[var(--border-accent)] underline-offset-4 transition-colors hover:text-white"
              target={href?.startsWith('http') ? '_blank' : undefined}
              rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="list-inside list-disc space-y-1.5 marker:text-[var(--accent-primary)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-inside list-decimal space-y-1.5 marker:text-[var(--accent-primary)]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="text-zinc-300">{children}</li>,
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </div>
  );
}
