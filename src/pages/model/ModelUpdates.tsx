import { useEffect, useState } from 'react';
import { Megaphone, Video, MessageCircle, Heart, Globe, User, Users } from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import {
  UPDATE_SECTIONS,
  loadAllSections,
  formatNoteTimestamp,
  type UpdateNote,
  type UpdateSection,
} from '@/lib/modelUpdates';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

const SECTION_ICONS: Record<UpdateSection, React.ComponentType<{ size?: number | string; className?: string }>> = {
  'Streaming Platforms': Video,
  'Off-Platforms': MessageCircle,
  'Subscription Platforms': Heart,
  'Mini Cookies Portal': Globe,
  Personal: User,
};

function NoteCard({ note }: { note: UpdateNote }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/40 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs font-medium text-[#FF1493]">
          {safeTrim(note.tag) || 'Update'}
        </span>
        <span className="shrink-0 text-xs text-[#666666]">{formatNoteTimestamp(note.updatedAt)}</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-white">{note.text}</p>
    </div>
  );
}

export default function ModelUpdates() {
  const portal = useModelPortal();
  const creatorId = safeTrim(portal?.creatorId) || '';
  const [sections, setSections] = useState<Record<UpdateSection, UpdateNote[]> | null>(null);

  useEffect(() => {
    if (!creatorId) {
      setSections(null);
      return;
    }
    const rebuild = () => setSections(loadAllSections(creatorId));
    rebuild();
    const unsubscribe = subscribe(rebuild);
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key.startsWith('minicookies_')) rebuild();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [creatorId]);

  if (!creatorId) {
    return (
      <div>
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]">
              <Megaphone size={20} />
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-white">Updates</h1>
          </div>
          <p className="mt-2 text-sm text-[#888888]">Notes & briefings from the Mini Cookies team.</p>
        </div>
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A]">
          <Users size={28} className="text-[#444444]" />
          <p className="text-sm text-[#888888]">Pick a model above to see their updates.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]">
            <Megaphone size={20} />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Updates</h1>
        </div>
        <p className="mt-2 text-sm text-[#888888]">
          Notes & briefings from the Mini Cookies team — new fans, high spenders, content ideas & reminders.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {UPDATE_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section];
          const notes = sections?.[section] ?? [];
          return (
            <section key={section} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF1493]/15 text-[#FF1493]">
                  <Icon size={16} />
                </span>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-white">{section}</h2>
                  <p className="mt-0.5 text-xs text-[#888888]">
                    {notes.length === 1 ? '1 update' : notes.length + ' updates'} · read-only
                  </p>
                </div>
              </div>
              {notes.length === 0 ? (
                <p className="rounded-lg border border-white/5 bg-black/40 px-4 py-3 text-sm text-[#666666]">No updates yet</p>
              ) : (
                <div className="space-y-3">
                  {notes.map((note) => (
                    <NoteCard key={note.id} note={note} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
