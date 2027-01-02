/**
 * What pages receive from the data layer: plain, serializable objects with a string `id`.
 * No Mongoose documents, ObjectIds or Dates, so they can be passed straight to Client Components.
 * (This file has no server-only import on purpose: Client Components may import these types.)
 */
export type SocialLink = { label: string; url: string };

export type SiteSettings = {
  name: string;
  heroLine: string;
  email: string;
  hireSubject: string;
  freelanceSubject: string;
  socials: SocialLink[];
  brand: string;
  place: { city: string; lat: number; lon: number } | null;
  location: string; // status-bar text, e.g. "Pune 18.5°N"
  footerLine: string; // the "// …" line in the footer; '' hides it
  timeZone: string; // IANA zone for the footer's local time; '' hides it
  seoTitle: string;
  seoDescription: string;
  description: string;
  showNowPlaying: boolean;
  analyticsEnabled: boolean;
  hasResume: boolean;
  updatedAt: string; // ISO date of the last save (sitemap lastModified)
};

export type ResultItem = { id: string; value: string; was: string; caption: string; countFrom: number | null; countTo: number | null; visible: boolean };

export type Job = {
  id: string;
  company: string;
  role: string;
  start: string; // "YYYY-MM"
  end: string | null;
  current: boolean;
  roles: { title: string; start: string }[]; // newest first; roles[0].title === role
  commits: { prefix: string; message: string }[];
  highlights: string[];
  tech: string[];
};

export type SkillGroup = { id: string; group: string; items: string[] };
export type Degree = { id: string; institution: string; startYear: number; endYear: number | null; degree: string; note: string };

export type ProjectKind = 'work' | 'side' | 'college';
export type ProjectStatus = 'starting' | 'in progress' | 'done';
export type ProjectItem = {
  id: string;
  name: string;
  kind: ProjectKind;
  summary: string; // one line, shown under the list while hovering
  status: ProjectStatus | null;
  stack: string;
  description: string;
  tech: string[];
  liveUrl: string | null;
  codeUrl: string | null;
  private: boolean;
  featured: boolean;
  archived: boolean;
};

export type TerminalCommand = { id: string; name: string; help: string; output: string; builtIn: boolean; showButton: boolean; hidden: boolean };
