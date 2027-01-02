/** Every admin section, in sidebar order. `phase` says when its editor is built. */
export type Section = { slug: string; label: string; icon: string; group: 'Content' | 'Inbox' | 'Site' | null; intro: string; phase: number };

export const SECTIONS: Section[] = [
  { slug: '', label: 'Dashboard', icon: 'layout-dashboard', group: null, intro: 'Visitors, messages and what changed recently.', phase: 9 },
  { slug: 'profile', label: 'Profile', icon: 'user-round', group: 'Content', intro: 'Name, hero line, email, social links, location and SEO.', phase: 5 },
  { slug: 'about', label: 'About', icon: 'align-left', group: 'Content', intro: 'The DESCRIPTION paragraph and the result numbers under it.', phase: 5 },
  { slug: 'experience', label: 'Experience', icon: 'briefcase', group: 'Content', intro: 'Jobs in HISTORY, sorted by themselves: current jobs first, then by dates. Roles and promotions, commit lines, highlights and stack.', phase: 5 },
  { slug: 'education', label: 'Education', icon: 'graduation-cap', group: 'Content', intro: 'Degrees shown under EDUCATION.', phase: 5 },
  { slug: 'skills', label: 'Skills', icon: 'wrench', group: 'Content', intro: 'Skill groups shown under SKILLS. Type a skill and press Enter.', phase: 5 },
  { slug: 'projects', label: 'Projects', icon: 'folder-git-2', group: 'Content', intro: 'Every project: featured on the homepage, archived, order and links.', phase: 5 },
  { slug: 'terminal', label: 'Terminal', icon: 'square-terminal', group: 'Content', intro: 'Commands in the KNOW MORE terminal and what they print.', phase: 5 },
  { slug: 'messages', label: 'Messages', icon: 'inbox', group: 'Inbox', intro: 'Messages sent from the terminal.', phase: 6 },
  { slug: 'now-playing', label: 'Now playing', icon: 'audio-lines', group: 'Site', intro: 'Connect Spotify for the status bar.', phase: 8 },
  { slug: 'settings', label: 'Settings', icon: 'settings-2', group: 'Site', intro: 'Resume PDF, analytics and now-playing switches.', phase: 7 },
];

export const sectionBySlug = (slug: string) => SECTIONS.find((s) => s.slug === slug);
