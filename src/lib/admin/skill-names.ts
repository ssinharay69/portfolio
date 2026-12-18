/**
 * Stack Overflow tags are lowercase slugs ("reactjs", "node.js", "c#"). This turns one into the name
 * you would write on a CV. A short list of known spellings covers the awkward ones;
 * anything else is title-cased word by word, keeping a ".js" suffix as it is.
 */
const KNOWN: Record<string, string> = {
  reactjs: 'React',
  'react-native': 'React Native',
  'react-hooks': 'React Hooks',
  'next.js': 'Next.js',
  'node.js': 'Node.js',
  'vue.js': 'Vue.js',
  'nuxt.js': 'Nuxt.js',
  'express': 'Express',
  'three.js': 'Three.js',
  'd3.js': 'D3.js',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  'tailwind-css': 'Tailwind CSS',
  'framer-motion': 'Framer Motion',
  mongodb: 'MongoDB',
  mongoose: 'Mongoose',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  graphql: 'GraphQL',
  webpack: 'Webpack',
  github: 'GitHub',
  'github-actions': 'GitHub Actions',
  'amazon-web-services': 'AWS',
  'google-cloud-platform': 'Google Cloud',
  'visual-studio-code': 'VS Code',
  'c#': 'C#',
  'c++': 'C++',
  'f#': 'F#',
  '.net': '.NET',
  'asp.net': 'ASP.NET',
  ios: 'iOS',
  macos: 'macOS',
  'rest': 'REST',
  'ci-cd': 'CI/CD',
  'unit-testing': 'Unit Testing',
  'responsive-design': 'Responsive Design',
};

/** Words that are always upper case. */
const ACRONYMS = new Set(['css', 'html', 'sql', 'api', 'aws', 'xml', 'json', 'svg', 'sass', 'php', 'seo', 'ui', 'ux', 'ssr', 'cdn', 'jwt', 'oauth']);

export function prettyTag(tag: string): string {
  const key = tag.trim().toLowerCase();
  if (KNOWN[key]) return KNOWN[key];
  return key
    .split('-')
    .map((w) => {
      if (ACRONYMS.has(w)) return w.toUpperCase();
      return w ? w[0].toUpperCase() + w.slice(1) : w;
    })
    .join(' ');
}

/** "next.js13" and "tailwind-css-4" are versions of "next.js" and "tailwind-css": drop them when the plain tag is in the same list ("html5" and "css3" stay). */
export function isVersionOf(tag: string, all: string[]): boolean {
  const js = tag.match(/^(.+\.js)\d+$/);
  const base = js ? js[1] : tag.replace(/(-\d+(\.\d+)*|\d{2,})$/, '');
  return base !== tag && all.includes(base);
}

/** Prefix matches first ("rea" → react before multithreading); the API's popularity order is kept inside each group. */
export function rankTags(tags: string[], q: string): string[] {
  const needle = q.trim().toLowerCase();
  const own = tags.filter((t) => !isVersionOf(t, tags));
  return [...own.filter((t) => t.toLowerCase().startsWith(needle)), ...own.filter((t) => !t.toLowerCase().startsWith(needle))];
}
