'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlignLeft,
  AudioLines,
  Briefcase,
  FolderGit2,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Settings2,
  SquareTerminal,
  UserRound,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { SECTIONS } from '../sections';

const ICONS: Record<string, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  'user-round': UserRound,
  'align-left': AlignLeft,
  briefcase: Briefcase,
  'graduation-cap': GraduationCap,
  'folder-git-2': FolderGit2,
  'square-terminal': SquareTerminal,
  inbox: Inbox,
  'audio-lines': AudioLines,
  'settings-2': Settings2,
  wrench: Wrench,
};

/** Sidebar links; the current section is marked with aria-current (styled as the green bar). `counts` adds a badge, e.g. unread messages. */
export function SideNav({ counts = {} }: { counts?: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin sections">
      {SECTIONS.map((s, i) => {
        const href = s.slug ? `/admin/${s.slug}` : '/admin';
        const current = path === href;
        const Icon = ICONS[s.icon];
        const groupHead =
          s.group && s.group !== SECTIONS[i - 1]?.group ? (
            <div className="group">{s.group}</div>
          ) : null;
        return (
          <span key={href} style={{ display: 'contents' }}>
            {groupHead}
            <Link href={href} aria-current={current ? 'page' : undefined}>
              <Icon className="lucide" aria-hidden="true" />
              {s.label}
              {counts[s.slug] ? (
                <span className="count">
                  {counts[s.slug]}
                  <span className="sr-only"> unread</span>
                </span>
              ) : null}
            </Link>
          </span>
        );
      })}
    </nav>
  );
}

/** "Admin / Projects" at the top of each page. */
export function Crumbs() {
  const path = usePathname();
  const s = SECTIONS.find((x) => (x.slug ? `/admin/${x.slug}` : '/admin') === path);
  return (
    <div className="crumbs">
      Admin / <b>{s?.label ?? 'Not found'}</b>
    </div>
  );
}
