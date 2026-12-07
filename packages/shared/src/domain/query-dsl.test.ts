import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateBooleanQuery,
  extractQueryTerms,
  normalizeListQuery,
  parseBooleanQuery,
} from './query-dsl.js';

test('normalizeListQuery validates sort fields and computes offset', () => {
  const normalized = normalizeListQuery(
    { page: 3, pageSize: 25, sortBy: 'salary_max', sortDir: 'asc' },
    ['created_at', 'salary_max']
  );
  assert.equal(normalized.offset, 50);
  assert.equal(normalized.sortBy, 'salary_max');
  assert.equal(normalized.sortDir, 'asc');

  const fallback = normalizeListQuery(
    { sortBy: 'sql_injection_field' },
    ['created_at', 'salary_max']
  );
  assert.equal(fallback.sortBy, 'created_at');
});

test('boolean query parser evaluates complex AND, OR, NOT, and quoted phrases', () => {
  const ast = parseBooleanQuery('("senior engineer" OR staff) AND typescript NOT intern -php');
  assert.equal(
    evaluateBooleanQuery(ast, 'Senior Engineer working with TypeScript and Node.js'),
    true
  );
  assert.equal(
    evaluateBooleanQuery(ast, 'Senior Engineer intern working with TypeScript'),
    false
  );
  assert.equal(
    evaluateBooleanQuery(ast, 'Staff engineer using TypeScript and PHP'),
    false
  );

  const terms = extractQueryTerms(ast);
  assert.ok(terms.includes('senior engineer'));
  assert.ok(terms.includes('typescript'));
  assert.ok(!terms.includes('intern'));
});
