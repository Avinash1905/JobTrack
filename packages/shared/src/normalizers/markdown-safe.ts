const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeHref(rawHref: string): string {
  const trimmed = rawHref.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (SAFE_PROTOCOLS.includes(parsed.protocol.toLowerCase())) {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

function renderInlineMarkdown(text: string): string {
  const escaped = escapeHtml(text);

  // Protect inline code spans first so formatting rules don't run inside them.
  const codeSegments: string[] = [];
  const withPlaceholders = escaped.replaceAll(/`([^`]+)`/g, (_match, code: string) => {
    const idx = codeSegments.length;
    codeSegments.push(`<code>${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  const formatted = withPlaceholders
    .replaceAll(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
      const safe = escapeHtml(sanitizeHref(url.replaceAll('&amp;', '&')));
      return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    })
    .replaceAll(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replaceAll(/__([^_]+)__/g, '<strong>$1</strong>')
    .replaceAll(/~~([^~]+)~~/g, '<del>$1</del>')
    .replaceAll(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    .replaceAll(/(?<!_)_([^_]+)_(?!_)/g, '<em>$1</em>');

  return formatted.replaceAll(/\u0000CODE(\d+)\u0000/g, (_m, idxStr: string) => {
    return codeSegments[Number(idxStr)] ?? '';
  });
}

export function renderSafeMarkdownToHtml(markdown: string): string {
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  const html: string[] = [];

  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const closeList = (): void => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      closeList();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim().replaceAll(/[^a-zA-Z0-9_-]/g, '');
        codeLines = [];
      } else {
        const langAttr = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : '';
        html.push(`<pre><code${langAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCodeBlock = false;
        codeLang = '';
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (!trimmed) {
      closeList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1]!.length;
      html.push(`<h${level}>${renderInlineMarkdown(headingMatch[2]!)}</h${level}>`);
      continue;
    }

    if (/^([-*_]){3,}$/.test(trimmed)) {
      closeList();
      html.push('<hr />');
      continue;
    }

    if (trimmed.startsWith('> ')) {
      closeList();
      html.push(`<blockquote><p>${renderInlineMarkdown(trimmed.slice(2))}</p></blockquote>`);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*+]\s+(.*)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        html.push('<ul>');
      }
      html.push(`<li>${renderInlineMarkdown(ulMatch[1]!)}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        html.push('<ol>');
      }
      html.push(`<li>${renderInlineMarkdown(olMatch[1]!)}</li>`);
      continue;
    }

    closeList();
    html.push(`<p>${renderInlineMarkdown(trimmed)}</p>`);
  }

  closeList();
  if (inCodeBlock) {
    html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  return html.join('\n');
}

export function stripMarkdownToPlainText(markdown: string): string {
  return markdown
    .replaceAll(/```[\s\S]*?```/g, ' ')
    .replaceAll(/`([^`]+)`/g, '$1')
    .replaceAll(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replaceAll(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replaceAll(/^[#>\-*+\d.]+\s+/gm, '')
    .replaceAll(/[*_~]+/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

export interface MarkdownHeading {
  level: number;
  text: string;
  slug: string;
}

export function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const match = line.trim().match(/^(#{1,6})\s+(.*)$/);
    if (!match) continue;
    const text = stripMarkdownToPlainText(match[2]!);
    const slug = text
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/^-|-$/g, '');
    headings.push({
      level: match[1]!.length,
      text,
      slug,
    });
  }
  return headings;
}

export function estimateReadingTimeMinutes(textOrMarkdown: string, wordsPerMinute = 220): number {
  const plain = stripMarkdownToPlainText(textOrMarkdown);
  if (!plain) return 0;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / Math.max(80, wordsPerMinute)));
}
