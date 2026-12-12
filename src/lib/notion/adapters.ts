import { BlockObjectRequest } from '@notionhq/client/build/src/api-endpoints';

const MAX_RICH_TEXT_LENGTH = 2000;

function toRichText(content: string) {
  return [{ type: 'text' as const, text: { content: content.slice(0, MAX_RICH_TEXT_LENGTH) } }];
}

/**
 * A lightweight adapter that parses basic Markdown strings into an array of
 * compatible Notion Block objects suitable for `notion.blocks.children.append`.
 *
 * Supports:
 * - Headings (H1, H2, H3)
 * - Lists (ul, ol)
 * - Code blocks
 * - Blockquotes
 * - Paragraphs
 */
export function markdownToNotionBlocks(markdown: string): BlockObjectRequest[] {
  if (!markdown) return [];

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockObjectRequest[] = [];

  let inCodeBlock = false;
  let currentCodeLanguage = 'plain text';
  let currentCodeContent: string[] = [];

  const flushCodeBlock = () => {
    blocks.push({
      object: 'block',
      type: 'code',
      code: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        language: (currentCodeLanguage as any) || 'plain text',
        rich_text: toRichText(currentCodeContent.join('\n')),
      },
    });
    inCodeBlock = false;
    currentCodeContent = [];
    currentCodeLanguage = 'plain text';
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    // Code block toggles
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        flushCodeBlock();
      } else {
        inCodeBlock = true;
        const lang = line.slice(3).trim();
        currentCodeLanguage = lang || 'plain text';
      }
      continue;
    }

    if (inCodeBlock) {
      currentCodeContent.push(rawLine); // Keep original indentation inside code blocks
      continue;
    }

    if (!line) {
      continue;
    }

    // Headings
    if (line.startsWith('# ')) {
      blocks.push({
        object: 'block',
        type: 'heading_1',
        heading_1: { rich_text: toRichText(line.slice(2).trim()) },
      });
    } else if (line.startsWith('## ')) {
      blocks.push({
        object: 'block',
        type: 'heading_2',
        heading_2: { rich_text: toRichText(line.slice(3).trim()) },
      });
    } else if (line.startsWith('### ')) {
      blocks.push({
        object: 'block',
        type: 'heading_3',
        heading_3: { rich_text: toRichText(line.slice(4).trim()) },
      });
    }
    // Unordered List
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: { rich_text: toRichText(line.slice(2).trim()) },
      });
    }
    // Ordered List
    else if (/^\d+\.\s/.test(line)) {
      blocks.push({
        object: 'block',
        type: 'numbered_list_item',
        numbered_list_item: { rich_text: toRichText(line.replace(/^\d+\.\s/, '').trim()) },
      });
    }
    // Blockquote
    else if (line.startsWith('> ')) {
      blocks.push({
        object: 'block',
        type: 'quote',
        quote: { rich_text: toRichText(line.slice(2).trim()) },
      });
    }
    // Default Paragraph fallback
    else {
      blocks.push({
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: toRichText(line) },
      });
    }
  }

  if (inCodeBlock) {
    flushCodeBlock();
  }

  return blocks;
}
