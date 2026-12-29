// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MarkdownRenderer } from './MarkdownRenderer';

vi.mock('@/components/ui/MermaidDiagram', () => ({
  MermaidDiagram: ({ chart }: { chart: string }) => <div data-testid="mermaid">{chart}</div>,
}));

describe('MarkdownRenderer', () => {
  it('renders mermaid fenced blocks as MermaidDiagram', async () => {
    render(<MarkdownRenderer content={`\`\`\`mermaid
graph TD
A-->B
\`\`\``} />);
    const el = await screen.findByTestId('mermaid');
    expect(el).toBeDefined();
    expect(el.textContent).toContain('graph TD');
  });

  it('renders block math with KaTeX', () => {
    const { container } = render(<MarkdownRenderer content={'$$E=mc^2$$'} />);
    const katex = container.querySelector('.katex');
    expect(katex).toBeTruthy();
  });

  it('renders headings, bold, lists, inline code, links, and inline disableLinks mode', () => {
    const { container } = render(
      <MarkdownRenderer
        content={`### Architecture Overview\n\nBuilt with **Next.js** and \`TypeScript\` — see [docs](https://samadrian.pro).\n\n- Zero downtime\n- Strict contracts`}
      />
    );

    expect(container.querySelector('h3')?.textContent).toContain('Architecture Overview');
    expect(container.querySelector('strong')?.textContent).toBe('Next.js');
    expect(container.querySelector('code')?.textContent).toBe('TypeScript');
    // headings carry their own #anchor link, so look past those
    expect(container.querySelector('p a')?.getAttribute('href')).toBe('https://samadrian.pro');
    expect(container.querySelectorAll('li')).toHaveLength(2);

    const { container: inlineContainer } = render(
      <MarkdownRenderer
        content={'Check **inline** [summary](https://samadrian.pro)'}
        inline
        disableLinks
      />
    );
    expect(inlineContainer.querySelector('p')).toBeNull();
    expect(inlineContainer.querySelector('a')).toBeNull();
    expect(inlineContainer.querySelector('strong')?.textContent).toBe('inline');
    expect(inlineContainer.textContent).toContain('summary');
  });
});
