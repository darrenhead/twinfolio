// Curated vibe pool for the Theme Studio "Generate" tab. Space reshuffles 6 of
// these into the suggestion chips; tapping a chip generates that vibe. The
// placeholders rotate in the composer while the user hasn't typed. Pure data +
// a tiny sampler — no deps.

export const CHIP_POOL: readonly string[] = [
  "Neon arcade terminal",
  "Editorial newsletter",
  "ChatGPT clone",
  "Spotify dark",
  "Linear productivity",
  "Luxury landing page",
  "Warm editorial, cream + clay",
  "Brutalist mono, high contrast",
  "Calm clinical SaaS",
  "Playful pastel startup",
  "Cyberpunk synthwave",
  "Minimal Scandinavian",
  "Terracotta desert sunset",
  "Deep-space observatory",
  "Vintage paperback",
  "Forest green field notes",
];

export const PLACEHOLDERS: readonly string[] = [
  "Describe the vibe — e.g. 'warm editorial serif, terracotta accents'",
  "Try 'calm clinical SaaS, soft blues, lots of whitespace'",
  "Try 'neon arcade terminal, dark, electric magenta'",
  "Try 'luxury landing page, ivory + gold, tall serif'",
  "Try 'brutalist mono, stark black & white, hard edges'",
];

/** Pick `n` unique items at random (Fisher–Yates on a copy). */
export function sample<T>(pool: readonly T[], n: number): T[] {
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(n, arr.length));
}
