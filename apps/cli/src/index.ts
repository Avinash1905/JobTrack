#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { JobTrackClient } from '@jobtrack/sdk';
import { getStringFlag, parseCliArgs } from './arg-parser.js';
import { handleAuthAndJobsCommands, type CliIo } from './commands/auth-jobs.js';
import { handleResumeAndAnalyticsCommands } from './commands/resume-analytics.js';
import type { OutputFormat } from './formatter.js';

export const CLI_HELP_TEXT = `
JobTrack CLI v1.0.0

Usage:
  jobtrack <group> <command> [flags]

Groups & Commands:
  auth login --email <email> --password <pwd>
  auth me
  jobs search [--q <boolean-query>] [--work-mode remote|hybrid|onsite]
  jobs create --company <name> --title <title> [--location <loc>]
  applications list
  applications create --company <name> --title <title> [--status applied]
  applications move --id <appId> --stage <stage> [--note <text>]
  applications board
  resumes list
  resumes diff --id <resumeId> --from <v1> --to <v2>
  match analyze --text <resumeText> | --file <path>
  match recommend --resume-id <id>
  analytics funnel
  analytics report
  doctor

Global Flags:
  --api-url <url>     API base URL (default: http://localhost:4000)
  --token <jwt>       Bearer access token
  --format table|json|csv
  --help
`.trim();

export async function runCli(
  argv: readonly string[],
  deps: {
    client?: JobTrackClient;
    io?: CliIo;
  } = {}
): Promise<number> {
  const io: CliIo = deps.io ?? {
    stdout: (line) => console.log(line),
    stderr: (line) => console.error(line),
  };

  const parsed = parseCliArgs(argv);
  if (parsed.flags.help || parsed.positionals.length === 0) {
    io.stdout(CLI_HELP_TEXT);
    return 0;
  }

  const baseUrl =
    getStringFlag(parsed.flags, 'api-url') ??
    process.env.JOBTRACK_API_URL ??
    'http://localhost:4000';
  const token = getStringFlag(parsed.flags, 'token') ?? process.env.JOBTRACK_TOKEN;
  const rawFormat = getStringFlag(parsed.flags, 'format', 'table');
  const format: OutputFormat =
    rawFormat === 'json' || rawFormat === 'csv' ? rawFormat : 'table';

  const client = deps.client ?? new JobTrackClient({ baseUrl, token });
  const [group, action] = parsed.positionals;

  try {
    if (await handleAuthAndJobsCommands(group!, action, parsed, client, io, format)) {
      return 0;
    }
    if (await handleResumeAndAnalyticsCommands(group!, action, parsed, client, io, format)) {
      return 0;
    }
    io.stderr(`Unknown command group '${group}'. Run with --help for usage.`);
    return 1;
  } catch (err) {
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  runCli(process.argv.slice(2)).then((code) => process.exit(code));
}
