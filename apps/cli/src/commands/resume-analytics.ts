import { readFileSync } from 'node:fs';
import { JOBTRACK_VERSION, SYSTEM_MODULES } from '@jobtrack/shared';
import type { JobTrackClient } from '@jobtrack/sdk';
import { getStringFlag, requireStringFlag, type ParsedCliArgs } from '../arg-parser.js';
import { renderOutput, type OutputFormat } from '../formatter.js';
import type { CliIo } from './auth-jobs.js';

export async function handleResumeAndAnalyticsCommands(
  group: string,
  action: string | undefined,
  parsed: ParsedCliArgs,
  client: JobTrackClient,
  io: CliIo,
  format: OutputFormat
): Promise<boolean> {
  if (group === 'resumes') {
    if (action === 'list' || !action) {
      const items = await client.resumes.list();
      io.stdout(
        renderOutput(items, format, [
          { key: 'id', header: 'ID' },
          { key: 'title', header: 'Title' },
          { key: 'activeVersion', header: 'Version' },
          { key: 'atsScore', header: 'ATS' },
        ])
      );
      return true;
    }
    if (action === 'diff') {
      const id = requireStringFlag(parsed.flags, 'id');
      const from = Number(requireStringFlag(parsed.flags, 'from'));
      const to = Number(requireStringFlag(parsed.flags, 'to'));
      const diff = await client.resumes.diff(id, from, to);
      io.stdout(renderOutput(diff, format));
      return true;
    }
    throw new Error(`Unknown resumes subcommand: ${action}`);
  }

  if (group === 'match') {
    if (action === 'analyze') {
      const file = getStringFlag(parsed.flags, 'file');
      const text = file
        ? readFileSync(file, 'utf8')
        : requireStringFlag(parsed.flags, 'text');
      const report = await client.matching.analyzeResume(text);
      io.stdout(renderOutput(report, format));
      return true;
    }
    if (action === 'recommend') {
      const resumeId = requireStringFlag(parsed.flags, 'resume-id');
      const recs = await client.matching.recommendJobs(resumeId);
      io.stdout(renderOutput(recs, format));
      return true;
    }
    throw new Error(`Unknown match subcommand: ${action ?? '(none)'}`);
  }

  if (group === 'analytics') {
    if (action === 'funnel') {
      const funnel = await client.analytics.funnel();
      io.stdout(
        renderOutput(funnel, format, [
          { key: 'stage', header: 'Stage' },
          { key: 'count', header: 'Count' },
          { key: 'percentageOfApplied', header: '% of Applied' },
        ])
      );
      return true;
    }
    if (action === 'report' || !action) {
      const report = await client.analytics.careerReport();
      io.stdout(renderOutput(report, format));
      return true;
    }
    throw new Error(`Unknown analytics subcommand: ${action}`);
  }

  if (group === 'doctor') {
    const info = {
      cliVersion: JOBTRACK_VERSION,
      nodeVersion: process.version,
      platform: process.platform,
      modulesConfigured: SYSTEM_MODULES.length,
    };
    io.stdout(renderOutput(info, format));
    return true;
  }

  return false;
}
