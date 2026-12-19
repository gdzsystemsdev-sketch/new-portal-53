import {
  Megaphone,
  BookOpen,
  Video,
  MessageCircle,
  Heart,
  LineChart,
  KeyRound,
  Trophy,
  Library,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface ModelPageDef {
  path: string;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

export const MODEL_PAGES: ModelPageDef[] = [
  {
    path: '/model/updates',
    label: 'Updates',
    title: 'Updates',
    subtitle: 'Notes & briefings from the Mini Cookies team.',
    icon: Megaphone,
  },
  {
    path: '/model/onboarding',
    label: 'Onboarding',
    title: 'Onboarding',
    subtitle: 'Welcome screen & your mandatory interactive setup checklist.',
    icon: BookOpen,
  },
  {
    path: '/model/streaming',
    label: 'Live Streaming Hub',
    title: 'Live Streaming Hub',
    subtitle: 'Shift booking, stream ideas, content vault & emergency support.',
    icon: Video,
  },
  {
    path: '/model/off-platform',
    label: 'Off-Platform Apps',
    title: 'Off-Platform Apps',
    subtitle: 'WhatsApp, Telegram, Snapchat & messaging updates vault.',
    icon: MessageCircle,
  },
  {
    path: '/model/subscriptions',
    label: 'OnlyFans & Subscriptions',
    title: 'OnlyFans & Subscriptions',
    subtitle: 'Scripts, PPV ideas, fan notes & subscription vault.',
    icon: Heart,
  },
  {
    path: '/model/statistics',
    label: 'Statistics & Earnings',
    title: 'Statistics & Earnings',
    subtitle: 'Personal earnings, platform breakdowns, payout tracker & goals.',
    icon: LineChart,
  },
  {
    path: '/model/credentials',
    label: 'Credentials Vault',
    title: 'Credentials Vault',
    subtitle: 'Assigned platform logins, emails, passwords & verification status.',
    icon: KeyRound,
  },
  {
    path: '/model/competitions',
    label: 'Competitions',
    title: 'Competitions',
    subtitle: 'Active agency challenges, leaderboards & luxury rewards.',
    icon: Trophy,
  },
  {
    path: '/model/library',
    label: 'Resource Library',
    title: 'Resource Library',
    subtitle: 'Downloadable PDF guides, scripts & setup manuals.',
    icon: Library,
  },
  {
    path: '/model/settings',
    label: 'Settings & Preferences',
    title: 'Settings & Preferences',
    subtitle: 'Manage your profile, payout details, equipment & space, and privacy preferences.',
    icon: Wallet,
  },
];
