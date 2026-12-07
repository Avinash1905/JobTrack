export interface ParsedCliArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const raw = token.slice(2);
      const eqIdx = raw.indexOf('=');
      if (eqIdx !== -1) {
        flags[raw.slice(0, eqIdx)] = raw.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          flags[raw] = next;
          i += 1;
        } else {
          flags[raw] = true;
        }
      }
      continue;
    }
    if (token.startsWith('-') && token.length === 2) {
      const key = token.slice(1);
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
      continue;
    }
    positionals.push(token);
  }

  return { positionals, flags };
}

export function getStringFlag(
  flags: Record<string, string | boolean>,
  key: string,
  fallback?: string
): string | undefined {
  const val = flags[key];
  if (typeof val === 'string') return val;
  return fallback;
}

export function getBoolFlag(flags: Record<string, string | boolean>, key: string): boolean {
  const val = flags[key];
  return val === true || val === 'true' || val === '1';
}

export function requireStringFlag(
  flags: Record<string, string | boolean>,
  key: string
): string {
  const val = getStringFlag(flags, key);
  if (!val) {
    throw new Error(`Missing required flag --${key}`);
  }
  return val;
}
