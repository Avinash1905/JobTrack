#!/usr/bin/env node
import { execSync } from 'node:child_process';

function run(cmd, label) {
  console.log(`\n==> ${label}`);
  execSync(cmd, { stdio: 'inherit', shell: true });
}

try {
  run('npm.cmd run typecheck', 'TypeScript Workspace Check');
  run('npm.cmd run build', 'Workspace Build');
  run('npm.cmd run test', 'Automated Test Suites');
  run('node scripts/count-loc.mjs', 'LOC Verification');
  console.log('\nAll verification checks passed.');
} catch (err) {
  console.error('\nVerification failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
