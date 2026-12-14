/**
 * Starting content for an empty database: the text used in the design samples,
 * based on src/lib/seed.json (experience, education) and the old mock projects.
 * After the first seed, the admin is the place to change any of this.
 */
const EMAIL = 'sayantansinharay@gmail.com';

export const settings = {
  key: 'site',
  name: 'Sayantan Sinharay',
  heroLine: 'frontend engineer, Pune. open to roles and freelance work.',
  email: EMAIL,
  hireSubject: 'Hiring Sayantan',
  freelanceSubject: 'Freelance project',
  socials: [
    { label: 'GitHub', url: 'https://github.com/Sayantansinharay451' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/sayantan-sinharay' },
  ],
  brand: 'Devfolio',
  place: { city: 'Pune', lat: 18.52, lon: 73.86 },
  location: 'Pune 18.5°N',
  footerLine: 'open to full-time roles and freelance work',
  timeZone: 'Asia/Kolkata',
  seoTitle: 'Devfolio — Sayantan Sinharay, Frontend Engineer',
  seoDescription: 'Sayantan Sinharay is a frontend engineer building fast, accessible web interfaces with React and Next.js.',
  description:
    'Works in Pune, India, currently at HashedIn by Deloitte. Cares about the parts users feel but rarely notice: load time, keyboard paths, and interfaces that stay consistent as a product grows.',
  showNowPlaying: true,
  analyticsEnabled: true,
};

export const results = [
  { value: '602ms', was: '1.88s', caption: 'page load at The Digital Group, after rebuilding the Webpack setup and lazy-loading heavy views', countFrom: 1880, countTo: 602 },
  { value: '−30%', was: '', caption: 'UI defects and maintenance at HashedIn, after building a shared component library', countFrom: 0, countTo: 30 },
  { value: '+40%', was: '', caption: 'delivery speed for developers at HashedIn, using that library and Storybook', countFrom: 0, countTo: 40 },
].map((r, order) => ({ ...r, visible: true, order }));

export const experience = [
  {
    company: 'HashedIn by Deloitte', role: 'Software Engineer I', start: '2024-07', end: null, current: true,
    roles: [{ title: 'Software Engineer I', start: '2024-07' }],
    commits: [{ prefix: 'feat', message: 'React 15 to 18 migration, Storybook component library' }],
    highlights: [
      'Migrated the CALHEERS medical insurance portal from React 15 to React 18',
      'Replaced Flux with Redux Toolkit and Thunk',
      'Added i18n, lazy loading and shared custom hooks',
      'Kept HIPAA compliance and set up SonarQube; unit test coverage above 90%',
      'Built a reusable component library documented in Storybook',
      'Upgraded the DNA employee portal to React 18 and Ant Design',
    ],
    tech: ['React 18', 'Redux Toolkit', 'TypeScript', 'React Hook Form', 'Vite', 'Ant Design', 'Material UI', 'Storybook', 'SonarQube'],
  },
  {
    company: 'The Digital Group Inc.', role: 'Associate Software Engineer', start: '2023-12', end: '2024-05', current: false,
    roles: [{ title: 'Associate Software Engineer', start: '2023-12' }],
    commits: [{ prefix: 'perf', message: 'page load 1.88s to 602ms, reusable data-entry package' }],
    highlights: [
      'Optimised Webpack builds and lazy-loaded heavy components',
      'Built a note-taking app with reminders and drag-and-drop',
      'Created a modular npm package on Ag-Grid, published through Verdaccio',
      "Maintained CI/CD and reviewed peers' code in Agile/TDD sprints",
    ],
    tech: ['React', 'Webpack', 'Ag-Grid', 'Slate.js', 'dnd-kit', 'Material UI', 'Verdaccio', 'NestJS', 'GraphQL'],
  },
  {
    company: 'Kreeti Technologies', role: 'Trainee Software Engineer', start: '2023-02', end: '2023-11', current: false,
    roles: [{ title: 'Trainee Software Engineer', start: '2023-02' }],
    commits: [{ prefix: 'init', message: 'Rails and React features with accessible UI' }],
    highlights: [
      'Built full-stack features with Ruby on Rails',
      'Wrote REST APIs and PostgreSQL-backed features',
      'Implemented accessibility-compliant UI designs',
      'Worked in Agile/Scrum sprints',
    ],
    tech: ['Ruby on Rails', 'React', 'JavaScript', 'PostgreSQL', 'HTML', 'CSS'],
  },
].map((j, order) => ({ ...j, order }));

export const education = [
  {
    institution: 'University of Engineering and Management, Jaipur', startYear: 2019, endYear: 2023,
    degree: 'B.Tech, Computer Science and Engineering',
    note: 'Organised 150+ student coding contests and competed on CodeChef, LeetCode and Codeforces.', order: 0,
  },
];

const p = (name: string, kind: 'work' | 'side' | 'college', stack: string, description: string, tech: string[], extra: Partial<{ liveUrl: string; private: boolean; featured: boolean }> = {}) =>
  ({ name, kind, stack, description, tech, liveUrl: extra.liveUrl ?? null, codeUrl: null, private: extra.private ?? false, featured: extra.featured ?? false, archived: false });

export const projects = [
  p('weeb-world', 'side', 'React, Redux', 'An anime social feed built as a single-page app: user feeds, interaction patterns and global state in Redux Toolkit, on one consistent UI system.', ['React', 'Redux Toolkit', 'JavaScript', 'CSS', 'Netlify'], { liveUrl: 'https://weeb-world.netlify.app/', featured: true }),
  p('react-image-gallery', 'side', 'React, accessibility', 'A lazy-loaded, accessible image gallery with progressive loading and an external API, built to stay fast on any device.', ['React', 'JavaScript', 'accessibility', 'REST API'], { liveUrl: 'https://react-image-gallery-project.netlify.app/', featured: true }),
  p('calheers-migration', 'work', 'React 18, Redux Toolkit', 'Led the migration of the CALHEERS healthcare portal (500K+ users) from React 15 to 18, replacing Flux with Redux Toolkit, adding lazy loading and keeping it HIPAA-compliant.', ['React 18', 'Redux Toolkit', 'TypeScript', 'i18n', 'SonarQube'], { private: true, featured: true }),
  p('component-library', 'work', 'Storybook, TypeScript', 'A modular, theme-aware React component library documented in Storybook; made UI consistent across teams and cut feature delivery time by 40%.', ['Storybook', 'React', 'TypeScript', 'CSS Modules'], { private: true, featured: true }),
  p('dna-employee-portal', 'work', 'React 18, Ant Design', 'Modernised the internal DNA employee portal with React 18 and Ant Design, improving consistency, accessibility and performance and cutting maintenance by 30%.', ['React 18', 'Ant Design', 'TypeScript', 'Vite'], { private: true }),
  p('notesphere', 'work', 'React, Slate.js, dnd-kit', 'An internal note-taking app with reminders, drag-and-drop, Slate-based rich text and multi-level indentation.', ['React', 'Slate.js', 'dnd-kit', 'Material UI', 'Webpack'], { private: true }),
  p('data-entry-package', 'work', 'Ag-Grid, React', 'A private npm package on Ag-Grid, published through Verdaccio, that streamlined data entry across several internal apps.', ['Ag-Grid', 'React', 'Verdaccio', 'Webpack'], { private: true }),
  p('perflab', 'side', 'Webpack, Lighthouse', 'A sandbox for frontend performance: Webpack optimisation, code-splitting, preloading, image compression and hydration timing.', ['Webpack', 'React', 'Lighthouse', 'Chrome DevTools']),
  p('portfolio-v1', 'side', 'React, CSS', 'The first version of this site, from early career: animated transitions, project showcases and a custom UI theme.', ['React', 'CSS', 'HTML']),
  p('contests-manager', 'college', 'Node.js, MongoDB, React', 'An app used at UEM Jaipur to run 150+ coding contests: participants, schedules and leaderboards.', ['Node.js', 'Express', 'MongoDB', 'React']),
].map((x, order) => ({ ...x, order }));

const cmd = (name: string, help: string, output: string, o: Partial<{ builtIn: boolean; showButton: boolean; hidden: boolean }> = {}) =>
  ({ name, help, output, builtIn: o.builtIn ?? false, showButton: o.showButton ?? false, hidden: o.hidden ?? false });

export const commands = [
  cmd('help', 'list commands', '', { builtIn: true, showButton: true }),
  cmd('whoami', 'who I am, in one line', 'sayantan sinharay, frontend engineer in Pune.\ncurrently at HashedIn by Deloitte. open to roles and freelance work.', { showButton: true }),
  cmd('contact', 'email, GitHub, LinkedIn',
    `email     [${EMAIL}](mailto:${EMAIL})\ngithub    [github.com/Sayantansinharay451](https://github.com/Sayantansinharay451)\nlinkedin  [linkedin.com/in/sayantan-sinharay](https://www.linkedin.com/in/sayantan-sinharay)\nrun \`email\` to copy the address, or \`message\` to write to me here`,
    { showButton: true }),
  cmd('email', 'copy my email address', '', { builtIn: true, showButton: true }),
  cmd('resume', 'my resume (PDF)', '', { builtIn: true, showButton: true }),
  cmd('projects', 'selected projects', '', { builtIn: true, showButton: true }),
  cmd('message', 'write to me right here', '', { builtIn: true, showButton: true }),
  cmd('clear', 'clear the screen', '', { builtIn: true, showButton: true }),
  cmd('sudo', 'easter egg: sudo hire-me', '[sudo] password for visitor:\njust kidding, no password needed. run `message` and pick hire.', { hidden: true }),
].map((c, order) => ({ ...c, order }));
