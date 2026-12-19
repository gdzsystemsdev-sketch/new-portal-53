import {
  LayoutDashboard,
  LineChart,
  Wallet,
  CalendarDays,
  Users,
  UserPlus,
  Trophy,
  Library,
  ListChecks,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export interface PageDef {
  path: string;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  cards: number;
}

export const PAGES: PageDef[] = [
  { path: '/dashboard', label: 'Dashboard', title: 'Dashboard', subtitle: 'A high-level overview of the agency at a glance.', icon: LayoutDashboard, cards: 3 },
  { path: '/statistics', label: 'Statistics', title: 'Statistics', subtitle: 'The financial ledger for revenue and spend.', icon: LineChart, cards: 2 },
  { path: '/payouts', label: 'Payouts', title: 'Payouts', subtitle: 'Track creator payouts and payment runs.', icon: Wallet, cards: 2 },
  { path: '/schedule', label: 'Schedule', title: 'Schedule & Calendar', subtitle: 'Everything happening across the agency, week by week.', icon: CalendarDays, cards: 2 },
  { path: '/staff', label: 'Staff', title: 'Staff Matrix', subtitle: 'The team roster, roles, and capacity.', icon: Users, cards: 2 },
  { path: '/onboarding', label: 'Onboarding', title: 'Onboarding Hub', subtitle: 'Bring new clients and teammates up to speed.', icon: UserPlus, cards: 2 },
  { path: '/competitions', label: 'Competitions', title: 'Competitions', subtitle: 'Awards, entries, and submissions to track.', icon: Trophy, cards: 2 },
  { path: '/library', label: 'Library', title: 'Library', subtitle: 'Shared assets, templates, and reference material.', icon: Library, cards: 2 },
  { path: '/tasks', label: 'Tasks', title: 'Future Tasks', subtitle: 'What is queued up next for the agency.', icon: ListChecks, cards: 2 },
  { path: '/model-overview', label: 'Model Overview', title: 'Model Overview', subtitle: 'A full live view of everything a model submitted.', icon: UserRound, cards: 2 },
];

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = PAGES.map((page) => ({
  path: page.path,
  label: page.label,
  icon: page.icon,
}));
