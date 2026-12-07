#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';

const EXCLUDED_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
]);

const EXCLUDED_PREFIXES = [
  'node_modules/',
  'dist/',
  'build/',
  'coverage/',
  '.vite/',
  '.git/',
];

const LANGUAGE_MAP = {
  '.ts': 'TypeScript',
  '.tsx': 'TSX',
  '.js': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.jsx': 'JSX',
  '.py': 'Python',
  '.sql': 'SQL',
  '.css': 'CSS',
  '.html': 'HTML',
  '.yml': 'YAML',
  '.yaml': 'YAML',
  '.json': 'JSON',
  '.sh': 'Shell',
  '.md': 'Markdown',
  '.dockerfile': 'Docker',
};

const ELIGIBLE_SOURCE_LANGUAGES = new Set([
  'TypeScript',
  'TSX',
  'JavaScript',
  'JSX',
  'Python',
  'SQL',
  'CSS',
  'HTML',
  'Shell',
  'Docker',
]);

function detectLanguage(filePath) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('dockerfile') || lower.includes('dockerfile.')) {
    return 'Docker';
  }
  const ext = extname(lower);
  return LANGUAGE_MAP[ext] ?? null;
}

function countLines(content, lang) {
  const lines = content.split(/\r?\n/);
  let total = 0;
  let blank = 0;
  let comments = 0;
  let code = 0;
  let inBlockComment = false;

  for (const raw of lines) {
    total += 1;
    const line = raw.trim();
    if (line.length === 0) {
      blank += 1;
      continue;
    }

    if (lang === 'TypeScript' || lang === 'TSX' || lang === 'JavaScript' || lang === 'JSX' || lang === 'CSS') {
      if (inBlockComment) {
        comments += 1;
        if (line.includes('*/')) inBlockComment = false;
        continue;
      }
      if (line.startsWith('/*')) {
        comments += 1;
        if (!line.includes('*/')) inBlockComment = true;
        continue;
      }
      if (line.startsWith('//')) {
        comments += 1;
        continue;
      }
    } else if (lang === 'Python' || lang === 'Shell' || lang === 'YAML' || lang === 'Docker') {
      if (line.startsWith('#')) {
        comments += 1;
        continue;
      }
    } else if (lang === 'SQL') {
      if (line.startsWith('--')) {
        comments += 1;
        continue;
      }
    }

    code += 1;
  }

  return { total, blank, comments, code };
}

function getTrackedFiles() {
  const raw = execSync('git ls-files', { encoding: 'utf8' });
  return raw
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter(Boolean);
}

function main() {
  const files = getTrackedFiles();
  const byLang = new Map();
  let testCodeLoc = 0;
  let prodCodeLoc = 0;

  for (const filePath of files) {
    const normalized = filePath.replace(/\\/g, '/');
    const base = normalized.split('/').pop() ?? normalized;
    if (EXCLUDED_FILES.has(base)) continue;
    if (EXCLUDED_PREFIXES.some((p) => normalized.startsWith(p))) continue;

    const lang = detectLanguage(normalized);
    if (!lang) continue;

    let content;
    try {
      const st = statSync(normalized);
      if (!st.isFile()) continue;
      content = readFileSync(normalized, 'utf8');
    } catch {
      continue;
    }

    const stats = countLines(content, lang);
    const entry = byLang.get(lang) ?? { files: 0, total: 0, blank: 0, comments: 0, code: 0 };
    entry.files += 1;
    entry.total += stats.total;
    entry.blank += stats.blank;
    entry.comments += stats.comments;
    entry.code += stats.code;
    byLang.set(lang, entry);

    if (ELIGIBLE_SOURCE_LANGUAGES.has(lang)) {
      const isTest = normalized.includes('.test.') || normalized.includes('.spec.') || normalized.includes('/tests/') || normalized.startsWith('tests/');
      if (isTest) {
        testCodeLoc += stats.code;
      } else {
        prodCodeLoc += stats.code;
      }
    }
  }

  const rows = [...byLang.entries()].sort((a, b) => b[1].code - a[1].code);
  const eligibleTotal = prodCodeLoc + testCodeLoc;

  console.log('=== JobTrack Language-Wise LOC Report ===');
  console.log('Language'.padEnd(14) + 'Files'.padStart(7) + 'Code'.padStart(10) + 'Comments'.padStart(10) + 'Blank'.padStart(8) + 'Total'.padStart(10));
  console.log('-'.repeat(59));
  for (const [lang, s] of rows) {
    console.log(
      lang.padEnd(14) +
      String(s.files).padStart(7) +
      String(s.code).padStart(10) +
      String(s.comments).padStart(10) +
      String(s.blank).padStart(8) +
      String(s.total).padStart(10)
    );
  }
  console.log('-'.repeat(59));
  console.log(`Eligible Production Source Code LOC: ${prodCodeLoc}`);
  console.log(`Eligible Test Code LOC:              ${testCodeLoc}`);
  console.log(`Total Eligible Engineering LOC:      ${eligibleTotal}`);
}

main();
