// Resume <-> Job Description matcher.
// Explainable on purpose: keyword coverage (70%) + cosine similarity of term-frequency vectors (30%).

const STOPWORDS = new Set(
  `a an and are as at be by for from has have in is it its of on or that the to was were will with you your we our
   they their this these those who what which when where how not but if than then so such can could should would may
   etc per via into over under about across within without including ability work working experience years year
   candidate candidates role job position team looking required requirements responsibilities strong good new`
    .split(/\s+/)
);

// Tech terms get extra weight so "React" matters more than "dynamic".
const SKILLS = new Set(
  `javascript typescript node nodejs node.js react reactjs react.js next nextjs express python java sql mysql postgresql
   postgres mongodb redis wordpress php html css sass tailwind redux graphql rest api apis docker kubernetes aws azure gcp
   git github ci cd jest vitest testing agile scrum linux firebase supabase prisma sequelize vue angular django flask
   fastapi pytorch tensorflow nlp ml`
    .split(/\s+/)
);

const ALIASES: Record<string, string> = {
  nodejs: "node",
  "node.js": "node",
  reactjs: "react",
  "react.js": "react",
  nextjs: "next",
  postgres: "postgresql",
  apis: "api",
};

export function tokenize(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z][a-z0-9+#.]*[a-z0-9+#]|[a-z]/g) ?? [];
  return raw
    .map((t) => ALIASES[t] ?? t)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function termFreq(tokens: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

export interface MatchResult {
  score: number;
  coverage: number;
  similarity: number;
  matched: string[];
  missing: string[];
}

export function matchResume(resume: string, jobDescription: string): MatchResult {
  const r = termFreq(tokenize(resume));
  const j = termFreq(tokenize(jobDescription));
  if (j.size === 0) return { score: 0, coverage: 0, similarity: 0, matched: [], missing: [] };

  const weight = (term: string) => (j.get(term) ?? 0) * (SKILLS.has(term) ? 3 : 1);

  let total = 0;
  let hit = 0;
  const matched: string[] = [];
  const missing: string[] = [];
  for (const term of j.keys()) {
    const w = weight(term);
    total += w;
    if (r.has(term)) {
      hit += w;
      matched.push(term);
    } else {
      missing.push(term);
    }
  }
  const byWeight = (a: string, b: string) => weight(b) - weight(a) || a.localeCompare(b);
  matched.sort(byWeight);
  missing.sort(byWeight);

  // cosine similarity of raw TF vectors
  let dot = 0, nr = 0, nj = 0;
  for (const [t, c] of r) nr += c * c;
  for (const [t, c] of j) {
    nj += c * c;
    dot += c * (r.get(t) ?? 0);
  }
  const similarity = nr && nj ? dot / Math.sqrt(nr * nj) : 0;
  const coverage = total ? hit / total : 0;
  const score = Math.round(100 * (0.7 * coverage + 0.3 * similarity));

  return {
    score,
    coverage: Math.round(coverage * 100),
    similarity: Math.round(similarity * 100),
    matched: matched.slice(0, 20),
    missing: missing.slice(0, 15),
  };
}
