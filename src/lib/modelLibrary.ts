/* Local-only data layer for the Model Resource Library.
   Starter agency guides are bundled here (no network); bookmarks and
   download history persist under minicookies_library_* keys, scoped per
   active creator. Zero Supabase calls. */

export type LibraryCategoryKey =
  | 'platform_setup'
  | 'streaming'
  | 'compliance'
  | 'operations'
  | 'funnel';

export type ResourceFormat = 'Guide' | 'Checklist' | 'Walkthrough' | 'Manual';

export interface ResourceSection {
  heading: string;
  bullets: string[];
}

export interface LibraryResource {
  id: string;
  category: LibraryCategoryKey;
  title: string;
  format: ResourceFormat;
  readTime: string;
  summary: string;
  sections: ResourceSection[];
  takeaways: string[];
}

export const LIBRARY_CATEGORIES: { key: LibraryCategoryKey; title: string; subtitle: string }[] = [
  { key: 'platform_setup', title: 'Platform Setup Manuals', subtitle: 'Step-by-step account setup, OBS & Lovense connection guides' },
  { key: 'streaming', title: 'Streaming Best Practices', subtitle: 'Room energy, tip menu structure & peak-hour retention' },
  { key: 'compliance', title: 'Compliance & Safety Walkthroughs', subtitle: 'Geo-blocking, DMCA protection & platform TOS rules' },
  { key: 'operations', title: 'Operational Checklists', subtitle: 'Pre-stream, daily off-platform & weekly vault checklists' },
  { key: 'funnel', title: 'Performance & Funnel Optimization', subtitle: 'Converting viewers to VIPs, Whales & recurring PPV buyers' },
];

