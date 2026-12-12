import { describe, it, expect } from 'vitest';
import { markdownToNotionBlocks } from './adapters';
import { parseMarkdownToBlocks } from './markdown';

describe('markdownToNotionBlocks', () => {
  it('splits real newlines and parses headings, lists, quotes, and code blocks', () => {
    const md = [
      '# Objective',
      '## Architecture',
      '### Details',
      '- Bullet one',
      '* Bullet two',
      '1. Step one',
      '2. Step two',
      '> Important note',
      '```ts',
      'const x = 1;',
      'const y = 2;',
      '```',
      'Final paragraph line.',
    ].join('\n');

    const blocks = markdownToNotionBlocks(md);
    expect(blocks.map((b) => (b as { type: string }).type)).toEqual([
      'heading_1',
      'heading_2',
      'heading_3',
      'bulleted_list_item',
      'bulleted_list_item',
      'numbered_list_item',
      'numbered_list_item',
      'quote',
      'code',
      'paragraph',
    ]);

    const numbered = blocks[5] as { numbered_list_item: { rich_text: Array<{ text: { content: string } }> } };
    expect(numbered.numbered_list_item.rich_text[0].text.content).toBe('Step one');

    const code = blocks[8] as { code: { language: string; rich_text: Array<{ text: { content: string } }> } };
    expect(code.code.language).toBe('ts');
    expect(code.code.rich_text[0].text.content).toBe('const x = 1;\nconst y = 2;');
  });
});

describe('parseMarkdownToBlocks', () => {
  it('parses markdown headings, tables, mermaid diagrams, lists, and equations', () => {
    const md = [
      '# Title',
      '',
      '1. First item',
      '- Bullet item',
      '',
      '| Col A | Col B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      '```mermaid',
      'graph LR',
      'A-->B',
      '```',
      '',
      '$$E = mc^2$$',
    ].join('\n');

    const blocks = parseMarkdownToBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading_1',
      'numbered_list_item',
      'bulleted_list_item',
      'table',
      'mermaid',
      'equation',
    ]);
    expect(blocks[3].metadata?.columns).toBe(2);
    expect(blocks[4].content).toBe('graph LR\nA-->B');
    expect(blocks[5].content).toBe('E = mc^2');
  });
});
