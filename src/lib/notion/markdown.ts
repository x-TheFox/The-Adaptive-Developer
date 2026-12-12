import type { ParsedBlock } from './blocks';

/**
 * Parse markdown content into ParsedBlock format for NotionRenderer.
 * Shared across case studies, architecture docs, projects, and now pages.
 */
export function parseMarkdownToBlocks(markdown: string): ParsedBlock[] {
  if (!markdown) return [];

  const blocks: ParsedBlock[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let blockId = 0;

  const nextId = () => `md-${blockId++}`;

  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      blocks.push({
        id: nextId(),
        type: 'heading_3',
        content: line.slice(4).trim(),
      });
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push({
        id: nextId(),
        type: 'heading_2',
        content: line.slice(3).trim(),
      });
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      blocks.push({
        id: nextId(),
        type: 'heading_1',
        content: line.slice(2).trim(),
      });
      i++;
      continue;
    }

    // Block-level LaTeX equations ($$...$$)
    if (line.trim().startsWith('$$')) {
      if (line.trim().endsWith('$$') && line.trim().length > 4) {
        let formula = line.trim().slice(2, -2).trim();
        formula = formula.replace(/</g, '\\lt').replace(/>/g, '\\gt');
        blocks.push({
          id: nextId(),
          type: 'equation',
          content: formula,
        });
        i++;
        continue;
      }

      const equationLines: string[] = [];
      const firstLine = line.trim().slice(2).trim();
      if (firstLine) equationLines.push(firstLine);
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        equationLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const lastLine = lines[i].trim();
        if (lastLine !== '$$') {
          equationLines.push(lastLine.slice(0, -2).trim());
        }
      }
      blocks.push({
        id: nextId(),
        type: 'equation',
        content: equationLines.join('\n').trim(),
      });
      i++;
      continue;
    }

    // Tables - detect by | at start and alignment row
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].match(/^\|[\s\-:]+\|/)) {
      const tableRows: string[][] = [];
      const headerCells = line.split('|').slice(1, -1).map((c) => c.trim());
      tableRows.push(headerCells);
      i += 2; // Skip header + alignment row
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].split('|').slice(1, -1).map((c) => c.trim());
        tableRows.push(cells);
        i++;
      }
      blocks.push({
        id: nextId(),
        type: 'table',
        content: JSON.stringify(tableRows),
        metadata: {
          hasHeader: true,
          columns: headerCells.length,
        },
      });
      continue;
    }

    // Bulleted list items
    if (line.match(/^[\-\*]\s/)) {
      blocks.push({
        id: nextId(),
        type: 'bulleted_list_item',
        content: line.slice(2).trim(),
      });
      i++;
      continue;
    }

    // Numbered list items
    if (line.match(/^\d+\.\s/)) {
      const content = line.replace(/^\d+\.\s/, '').trim();
      blocks.push({
        id: nextId(),
        type: 'numbered_list_item',
        content,
      });
      i++;
      continue;
    }

    // Code blocks (including mermaid diagrams)
    if (line.startsWith('```')) {
      const language = line.slice(3).trim() || 'plain';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }

      if (language.toLowerCase() === 'mermaid') {
        blocks.push({
          id: nextId(),
          type: 'mermaid',
          content: codeLines.join('\n'),
        });
      } else {
        blocks.push({
          id: nextId(),
          type: 'code',
          content: codeLines.join('\n'),
          metadata: { language },
        });
      }
      i++; // Skip closing ```
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      blocks.push({
        id: nextId(),
        type: 'quote',
        content: line.slice(2).trim(),
      });
      i++;
      continue;
    }

    // Divider
    if (line.match(/^[\-\*\_]{3,}$/)) {
      blocks.push({
        id: nextId(),
        type: 'divider',
        content: '',
      });
      i++;
      continue;
    }

    // Regular paragraph - collect consecutive non-empty, non-special lines
    const paragraphLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('#') &&
      !lines[i].match(/^[\-\*]\s/) &&
      !lines[i].match(/^\d+\.\s/) &&
      !lines[i].startsWith('```') &&
      !lines[i].startsWith('> ') &&
      !lines[i].match(/^[\-\*\_]{3,}$/) &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('$$')
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }

    blocks.push({
      id: nextId(),
      type: 'paragraph',
      content: paragraphLines.join('\n'),
    });
  }

  return blocks;
}
