import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareCityPurchasingPower,
  convertMinutesBetweenHubs,
  findNearestTechHubs,
  parseLocationQuery,
} from './location-cola.js';
import {
  canonicalizeSkill,
  computeSkillOverlapWithAliases,
  expandRelatedSkills,
  extractSkillsFromText,
  inferTrackFromSkills,
} from './skill-taxonomy.js';
import {
  estimateReadingTimeMinutes,
  extractMarkdownHeadings,
  renderSafeMarkdownToHtml,
  stripMarkdownToPlainText,
} from './markdown-safe.js';
import {
  annualizeCompensation,
  computeTotalCompBreakdown,
  convertCurrency,
  formatCurrencyAmount,
  parseSalaryRangeString,
} from './currency-fx.js';
import {
  formatCompactNumber,
  formatDurationMinutes,
  formatPercentageDelta,
  formatRelativeTime,
  normalizeGpaToTenPoint,
  normalizePhoneE164,
  slugifyIdentifier,
} from './locale-formatters.js';

test('location COLA and timezone comparison handles global tech hubs', () => {
  const parsed = parseLocationQuery('Remote - Bengaluru, India');
  assert.equal(parsed.isRemote, true);
  assert.equal(parsed.countryCode, 'IN');
  assert.equal(parsed.hub?.city, 'Bengaluru');

  const cmp = compareCityPurchasingPower(200000, 'San Francisco', 'Austin');
  assert.ok(cmp);
  assert.ok(cmp.equivalentTargetSalary < 200000);
  assert.equal(cmp.toHub.city, 'Austin');

  const nearest = findNearestTechHubs('Bengaluru', 3);
  assert.equal(nearest.length, 3);
  assert.ok(nearest.some((item) => item.hub.city === 'Chennai' || item.hub.city === 'Hyderabad'));

  const tz = convertMinutesBetweenHubs(540, 'London', 'Bengaluru');
  assert.ok(tz);
  assert.equal(tz.formattedTime, '14:30');
});

test('skill taxonomy resolves aliases, extracts skills from JD, and scores overlap', () => {
  assert.equal(canonicalizeSkill('k8s'), 'Kubernetes');
  assert.equal(canonicalizeSkill('ts'), 'TypeScript');

  const extracted = extractSkillsFromText(
    'We need a backend engineer strong in TS, NodeJS, pg, Docker, and k8s.',
  );
  assert.ok(extracted.includes('TypeScript'));
  assert.ok(extracted.includes('PostgreSQL'));
  assert.ok(extracted.includes('Kubernetes'));

  const overlap = computeSkillOverlapWithAliases(
    ['ts', 'reactjs', 'postgres'],
    ['TypeScript', 'React', 'Docker'],
  );
  assert.deepEqual(overlap.matched, ['TypeScript', 'React']);
  assert.deepEqual(overlap.missing, ['Docker']);
  assert.ok(overlap.weightedScore >= 60 && overlap.weightedScore < 80);

  const suggested = expandRelatedSkills(['React', 'TypeScript'], 4);
  assert.ok(suggested.length > 0);
  assert.equal(inferTrackFromSkills(['React', 'Next.js', 'Node.js', 'FastAPI']), 'fullstack');
});

test('safe markdown renderer blocks XSS protocols and parses headings cleanly', () => {
  const md = `# Overview\n\nHello **world**! [Evil](javascript:alert(1)) and [Safe](https://jobtrack.dev)\n\n- First\n- Second`;
  const html = renderSafeMarkdownToHtml(md);
  assert.ok(html.includes('<h1>Overview</h1>'));
  assert.ok(html.includes('<strong>world</strong>'));
  assert.ok(html.includes('href="#"'));
  assert.ok(!html.includes('javascript:alert'));
  assert.ok(html.includes('https://jobtrack.dev'));

  const headings = extractMarkdownHeadings(md);
  assert.equal(headings[0]?.slug, 'overview');
  assert.equal(stripMarkdownToPlainText('**Hi** [team](https://a.com)'), 'Hi team');
  assert.equal(estimateReadingTimeMinutes('one two three'), 1);
});

test('currency FX, compensation calculator, and salary range parser normalize compensation', () => {
  const inUsd = convertCurrency(10000, 'EUR', 'USD');
  assert.equal(inUsd, 10800);

  assert.equal(annualizeCompensation(75, 'hourly'), 156000);

  const comp = computeTotalCompBreakdown({
    baseSalary: 160000,
    targetBonusPct: 15,
    totalEquityGrant: 200000,
    vestingYears: 4,
    signOnBonus: 25000,
  });
  assert.equal(comp.annualBonus, 24000);
  assert.equal(comp.annualEquity, 50000);
  assert.equal(comp.recurringTotalComp, 234000);
  assert.equal(comp.yearOneTotalComp, 259000);

  assert.equal(formatCurrencyAmount(2400000, 'INR', true), '₹24.0L');

  const parsedRange = parseSalaryRangeString('₹18 - 28 LPA');
  assert.deepEqual(parsedRange, { min: 1800000, max: 2800000, currency: 'INR', period: 'annual' });
});

test('locale formatters normalize dates, numbers, GPA scales, phones, and slugs', () => {
  const now = Date.UTC(2026, 5, 1, 12, 0, 0);
  const twoDaysAgo = new Date(now - 2 * 86400 * 1000).toISOString();
  assert.equal(formatRelativeTime(twoDaysAgo, now), '2d ago');

  assert.equal(formatCompactNumber(15400), '15.4k');
  assert.equal(formatDurationMinutes(150), '2h 30m');
  assert.equal(formatPercentageDelta(125, 100).label, '+25%');
  assert.equal(normalizeGpaToTenPoint(3.6, '4.0'), 9);
  assert.equal(normalizePhoneE164('(415) 555-0199', '+1'), '+14155550199');
  assert.equal(slugifyIdentifier('Staff Backend Engineer (Remote)!'), 'staff-backend-engineer-remote');
});
