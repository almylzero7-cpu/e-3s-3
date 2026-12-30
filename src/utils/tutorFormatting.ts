export type InlineSegment =
  | { kind: 'text'; value: string }
  | { kind: 'strong'; value: string }
  | { kind: 'em'; value: string }
  | { kind: 'code'; value: string };

export type MessageBlock =
  | { kind: 'paragraph'; segments: InlineSegment[] }
  | { kind: 'ul'; items: InlineSegment[][] }
  | { kind: 'ol'; items: { num: string; segments: InlineSegment[] }[] }
  | { kind: 'spacer' };

/**
 * Safely parses inline **bold** and `code` tokens into plain React-renderable segments.
 * Never outputs raw HTML.
 */
export function parseInlineSegments(text: string): InlineSegment[] {
  const result: InlineSegment[] = [];
  const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      result.push({ kind: 'strong', value: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      result.push({ kind: 'em', value: token.slice(1, -1) });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      result.push({ kind: 'code', value: token.slice(1, -1) });
    } else {
      result.push({ kind: 'text', value: token });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    result.push({ kind: 'text', value: text.slice(lastIndex) });
  }
  return result.length > 0 ? result : [{ kind: 'text', value: text }];
}

/**
 * Safely parses plain/lightweight-markdown AI replies into structured blocks
 * (paragraphs, unordered lists, ordered lists) for crisp ChatGPT/Gemini typography.
 */
export function parseMessageBlocks(content: string): MessageBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MessageBlock[] = [];
  let currentUl: InlineSegment[][] | null = null;
  let currentOl: { num: string; segments: InlineSegment[] }[] | null = null;

  const flushLists = () => {
    if (currentUl && currentUl.length > 0) {
      blocks.push({ kind: 'ul', items: currentUl });
      currentUl = null;
    }
    if (currentOl && currentOl.length > 0) {
      blocks.push({ kind: 'ol', items: currentOl });
      currentOl = null;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushLists();
      if (blocks.length > 0 && blocks[blocks.length - 1]?.kind !== 'spacer') {
        blocks.push({ kind: 'spacer' });
      }
      continue;
    }

    // Strip leading markdown headings (###) cleanly into bold paragraph lines
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushLists();
      blocks.push({
        kind: 'paragraph',
        segments: [{ kind: 'strong', value: headingMatch[1] }],
      });
      continue;
    }

    // Bullet item (- item, * item, • item)
    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (currentOl) flushLists();
      if (!currentUl) currentUl = [];
      currentUl.push(parseInlineSegments(ulMatch[1]));
      continue;
    }

    // Numbered item (1. item or 1) item)
    const olMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
    if (olMatch) {
      if (currentUl) flushLists();
      if (!currentOl) currentOl = [];
      currentOl.push({ num: olMatch[1], segments: parseInlineSegments(olMatch[2]) });
      continue;
    }

    flushLists();
    blocks.push({ kind: 'paragraph', segments: parseInlineSegments(trimmed) });
  }

  flushLists();
  while (blocks.length > 0 && blocks[blocks.length - 1]?.kind === 'spacer') {
    blocks.pop();
  }
  return blocks;
}

/**
 * Finds the user prompt that immediately preceded the given assistant message index
 * so the "regenerate" button can cleanly retry that exact turn.
 */
export function findPreviousUserPrompt(
  messages: { role: string; content: string }[],
  assistantIndex: number
): string | null {
  for (let i = assistantIndex - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'user' && messages[i]?.content.trim()) {
      return messages[i].content.trim();
    }
  }
  return null;
}
