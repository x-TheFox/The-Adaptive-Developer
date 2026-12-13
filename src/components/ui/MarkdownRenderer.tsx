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
  /** Render markdown cleanly inside compact card excerpts, subtitles, and list items without block margins. */
  inline?: boolean;
  /** Disable nested `<a>` anchors when rendered inside an outer `<Link>` card. */
  disableLinks?: boolean;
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
  inline = false,
  disableLinks = false,
}: MarkdownRendererProps) {
  const safeContent = sanitizeContent(content);
  const Wrapper = inline ? 'div' : 'div';

  return (
    <Wrapper
      className={cn(
        'markdown-content max-w-none',
        !inline && (compact ? 'text-sm leading-relaxed' : 'text-base leading-relaxed'),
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
          p: ({ children }) =>
            inline ? (
              <span className="inline [&:not(:last-child)]:after:content-['_']">{children}</span>
            ) : (
              <p
                className={cn(
                  'leading-relaxed text-zinc-300 last:mb-0',
                  compact ? 'mb-3' : 'mb-4'
                )}
              >
                {children}
              </p>
            ),
          h1: ({ children }) => (
            <h1 className="mt-6 first:mt-0 mb-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-6 first:mt-0 mb-2.5 font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-5 first:mt-0 mb-2 font-display text-lg sm:text-xl font-semibold text-zinc-100">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-4 first:mt-0 mb-1.5 font-display text-base font-semibold text-zinc-100">
              {children}
            </h4>
          ),
          h5: ({ children }) => (
            <h5 className="mt-3 first:mt-0 mb-1 font-display text-sm font-semibold text-zinc-200">
              {children}
            </h5>
          ),
          h6: ({ children }) => (
            <h6 className="mt-3 first:mt-0 mb-1 font-mono text-xs uppercase tracking-wider text-zinc-300">
              {children}
            </h6>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-zinc-200">{children}</em>,
          del: ({ children }) => <del className="line-through text-zinc-500">{children}</del>,
          hr: () => <hr className="my-6 border-white/[0.08]" />,
          pre: ({ children }) => (
            <pre className="relative my-4 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4">
              {children}
            </pre>
          ),
          code: ({ className: codeClassName, children }) => {
            const isInlineCode = !codeClassName;
            if (isInlineCode) {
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
            <blockquote className="my-4 rounded-r-lg border-l-2 border-[var(--accent-primary)] bg-[#0c0d11] py-2 pl-4 pr-3 italic text-zinc-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full text-left">{children}</table>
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
          a: ({ children, href }) =>
            disableLinks ? (
              <span className="text-[var(--accent-secondary)] underline decoration-[var(--border-accent)] underline-offset-4">
                {children}
              </span>
            ) : (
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
            <ul className="my-4 list-inside list-disc space-y-1.5 text-zinc-300 marker:text-[var(--accent-primary)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-4 list-inside list-decimal space-y-1.5 text-zinc-300 marker:text-[var(--accent-primary)]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="text-zinc-300">{children}</li>,
          img: ({ src, alt }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={typeof src === 'string' ? src : undefined}
              alt={alt || ''}
              className="my-4 max-w-full rounded-xl border border-white/[0.08]"
            />
          ),
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </Wrapper>
  );
}
