// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { ParsedBlock } from '@/lib/notion/blocks';
import { NotionRenderer } from './NotionRenderer';

vi.mock('@/components/ui/MermaidDiagram', () => ({
  MermaidDiagram: ({ chart }: { chart: string }) => <div data-testid="mermaid">{chart}</div>,
}));

vi.mock('@/components/ui/LaTeX', () => ({
  LaTeXBlock: ({ formula }: { formula: string }) => <div data-testid="latex">{formula}</div>,
  LaTeXInline: ({ formula }: { formula: string }) => <span data-testid="latex-inline">{formula}</span>,
}));

describe('NotionRenderer', () => {
  it('renders mermaid blocks', async () => {
    const blocks: ParsedBlock[] = [{ id: 'm1', type: 'mermaid', content: 'graph TD\nA-->B' }];
    render(<NotionRenderer blocks={blocks} />);
    const el = await screen.findByTestId('mermaid');
    expect(el).toBeDefined();
    expect(el.textContent).toContain('graph TD');
  });

  it('renders equation blocks via LaTeXBlock', async () => {
    const blocks: ParsedBlock[] = [{ id: 'e1', type: 'equation', content: 'x^2' }];
    render(<NotionRenderer blocks={blocks} />);
    const el = await screen.findByTestId('latex');
    expect(el).toBeDefined();
    expect(el.textContent).toBe('x^2');
  });
});