const RESOURCE_BASE: LibraryResource[] = [
  /* ---------- Platform Setup Manuals ---------- */
  {
    id: 'setup-accounts',
    category: 'platform_setup',
    title: 'New Platform Account Setup',
    format: 'Manual',
    readTime: '6 min read',
    summary: 'From signup to first approved stream: every field, verification step, and profile setting to complete.',
    sections: [
      {
        heading: 'Before you start',
        bullets: [
          'Have your government ID and a verification selfie ready — both must be readable and unedited.',
          'Use an email address you check daily; payout and verification notices go there.',
          'Decide your display name and handle now — changing them later can trigger re-verification.',
        ],
      },
      {
        heading: 'Step by step',
        bullets: [
          'Sign up with your legal details exactly as they appear on your ID.',
          'Complete identity verification in one session — abandoned sessions are the #1 cause of rejection.',
          'Fill out every profile field: bio, streaming schedule, and tip menu. Complete profiles rank higher in search.',
          'Upload 10–15 starter photos before going live so visitors see an active, real account.',
          'Set your geo-blocking and privacy preferences before your first broadcast, not after.',
        ],
      },
      {
        heading: 'After approval',
        bullets: [
          'Link the account in your Credentials Vault so the team can support you.',
          'Book your first shift in the Live Streaming Hub within 7 days to keep momentum.',
          'Send your manager a message with your username so it can be added to agency rosters.',
        ],
      },
    ],
    takeaways: [
      'Verification documents: clear, current, and unedited — always.',
      'A complete profile before going live beats fixing it after.',
      'New accounts get a visibility boost in the first weeks — use it.',
    ],
  },
  {
    id: 'setup-obs',
    category: 'platform_setup',
    title: 'OBS Streaming Setup',
    format: 'Manual',
    readTime: '5 min read',
    summary: 'Connect OBS for multi-platform streaming: scenes, encoder settings, and audio that just works.',
    sections: [
      {
        heading: 'One-time setup',
        bullets: [
          'Download OBS from obsproject.com only — never from mirrors or ads.',
          'Run the auto-config wizard, then override the encoder: NVENC (NVIDIA) or x264 at "veryfast".',
          'Set output to 1080p at 6000 kbps, or 720p at 4500 kbps if your upload speed is under 10 Mbps.',
        ],
      },
      {
        heading: 'Scenes that matter',
        bullets: [
          'Scene 1 — Full cam: your main streaming view.',
          'Scene 2 — Just chatting: wider shot for talking segments.',
          'Scene 3 — BRB: a holding image so the stream never shows an empty room.',
        ],
      },
      {
        heading: 'Audio rules',
        bullets: [
          'Desktop audio OFF, microphone ON — viewers should never hear notifications or other tabs.',
          'Add a noise suppression filter (NVIDIA Broadcast or the built-in RNNoise).',
          'Do a 30-second test recording and watch it back before every first stream on new gear.',
        ],
      },
    ],
    takeaways: [
      'Wired internet beats Wi-Fi every single time.',
      'Three scenes are enough — do not overbuild.',
      'Always test-record before going live with new settings.',
    ],
  },
  {
    id: 'setup-toys',
    category: 'platform_setup',
    title: 'Lovense & Interactive Toy Connection',
    format: 'Guide',
    readTime: '4 min read',
    summary: 'Pair your interactive toys with each platform so tips trigger reactions without mid-stream surprises.',
    sections: [
      {
        heading: 'Pairing basics',
        bullets: [
          'Charge the toy fully before streaming — low battery causes dropouts mid-show.',
          "Use the platform's official extension (Lovense Connect or the platform's toy settings page).",
          'Bluetooth is short-range: keep the toy within about 3 meters of your computer or phone.',
        ],
      },
      {
        heading: 'Dial in the levels',
        bullets: [
          'Set low tip amounts to gentle pulses and higher amounts to stronger patterns.',
          'Cap maximum intensity at a level you can actually perform with — comfort sells better than pain.',
          'Enable the on-screen tip alert so the room can see the toy reacting.',
        ],
      },
      {
        heading: 'Show-time habits',
        bullets: [
          'Announce the toy is active in your room topic — it is one of the biggest tip drivers.',
          'Restart the extension if reactions lag; do not troubleshoot on camera.',
          'Keep a backup toy charged if interactive content is a core part of your shows.',
        ],
      },
    ],
    takeaways: [
      'A charged, paired, tested toy before the stream — never during.',
      'Visible reactions plus a room-topic mention multiply interactive tips.',
      'Comfortable intensity levels keep the show going for hours.',
    ],
  },

  /* ---------- Streaming Best Practices ---------- */
  {
    id: 'stream-energy',
    category: 'streaming',
    title: 'Room Energy & On-Camera Presence',
    format: 'Guide',
    readTime: '4 min read',
    summary: 'How to keep the room warm, greet every arrival, and hold attention through slow moments.',
    sections: [
      {
        heading: 'First two minutes',
        bullets: [
          "Open with a plan: tell the room what tonight's goal and show are — a room with a plan stays.",
          'Greet viewers by name as they arrive; name-checks convert lurkers into chatters.',
          'Keep music and your energy slightly higher than feels natural — cameras flatten everything.',
        ],
      },
      {
        heading: 'Holding slow moments',
        bullets: [
          'Never sit in silence: ask questions, run polls, or narrate what you are doing.',
          'Use regulars by name to restart conversations — they will carry the room for you.',
          'Keep your goal bar visible and narrate progress: "only 800 to go until the outfit change."',
        ],
      },
      {
        heading: 'Ending strong',
        bullets: [
          'Close with a teaser for the next stream: theme, day, and time.',
          'Thank top tippers by name at the end — it turns one-time tippers into regulars.',
          'End the stream on the BRB scene, not a dead camera.',
        ],
      },
    ],
    takeaways: [
      'Say the plan out loud at the start of every stream.',
      'Silence is the only real mistake — narrate, ask, engage.',
      'Every stream ends with a teaser for the next one.',
    ],
  },
  {
    id: 'stream-tipmenu',
    category: 'streaming',
    title: 'Tip Menu Structure That Converts',
    format: 'Guide',
    readTime: '5 min read',
    summary: 'Price laddering, menu design, and the tip amounts that reliably move viewers to spend.',
    sections: [
      {
        heading: 'Build a ladder, not a list',
        bullets: [
          'Include a low entry tip (5–15) so spending feels easy the first time.',
          'Add mid-tier items (50–150) that are fun and repeatable — waves, songs, compliments.',
          'Reserve top items (500+) for something special so the ladder gives everyone somewhere to climb.',
        ],
      },
      {
        heading: 'Menu design',
        bullets: [
          'Keep the menu to 8–12 items — long menus paralyze decisions.',
          'Use odd prices like 99 or 155; they read as thoughtful rather than round.',
          'Put your interactive toy and goal items near the top — they drive the most volume.',
        ],
      },
      {
        heading: 'Working the menu',
        bullets: [
          'Read tips aloud with the item name: "Thank you for the song pick!" — it advertises the menu.',
          'When a room goes quiet, mention one specific menu item instead of a generic "tips appreciated."',
          'Update the menu weekly so regulars always see something new.',
        ],
      },
    ],
    takeaways: [
      'Every menu: cheap entry, fun middle, special top.',
      'Announce tips with the item name — it sells the next one.',
      'Fewer, better items beat a wall of options.',
    ],
  },
  {
    id: 'stream-retention',
    category: 'streaming',
    title: 'Peak-Hour Retention Playbook',
    format: 'Guide',
    readTime: '4 min read',
    summary: 'Keep viewers in the room during your highest-traffic windows instead of losing them in the first five minutes.',
    sections: [
      {
        heading: 'Know your peak windows',
        bullets: [
          "Evenings (8 PM–12 AM in your audience's timezone) carry the most traffic — protect these slots.",
          "Check your platform's viewer graph after each stream and shift start times toward the spikes.",
          'Consistency at the same time trains regulars to show up — retention compounds weekly.',
        ],
      },
      {
        heading: 'The first five minutes',
        bullets: [
          'Start fully ready: camera on, toy connected, menu posted. Fumbling kills first impressions.',
          'Have a planned opener so the room never catches you warming up.',
          'Peak-hour viewers browse fast — a strong opening frame is what makes them stay.',
        ],
      },
      {
        heading: 'Structured milestones',
        bullets: [
          'Plan one mini-event every 20–30 minutes: outfit change, game round, or goal reveal.',
          'Announce what is coming next before each break so viewers wait instead of leaving.',
          'Save one "best moment" for the final hour — regulars learn your stream always pays off.',
        ],
      },
    ],
    takeaways: [
      'Same time, same energy, every week — retention is a habit.',
      'Be live-ready before the peak hour, not during it.',
      'A planned event every 30 minutes keeps the room from draining.',
    ],
  },

  /* ---------- Compliance & Safety ---------- */
  {
    id: 'compliance-geo',
    category: 'compliance',
    title: 'Geo-Blocking Walkthrough',
    format: 'Walkthrough',
    readTime: '3 min read',
    summary: 'Block your home country or region on every platform in under ten minutes.',
    sections: [
      {
        heading: 'Where the settings live',
        bullets: [
          'Streaming platforms: Settings → Privacy & Security → Geo-Blocking (name varies slightly by site).',
          'Subscription pages: Settings → Blocking → Blocked Countries.',
          'Social apps: use audience restrictions per post; full account geo-blocking is rarely available.',
        ],
      },
      {
        heading: 'Do it right',
        bullets: [
          'Block your own country first, then neighboring regions you travel to or have family in.',
          "Save a screenshot of each platform's saved block list for your records.",
          'Re-check the lists quarterly — platform updates can reset settings.',
        ],
      },
      {
        heading: 'Limits to know',
        bullets: [
          'Geo-blocking uses IP locations: VPNs can get around it, so never share identifying details on stream.',
          'Tell your manager which regions you blocked so agency promotions respect them.',
        ],
      },
    ],
    takeaways: [
      'Block before your first stream — retroactive blocking does not undo exposure.',
      'Screenshot every saved block list.',
      'Geo-blocking is one layer; never share personal details on camera.',
    ],
  },
  {
    id: 'compliance-dmca',
    category: 'compliance',
    title: 'DMCA & Content Protection',
    format: 'Walkthrough',
    readTime: '4 min read',
    summary: 'What to do when your content appears where it should not — and how to make takedowns stick.',
    sections: [
      {
        heading: 'Prevention first',
        bullets: [
          'Watermark your premium content subtly with your username — it survives re-uploads.',
          'Keep original files in a private folder; only ever publish from your vault.',
          'Search your stage name monthly to catch re-uploads early.',
        ],
      },
      {
        heading: 'Filing a takedown',
        bullets: [
          'Collect the URL(s) of the infringing content and screenshots with dates.',
          'Send your manager the list — the agency files DMCA takedowns through the correct channels.',
          'Most takedowns complete within 3–7 business days; keep the reference numbers.',
        ],
      },
      {
        heading: 'Do not do this',
        bullets: [
          'Never engage with pirates or paywall leakers directly — it escalates and doxxes you.',
          'Never buy "content removal services" from random sellers; most are scams.',
        ],
      },
    ],
    takeaways: [
      'Watermark everything premium.',
      'Document first, then route takedowns through the agency.',
      'Zero direct contact with leakers — ever.',
    ],
  },
  {
    id: 'compliance-tos',
    category: 'compliance',
    title: 'Platform TOS Survival Rules',
    format: 'Guide',
    readTime: '5 min read',
    summary: 'The rules that actually get accounts banned, and the habits that keep yours safe.',
    sections: [
      {
        heading: 'Ban triggers most creators miss',
        bullets: [
          'Mentioning other platforms by name in chat or on your profile — use link hubs instead.',
          'On-camera substance use, even legal in your country, violates most streaming TOS.',
          'Anyone else appearing on camera who is not verified on the account — including "just a hand."',
        ],
      },
      {
        heading: 'Daily safe habits',
        bullets: [
          'Read platform announcements — TOS changes are announced, not hidden.',
          'Keep proof of your age verification emails in case an account flag needs resolving.',
          'Never share account access outside the approved team list in your Credentials Vault.',
        ],
      },
      {
        heading: 'If you get flagged',
        bullets: [
          'Screenshot everything before appealing — panels can lock you out without warning.',
          'Appeal through the official form only, once, with facts and no emotional language.',
          'Tell your manager immediately; parallel escalation through the agency works faster.',
        ],
      },
    ],
    takeaways: [
      'Cross-platform promotion is the #1 accidental ban.',
      'One verified person per camera, always.',
      'Flagged? Document, appeal once, and loop in your manager.',
    ],
  },

  /* ---------- Operational Checklists ---------- */
  {
    id: 'ops-prestream',
    category: 'operations',
    title: 'Pre-Stream Checklist',
    format: 'Checklist',
    readTime: '2 min read',
    summary: 'The 10-minute routine before every stream so the first five minutes always look professional.',
    sections: [
      {
        heading: 'Tech (5 minutes)',
        bullets: [
          'Internet speed test passed (wired connection preferred).',
          'Camera angle checked, lens wiped, lighting tested on camera.',
          'Microphone level checked; toy connected and responding to a test tip.',
        ],
      },
      {
        heading: 'Room & self (3 minutes)',
        bullets: [
          'Background tidy, nothing personal or identifying visible.',
          'Water within reach, phone on silent, notifications off.',
          "Outfit and lighting match tonight's planned theme.",
        ],
      },
      {
        heading: 'Stream plan (2 minutes)',
        bullets: [
          'Goal amount and tip menu posted.',
          'Opener and first mini-event decided.',
          'BRB scene ready in case of interruptions.',
        ],
      },
    ],
    takeaways: [
      'Ten minutes of prep protects a four-hour stream.',
      'Test the toy with a real test tip, not the settings page alone.',
      'Know your opener before you go live — never improvise the first impression.',
    ],
  },
  {
    id: 'ops-offplatform',
    category: 'operations',
    title: 'Daily Off-Platform Checklist',
    format: 'Checklist',
    readTime: '3 min read',
    summary: 'A 30-minute daily routine for WhatsApp, Telegram, and Snapchat that keeps chatters warm.',
    sections: [
      {
        heading: 'Morning (10 minutes)',
        bullets: [
          "Post one morning selfie or voice note from today's Content Folder.",
          'Reply to every overnight message — unanswered first messages rarely recover.',
          'Post one Live Update so chatters know what you are doing today.',
        ],
      },
      {
        heading: 'Evening (15 minutes)',
        bullets: [
          'Send one personalized message to each VIP and Whale from your notes.',
          'Offer one specific piece of content to warm conversations — never a generic mass blast.',
          'Update chatter notes with anything worth remembering for tomorrow.',
        ],
      },
      {
        heading: 'Weekly hygiene (5 minutes, once a week)',
        bullets: [
          'Archive conversations that went cold; focus energy on active chatters.',
          'Review which content got replies this week and request more of it.',
        ],
      },
    ],
    takeaways: [
      'Reply speed matters more than message volume.',
      'One personal touch per VIP per day is the whole job.',
      "Notes on chatters make tomorrow's messages feel personal.",
    ],
  },
  {
    id: 'ops-vault',
    category: 'operations',
    title: 'Weekly Vault Checklist',
    format: 'Checklist',
    readTime: '3 min read',
    summary: 'A 20-minute weekly routine to keep your content vault stocked, organized, and ready to sell.',
    sections: [
      {
        heading: 'Stock check (10 minutes)',
        bullets: [
          "Every platform folder has at least this week's planned content uploaded.",
          'PPV sets match your current scripts — shoot what the funnel needs next.',
          'VIP and Whale folders: every item labeled with fan name and description.',
        ],
      },
      {
        heading: 'Quality pass (5 minutes)',
        bullets: [
          'Preview every upload — check framing, audio, and that nothing personal is visible.',
          'Remove or re-shoot anything below the quality of your best-performing set.',
        ],
      },
      {
        heading: 'Plan next week (5 minutes)',
        bullets: [
          "Pick next week's PPV theme from your Ideas list.",
          'Note which sets sold best and request similar content ideas from your manager.',
        ],
      },
    ],
    takeaways: [
      'A stocked vault means never scrambling before a stream.',
      'Label VIP and Whale files every time — no exceptions.',
      "Let last week's sales pick next week's shoots.",
    ],
  },

  /* ---------- Funnel Optimization ---------- */
  {
    id: 'funnel-viewers',
    category: 'funnel',
    title: 'Converting Viewers to Paying Fans',
    format: 'Guide',
    readTime: '6 min read',
    summary: 'The five-step path from first-time viewer to first tip, and where most creators lose people.',
    sections: [
      {
        heading: 'The path',
        bullets: [
          'Attention: a strong opening frame and room topic earn the click.',
          'Contact: greet by name within their first minute — being seen is the hook.',
          'Conversation: ask a question and remember the answer; personal chat precedes every tip.',
          'Invitation: suggest one specific, low-price menu item that fits the conversation.',
          'Recognition: thank them by name and reference what their tip unlocked.',
        ],
      },
      {
        heading: 'Where creators lose people',
        bullets: [
          'Skipping straight to "tip me" with no conversation — nobody pays a stranger.',
          'Generic greetings ("hi guys") that give no one a reason to feel seen.',
          "Ignoring small tippers: today's 15-token tipper is next month's regular when remembered.",
        ],
      },
      {
        heading: 'Make it repeatable',
        bullets: [
          'Track regulars names and preferences in your Notes — recognition is the product.',
          'Give every stream the same five-step treatment; the funnel works when it is consistent.',
        ],
      },
    ],
    takeaways: [
      'Conversation always comes before the ask.',
      'Small tips remembered become large tips later.',
      'Recognition — not content — is what people pay for first.',
    ],
  },
  {
    id: 'funnel-vips',
    category: 'funnel',
    title: 'Building VIPs & Whales',
    format: 'Guide',
    readTime: '5 min read',
    summary: 'Identify high-value chatters early, then grow them with the right mix of access and attention.',
    sections: [
      {
        heading: 'Spot them early',
        bullets: [
          'Signals: they return day after day, remember personal details, and tip without being asked.',
          'Anyone who spends consistently for two weeks is a VIP candidate — start treating them like one.',
          'Log every candidate in your Notes with what they like and their boundaries.',
        ],
      },
      {
        heading: 'Grow the relationship',
        bullets: [
          'Offer escalating exclusives: first-look content, custom voice notes, priority replies.',
          'Match their investment — respond faster, remember more, and personalize every message.',
          'Set expectations gently: consistent VIPs get consistency back, which is why they stay.',
        ],
      },
      {
        heading: 'Keep it sustainable',
        bullets: [
          'Boundaries from your Privacy settings apply to VIPs too — exclusivity never means crossing limits.',
          'A handful of well-maintained VIP relationships out-earns dozens of cold chats.',
        ],
      },
    ],
    takeaways: [
      'Two weeks of consistent spending = VIP treatment starts.',
      'Personalization is the product; escalation is the path.',
      'Protect your boundaries — VIP status never overrides them.',
    ],
  },
  {
    id: 'funnel-ppv',
    category: 'funnel',
    title: 'Recurring PPV Buyer System',
    format: 'Guide',
    readTime: '5 min read',
    summary: 'Turn one-time PPV buyers into repeat customers with sequencing, follow-ups, and set design.',
    sections: [
      {
        heading: 'Design sets to ladder',
        bullets: [
          'Shoot every set in visible steps: clothed opener, middle escalation, premium finale.',
          'End each set with a natural "next step" teaser that links to another set in your vault.',
          'Price the ladder so the second purchase is easier than the first.',
        ],
      },
      {
        heading: 'The follow-up sale',
        bullets: [
          'Within 48 hours of a purchase, send a personal message referencing what they bought.',
          'Offer one specific related set — "you liked the lingerie set, the shower set continues it."',
          'Never mass-blast buyers; the follow-up must feel one-to-one to convert.',
        ],
      },
      {
        heading: 'Build the habit',
        bullets: [
          'Release new PPV on a predictable schedule so buyers check in weekly.',
          'Track who buys what in your Notes; patterns tell you exactly what to shoot next.',
          'Reward repeat buyers with occasional exclusive extras — retention beats constant prospecting.',
        ],
      },
    ],
    takeaways: [
      'Every set ends by selling the next set.',
      'The 48-hour personal follow-up is where the repeat sale lives.',
      'Predictable drops create predictable income.',
    ],
  },
];

