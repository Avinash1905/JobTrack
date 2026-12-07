export type SkillCategory =
  | 'language'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'cloud_devops'
  | 'data_ml'
  | 'mobile'
  | 'security'
  | 'testing'
  | 'product_design';

export interface SkillNode {
  canonical: string;
  category: SkillCategory;
  aliases: string[];
  related: string[];
  demandWeight: number; // 0.5 - 1.5 market demand multiplier
}

export const SKILL_TAXONOMY: readonly SkillNode[] = [
  {
    canonical: 'TypeScript',
    category: 'language',
    aliases: ['ts', 'typescript', 'type script'],
    related: ['JavaScript', 'React', 'Node.js', 'Next.js'],
    demandWeight: 1.4,
  },
  {
    canonical: 'JavaScript',
    category: 'language',
    aliases: ['js', 'javascript', 'ecmascript', 'es6', 'es2022'],
    related: ['TypeScript', 'React', 'Node.js', 'HTML', 'CSS'],
    demandWeight: 1.35,
  },
  {
    canonical: 'Python',
    category: 'language',
    aliases: ['py', 'python', 'python3'],
    related: ['FastAPI', 'Django', 'PyTorch', 'PostgreSQL', 'Pandas'],
    demandWeight: 1.45,
  },
  {
    canonical: 'Java',
    category: 'language',
    aliases: ['java', 'jdk', 'jvm', 'java 17', 'java 21'],
    related: ['Spring Boot', 'Kafka', 'PostgreSQL', 'Kubernetes'],
    demandWeight: 1.3,
  },
  {
    canonical: 'Go',
    category: 'language',
    aliases: ['go', 'golang'],
    related: ['Docker', 'Kubernetes', 'gRPC', 'PostgreSQL'],
    demandWeight: 1.35,
  },
  {
    canonical: 'Rust',
    category: 'language',
    aliases: ['rust', 'rustlang', 'cargo'],
    related: ['WebAssembly', 'Systems Programming', 'Linux', 'Docker'],
    demandWeight: 1.2,
  },
  {
    canonical: 'C++',
    category: 'language',
    aliases: ['c++', 'cpp', 'modern c++'],
    related: ['Systems Programming', 'Linux', 'Algorithms'],
    demandWeight: 1.15,
  },
  {
    canonical: 'SQL',
    category: 'database',
    aliases: ['sql', 'tsql', 'plsql'],
    related: ['PostgreSQL', 'MySQL', 'dbt', 'Data Modeling'],
    demandWeight: 1.4,
  },
  {
    canonical: 'React',
    category: 'frontend',
    aliases: ['react', 'reactjs', 'react.js'],
    related: ['TypeScript', 'Next.js', 'Redux', 'Tailwind CSS'],
    demandWeight: 1.45,
  },
  {
    canonical: 'Next.js',
    category: 'frontend',
    aliases: ['nextjs', 'next.js', 'next'],
    related: ['React', 'TypeScript', 'Vercel', 'Node.js'],
    demandWeight: 1.3,
  },
  {
    canonical: 'Vue.js',
    category: 'frontend',
    aliases: ['vue', 'vuejs', 'vue.js', 'nuxt'],
    related: ['TypeScript', 'JavaScript', 'CSS'],
    demandWeight: 1.1,
  },
  {
    canonical: 'Angular',
    category: 'frontend',
    aliases: ['angular', 'angularjs'],
    related: ['TypeScript', 'RxJS', 'CSS'],
    demandWeight: 1.15,
  },
  {
    canonical: 'Tailwind CSS',
    category: 'frontend',
    aliases: ['tailwind', 'tailwindcss', 'tailwind css'],
    related: ['CSS', 'React', 'Next.js'],
    demandWeight: 1.25,
  },
  {
    canonical: 'HTML',
    category: 'frontend',
    aliases: ['html', 'html5'],
    related: ['CSS', 'JavaScript', 'Accessibility'],
    demandWeight: 1.0,
  },
  {
    canonical: 'CSS',
    category: 'frontend',
    aliases: ['css', 'css3', 'scss', 'sass'],
    related: ['HTML', 'Tailwind CSS', 'React'],
    demandWeight: 1.05,
  },
  {
    canonical: 'Accessibility',
    category: 'frontend',
    aliases: ['a11y', 'wcag', 'accessibility', 'aria'],
    related: ['HTML', 'React', 'Testing'],
    demandWeight: 1.1,
  },
  {
    canonical: 'Node.js',
    category: 'backend',
    aliases: ['node', 'nodejs', 'node.js', 'express', 'expressjs'],
    related: ['TypeScript', 'PostgreSQL', 'REST API', 'Docker'],
    demandWeight: 1.4,
  },
  {
    canonical: 'FastAPI',
    category: 'backend',
    aliases: ['fastapi', 'fast api'],
    related: ['Python', 'PostgreSQL', 'Docker', 'REST API'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Django',
    category: 'backend',
    aliases: ['django', 'drf', 'django rest framework'],
    related: ['Python', 'PostgreSQL', 'Redis'],
    demandWeight: 1.15,
  },
  {
    canonical: 'Spring Boot',
    category: 'backend',
    aliases: ['spring', 'spring boot', 'springboot'],
    related: ['Java', 'PostgreSQL', 'Kafka', 'Microservices'],
    demandWeight: 1.3,
  },
  {
    canonical: 'GraphQL',
    category: 'backend',
    aliases: ['graphql', 'gql', 'apollo'],
    related: ['TypeScript', 'React', 'Node.js', 'REST API'],
    demandWeight: 1.15,
  },
  {
    canonical: 'REST API',
    category: 'backend',
    aliases: ['rest', 'restful', 'rest api', 'openapi', 'swagger'],
    related: ['Node.js', 'FastAPI', 'PostgreSQL'],
    demandWeight: 1.35,
  },
  {
    canonical: 'gRPC',
    category: 'backend',
    aliases: ['grpc', 'protobuf', 'protocol buffers'],
    related: ['Go', 'Microservices', 'Kubernetes'],
    demandWeight: 1.15,
  },
  {
    canonical: 'Kafka',
    category: 'backend',
    aliases: ['kafka', 'apache kafka', 'event streaming'],
    related: ['Microservices', 'Java', 'Go', 'Redis'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Microservices',
    category: 'backend',
    aliases: ['microservices', 'distributed systems'],
    related: ['Docker', 'Kubernetes', 'Kafka', 'gRPC'],
    demandWeight: 1.3,
  },
  {
    canonical: 'PostgreSQL',
    category: 'database',
    aliases: ['postgres', 'postgresql', 'pg', 'psql'],
    related: ['SQL', 'Redis', 'Node.js', 'Python'],
    demandWeight: 1.4,
  },
  {
    canonical: 'MySQL',
    category: 'database',
    aliases: ['mysql', 'mariadb'],
    related: ['SQL', 'PostgreSQL'],
    demandWeight: 1.15,
  },
  {
    canonical: 'MongoDB',
    category: 'database',
    aliases: ['mongo', 'mongodb', 'mongoose'],
    related: ['Node.js', 'Redis'],
    demandWeight: 1.15,
  },
  {
    canonical: 'Redis',
    category: 'database',
    aliases: ['redis', 'elasticache', 'caching'],
    related: ['PostgreSQL', 'Node.js', 'Kafka'],
    demandWeight: 1.3,
  },
  {
    canonical: 'SQLite',
    category: 'database',
    aliases: ['sqlite', 'sqlite3', 'libsql'],
    related: ['SQL', 'Node.js', 'Python'],
    demandWeight: 1.05,
  },
  {
    canonical: 'Docker',
    category: 'cloud_devops',
    aliases: ['docker', 'containers', 'containerization'],
    related: ['Kubernetes', 'CI/CD', 'Linux', 'AWS'],
    demandWeight: 1.4,
  },
  {
    canonical: 'Kubernetes',
    category: 'cloud_devops',
    aliases: ['k8s', 'kubernetes', 'helm', 'eks', 'gke'],
    related: ['Docker', 'Terraform', 'AWS', 'Prometheus'],
    demandWeight: 1.45,
  },
  {
    canonical: 'AWS',
    category: 'cloud_devops',
    aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda'],
    related: ['Docker', 'Kubernetes', 'Terraform', 'CI/CD'],
    demandWeight: 1.45,
  },
  {
    canonical: 'GCP',
    category: 'cloud_devops',
    aliases: ['gcp', 'google cloud', 'google cloud platform'],
    related: ['Kubernetes', 'BigQuery', 'Terraform'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Azure',
    category: 'cloud_devops',
    aliases: ['azure', 'microsoft azure', 'aks'],
    related: ['Kubernetes', 'Terraform', 'CI/CD'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Terraform',
    category: 'cloud_devops',
    aliases: ['terraform', 'iac', 'infrastructure as code', 'opentofu'],
    related: ['AWS', 'Kubernetes', 'Linux'],
    demandWeight: 1.3,
  },
  {
    canonical: 'CI/CD',
    category: 'cloud_devops',
    aliases: ['ci/cd', 'cicd', 'github actions', 'jenkins', 'gitlab ci'],
    related: ['Docker', 'Testing', 'AWS'],
    demandWeight: 1.3,
  },
  {
    canonical: 'Linux',
    category: 'cloud_devops',
    aliases: ['linux', 'ubuntu', 'bash', 'shell'],
    related: ['Docker', 'Networking', 'Kubernetes'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Prometheus',
    category: 'cloud_devops',
    aliases: ['prometheus', 'grafana', 'observability', 'opentelemetry'],
    related: ['Kubernetes', 'Linux'],
    demandWeight: 1.2,
  },
  {
    canonical: 'PyTorch',
    category: 'data_ml',
    aliases: ['pytorch', 'torch'],
    related: ['Python', 'Machine Learning', 'LLM'],
    demandWeight: 1.4,
  },
  {
    canonical: 'TensorFlow',
    category: 'data_ml',
    aliases: ['tensorflow', 'tf', 'keras'],
    related: ['Python', 'Machine Learning'],
    demandWeight: 1.2,
  },
  {
    canonical: 'Machine Learning',
    category: 'data_ml',
    aliases: ['ml', 'machine learning', 'scikit-learn', 'sklearn'],
    related: ['Python', 'PyTorch', 'Pandas', 'Statistics'],
    demandWeight: 1.4,
  },
  {
    canonical: 'LLM',
    category: 'data_ml',
    aliases: ['llm', 'genai', 'generative ai', 'rag', 'langchain'],
    related: ['Python', 'PyTorch', 'Vector Databases'],
    demandWeight: 1.45,
  },
  {
    canonical: 'Pandas',
    category: 'data_ml',
    aliases: ['pandas', 'numpy', 'polars'],
    related: ['Python', 'SQL', 'Machine Learning'],
    demandWeight: 1.2,
  },
  {
    canonical: 'dbt',
    category: 'data_ml',
    aliases: ['dbt', 'data build tool'],
    related: ['SQL', 'Snowflake', 'BigQuery', 'Airflow'],
    demandWeight: 1.2,
  },
  {
    canonical: 'Airflow',
    category: 'data_ml',
    aliases: ['airflow', 'apache airflow', 'dagster'],
    related: ['Python', 'SQL', 'dbt'],
    demandWeight: 1.2,
  },
  {
    canonical: 'React Native',
    category: 'mobile',
    aliases: ['react native', 'rn', 'expo'],
    related: ['React', 'TypeScript', 'iOS', 'Android'],
    demandWeight: 1.2,
  },
  {
    canonical: 'Swift',
    category: 'mobile',
    aliases: ['swift', 'swiftui', 'ios'],
    related: ['Mobile Architecture'],
    demandWeight: 1.2,
  },
  {
    canonical: 'Kotlin',
    category: 'mobile',
    aliases: ['kotlin', 'android', 'jetpack compose'],
    related: ['Java', 'Mobile Architecture'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Flutter',
    category: 'mobile',
    aliases: ['flutter', 'dart'],
    related: ['iOS', 'Android'],
    demandWeight: 1.15,
  },
  {
    canonical: 'OAuth2',
    category: 'security',
    aliases: ['oauth', 'oauth2', 'oidc', 'jwt', 'sso'],
    related: ['Application Security', 'REST API'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Application Security',
    category: 'security',
    aliases: ['appsec', 'owasp', 'security', 'infosec'],
    related: ['OAuth2', 'Linux', 'Cloud Security'],
    demandWeight: 1.3,
  },
  {
    canonical: 'Testing',
    category: 'testing',
    aliases: ['testing', 'vitest', 'jest', 'playwright', 'cypress', 'pytest', 'unit testing'],
    related: ['TypeScript', 'Python', 'CI/CD'],
    demandWeight: 1.25,
  },
  {
    canonical: 'Figma',
    category: 'product_design',
    aliases: ['figma', 'design systems', 'ui/ux'],
    related: ['CSS', 'Accessibility', 'Product Analytics'],
    demandWeight: 1.15,
  },
  {
    canonical: 'Product Analytics',
    category: 'product_design',
    aliases: ['a/b testing', 'product analytics', 'mixpanel', 'amplitude'],
    related: ['SQL', 'Statistics'],
    demandWeight: 1.15,
  },
];

const ALIAS_LOOKUP = new Map<string, SkillNode>();
for (const node of SKILL_TAXONOMY) {
  ALIAS_LOOKUP.set(node.canonical.toLowerCase(), node);
  for (const alias of node.aliases) {
    ALIAS_LOOKUP.set(alias.toLowerCase(), node);
  }
}

export function canonicalizeSkill(rawSkill: string): string {
  const cleaned = rawSkill.trim().replaceAll(/\s+/g, ' ');
  if (!cleaned) return '';
  const match = ALIAS_LOOKUP.get(cleaned.toLowerCase());
  return match ? match.canonical : cleaned;
}

export function lookupSkillNode(rawSkill: string): SkillNode | null {
  const cleaned = rawSkill.trim().toLowerCase();
  return ALIAS_LOOKUP.get(cleaned) ?? null;
}

export function canonicalizeSkillList(skills: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of skills) {
    const canonical = canonicalizeSkill(raw);
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(canonical);
    }
  }
  return result;
}

export function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();

  for (const node of SKILL_TAXONOMY) {
    const candidates = [node.canonical.toLowerCase(), ...node.aliases];
    for (const alias of candidates) {
      const escaped = alias.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[\\s,;/(\\[\\*])${escaped}(?=$|[\\s,;.)\\]/!?\\*])`, 'i');
      if (regex.test(lower)) {
        found.add(node.canonical);
        break;
      }
    }
  }

  return Array.from(found);
}

export function expandRelatedSkills(currentSkills: readonly string[], limit = 6): string[] {
  const known = new Set(canonicalizeSkillList(currentSkills).map((s) => s.toLowerCase()));
  const scores = new Map<string, number>();

  for (const raw of currentSkills) {
    const node = lookupSkillNode(raw);
    if (!node) continue;
    for (const rel of node.related) {
      if (known.has(rel.toLowerCase())) continue;
      const relNode = lookupSkillNode(rel);
      const weight = relNode?.demandWeight ?? 1.0;
      scores.set(rel, (scores.get(rel) ?? 0) + weight);
    }
  }

  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(1, limit))
    .map(([skill]) => skill);
}

export function computeSkillOverlapWithAliases(
  candidateSkills: readonly string[],
  requiredSkills: readonly string[],
): {
  matched: string[];
  missing: string[];
  weightedScore: number;
  rawMatchRatio: number;
} {
  const candSet = new Set(canonicalizeSkillList(candidateSkills).map((s) => s.toLowerCase()));
  const reqNormalized = canonicalizeSkillList(requiredSkills);

  if (reqNormalized.length === 0) {
    return { matched: [], missing: [], weightedScore: 100, rawMatchRatio: 1 };
  }

  const matched: string[] = [];
  const missing: string[] = [];
  let matchedWeight = 0;
  let totalWeight = 0;

  for (const req of reqNormalized) {
    const node = lookupSkillNode(req);
    const weight = node?.demandWeight ?? 1.0;
    totalWeight += weight;

    if (candSet.has(req.toLowerCase())) {
      matched.push(req);
      matchedWeight += weight;
    } else {
      missing.push(req);
    }
  }

  const rawMatchRatio = Number((matched.length / reqNormalized.length).toFixed(3));
  const weightedScore = totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 100;

  return { matched, missing, weightedScore, rawMatchRatio };
}

export function inferTrackFromSkills(skills: readonly string[]): SkillCategory | 'fullstack' {
  const counts = new Map<SkillCategory, number>();
  for (const raw of skills) {
    const node = lookupSkillNode(raw);
    if (!node) continue;
    counts.set(node.category, (counts.get(node.category) ?? 0) + 1);
  }

  const fe = counts.get('frontend') ?? 0;
  const be = counts.get('backend') ?? 0;
  if (fe >= 2 && be >= 2) {
    return 'fullstack';
  }

  let topCategory: SkillCategory = 'backend';
  let topCount = -1;
  for (const [cat, count] of counts.entries()) {
    if (cat === 'language') continue;
    if (count > topCount) {
      topCount = count;
      topCategory = cat;
    }
  }
  return topCategory;
}
