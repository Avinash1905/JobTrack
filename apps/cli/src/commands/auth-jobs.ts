import type { JobTrackClient } from '@jobtrack/sdk';
import { getStringFlag, requireStringFlag, type ParsedCliArgs } from '../arg-parser.js';
import { renderOutput, type OutputFormat } from '../formatter.js';

export interface CliIo {
  stdout: (line: string) => void;
  stderr: (line: string) => void;
}

export async function handleAuthAndJobsCommands(
  group: string,
  action: string | undefined,
  parsed: ParsedCliArgs,
  client: JobTrackClient,
  io: CliIo,
  format: OutputFormat
): Promise<boolean> {
  if (group === 'auth') {
    if (action === 'login') {
      const email = requireStringFlag(parsed.flags, 'email');
      const password = requireStringFlag(parsed.flags, 'password');
      const res = await client.auth.login({ email, password });
      io.stdout(renderOutput(res, format));
      return true;
    }
    if (action === 'me') {
      const res = await client.auth.me();
      io.stdout(renderOutput(res, format));
      return true;
    }
    throw new Error(`Unknown auth subcommand: ${action ?? '(none)'}`);
  }

  if (group === 'jobs') {
    if (action === 'search' || !action) {
      const q = getStringFlag(parsed.flags, 'q', '');
      const workMode = getStringFlag(parsed.flags, 'work-mode');
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (workMode) params.set('workMode', workMode);
      const res = await client.jobs.search(params.toString());
      const rows = Array.isArray(res)
        ? (res as Array<{ job: Record<string, unknown>; relevanceScore: number }>).map((item) => ({
            id: item.job.id,
            company: item.job.companyName,
            title: item.job.title,
            location: item.job.location,
            score: `${item.relevanceScore}%`,
          }))
        : res;
      io.stdout(
        renderOutput(rows, format, [
          { key: 'id', header: 'ID' },
          { key: 'company', header: 'Company' },
          { key: 'title', header: 'Title' },
          { key: 'location', header: 'Location' },
          { key: 'score', header: 'Match' },
        ])
      );
      return true;
    }
    if (action === 'create') {
      const companyName = requireStringFlag(parsed.flags, 'company');
      const title = requireStringFlag(parsed.flags, 'title');
      const location = getStringFlag(parsed.flags, 'location', 'Remote')!;
      const description = getStringFlag(
        parsed.flags,
        'description',
        `${title} position at ${companyName}`
      )!;
      const created = await client.jobs.create({ companyName, title, location, description });
      io.stdout(renderOutput(created, format));
      return true;
    }
    throw new Error(`Unknown jobs subcommand: ${action}`);
  }

  if (group === 'applications') {
    if (action === 'list' || !action) {
      const list = await client.applications.list();
      io.stdout(
        renderOutput(list, format, [
          { key: 'id', header: 'ID' },
          { key: 'companyName', header: 'Company' },
          { key: 'jobTitle', header: 'Role' },
          { key: 'status', header: 'Stage' },
          { key: 'priority', header: 'Priority' },
        ])
      );
      return true;
    }
    if (action === 'create') {
      const companyName = requireStringFlag(parsed.flags, 'company');
      const jobTitle = requireStringFlag(parsed.flags, 'title');
      const status = getStringFlag(parsed.flags, 'status', 'applied')!;
      const created = await client.applications.create({ companyName, jobTitle, status });
      io.stdout(renderOutput(created, format));
      return true;
    }
    if (action === 'move') {
      const id = requireStringFlag(parsed.flags, 'id');
      const stage = requireStringFlag(parsed.flags, 'stage');
      const note = getStringFlag(parsed.flags, 'note');
      const updated = await client.applications.transition(id, stage, note);
      io.stdout(renderOutput(updated, format));
      return true;
    }
    if (action === 'board') {
      const board = await client.applications.board();
      io.stdout(renderOutput(board, format));
      return true;
    }
    throw new Error(`Unknown applications subcommand: ${action}`);
  }

  return false;
}