export function resourcesForCategory(category: LibraryCategoryKey): LibraryResource[] {
  return RESOURCE_BASE.filter((resource) => resource.category === category);
}

export function allResources(): LibraryResource[] {
  return RESOURCE_BASE;
}

/* ---------- Bookmarks & download history ---------- */

import { readKV, writeKV } from '@/lib/snapshotStore';

function key(creatorId: string, name: string): string {
  return 'minicookies_library_' + creatorId + '_' + name;
}

function readArray(storageKey: string): string[] {
  const parsed = readKV<unknown>(storageKey, null);
  return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
}

function writeArray(storageKey: string, ids: string[]): boolean {
  return writeKV(storageKey, ids);
}

export function loadBookmarks(creatorId: string): string[] {
  return readArray(key(creatorId, 'bookmarks'));
}

export function saveBookmarks(creatorId: string, ids: string[]): boolean {
  return writeArray(key(creatorId, 'bookmarks'), ids);
}

export function loadDownloadHistory(creatorId: string): string[] {
  return readArray(key(creatorId, 'downloads'));
}

export function saveDownloadHistory(creatorId: string, ids: string[]): boolean {
  return writeArray(key(creatorId, 'downloads'), ids);
}

/* ---------- Download copy builder ---------- */

export function buildResourceTextFile(resource: LibraryResource): string {
  const divider = '='.repeat(56);
  const lines: string[] = [
    'MINI COOKIES - CREATOR RESOURCE LIBRARY',
    divider,
    resource.title,
    'Format: ' + resource.format + '  |  ' + resource.readTime,
    '',
    'SUMMARY',
    resource.summary,
    '',
  ];
  for (const section of resource.sections) {
    lines.push(section.heading.toUpperCase(), '- - - - - - - - - - - -');
    for (const bullet of section.bullets) lines.push(' - ' + bullet);
    lines.push('');
  }
  lines.push('KEY TAKEAWAYS', '- - - - - - - - - - - -');
  for (const takeaway of resource.takeaways) lines.push(' * ' + takeaway);
  lines.push('', 'Saved locally from your Creator Resource Library.');
  return lines.join('\n');
}

export function downloadResourceTextFile(resource: LibraryResource): boolean {
  try {
    const blob = new Blob([buildResourceTextFile(resource)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = resource.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
