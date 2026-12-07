import { z } from 'zod';

export const SortDirectionSchema = z.enum(['asc', 'desc']).default('desc');
export type SortDirection = z.infer<typeof SortDirectionSchema>;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().min(1).max(64).optional(),
  sortDir: SortDirectionSchema.optional(),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export interface NormalizedListQuery {
  page: number;
  pageSize: number;
  offset: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
}

export function normalizeListQuery(
  raw: Partial<PaginationQuery>,
  allowedSortFields: readonly string[],
  defaultSortField = 'created_at'
): NormalizedListQuery {
  const parsed = PaginationQuerySchema.parse(raw);
  const sortBy =
    parsed.sortBy && allowedSortFields.includes(parsed.sortBy)
      ? parsed.sortBy
      : defaultSortField;
  const sortDir = parsed.sortDir ?? 'desc';
  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    offset: (parsed.page - 1) * parsed.pageSize,
    sortBy,
    sortDir,
  };
}

export type BooleanExprNode =
  | { type: 'term'; value: string; exact: boolean }
  | { type: 'not'; child: BooleanExprNode }
  | { type: 'and'; left: BooleanExprNode; right: BooleanExprNode }
  | { type: 'or'; left: BooleanExprNode; right: BooleanExprNode };

interface Token {
  kind: 'LPAREN' | 'RPAREN' | 'AND' | 'OR' | 'NOT' | 'TERM';
  value: string;
  exact: boolean;
}

export function tokenizeBooleanQuery(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'LPAREN', value: '(', exact: false });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'RPAREN', value: ')', exact: false });
      i += 1;
      continue;
    }
    if (ch === '"') {
      i += 1;
      let phrase = '';
      while (i < len && input[i] !== '"') {
        phrase += input[i];
        i += 1;
      }
      if (i < len && input[i] === '"') i += 1;
      const trimmed = phrase.trim().toLowerCase();
      if (trimmed.length > 0) {
        tokens.push({ kind: 'TERM', value: trimmed, exact: true });
      }
      continue;
    }
    let word = '';
    while (i < len && !/[\s()]/.test(input[i]!)) {
      word += input[i];
      i += 1;
    }
    const upper = word.toUpperCase();
    if (upper === 'AND') {
      tokens.push({ kind: 'AND', value: 'AND', exact: false });
    } else if (upper === 'OR') {
      tokens.push({ kind: 'OR', value: 'OR', exact: false });
    } else if (upper === 'NOT') {
      tokens.push({ kind: 'NOT', value: 'NOT', exact: false });
    } else if (word.startsWith('-') && word.length > 1) {
      tokens.push({ kind: 'NOT', value: 'NOT', exact: false });
      tokens.push({ kind: 'TERM', value: word.slice(1).toLowerCase(), exact: false });
    } else {
      tokens.push({ kind: 'TERM', value: word.toLowerCase(), exact: false });
    }
  }

  return tokens;
}

export function parseBooleanQuery(input: string): BooleanExprNode | null {
  const tokens = tokenizeBooleanQuery(input);
  if (tokens.length === 0) return null;

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    const t = tokens[pos]!;
    pos += 1;
    return t;
  }

  function parseOr(): BooleanExprNode {
    let left = parseAnd();
    while (peek()?.kind === 'OR') {
      consume();
      const right = parseAnd();
      left = { type: 'or', left, right };
    }
    return left;
  }

  function parseAnd(): BooleanExprNode {
    let left = parseUnary();
    while (true) {
      const next = peek();
      if (!next || next.kind === 'RPAREN' || next.kind === 'OR') break;
      if (next.kind === 'AND') {
        consume();
      }
      const right = parseUnary();
      left = { type: 'and', left, right };
    }
    return left;
  }

  function parseUnary(): BooleanExprNode {
    if (peek()?.kind === 'NOT') {
      consume();
      return { type: 'not', child: parseUnary() };
    }
    return parsePrimary();
  }

  function parsePrimary(): BooleanExprNode {
    const next = peek();
    if (!next) {
      return { type: 'term', value: '', exact: false };
    }
    if (next.kind === 'LPAREN') {
      consume();
      const expr = parseOr();
      if (peek()?.kind === 'RPAREN') {
        consume();
      }
      return expr;
    }
    if (next.kind === 'TERM') {
      consume();
      return { type: 'term', value: next.value, exact: next.exact };
    }
    consume();
    return { type: 'term', value: next.value.toLowerCase(), exact: false };
  }

  return parseOr();
}

export function evaluateBooleanQuery(node: BooleanExprNode | null, haystack: string): boolean {
  if (!node) return true;
  const text = haystack.toLowerCase();
  switch (node.type) {
    case 'term': {
      if (!node.value) return true;
      if (node.exact) {
        return text.includes(node.value);
      }
      return text.includes(node.value);
    }
    case 'not':
      return !evaluateBooleanQuery(node.child, text);
    case 'and':
      return evaluateBooleanQuery(node.left, text) && evaluateBooleanQuery(node.right, text);
    case 'or':
      return evaluateBooleanQuery(node.left, text) || evaluateBooleanQuery(node.right, text);
  }
}

export function extractQueryTerms(node: BooleanExprNode | null): string[] {
  if (!node) return [];
  const terms = new Set<string>();
  function visit(n: BooleanExprNode, negated: boolean): void {
    switch (n.type) {
      case 'term':
        if (!negated && n.value) terms.add(n.value);
        break;
      case 'not':
        visit(n.child, !negated);
        break;
      case 'and':
      case 'or':
        visit(n.left, negated);
        visit(n.right, negated);
        break;
    }
  }
  visit(node, false);
  return [...terms];
}
