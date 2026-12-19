import type { LucideIcon } from 'lucide-react';
import { Hammer } from 'lucide-react';

interface ModelPageShellProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}

export default function ModelPageShell({ icon: Icon, title, subtitle }: ModelPageShellProps) {
  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]">
            <Icon size={20} />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-white">{title}</h1>
        </div>
        <p className="mt-2 text-sm text-[#888888]">{subtitle}</p>
      </div>

      <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 text-[#888888]">
          <Hammer size={20} />
        </span>
        <p className="text-sm font-medium text-white">Ready to build</p>
        <p className="max-w-sm text-xs leading-relaxed text-[#666666]">
          This page is scaffolded and waiting for its features. Nothing is tracked here yet.
        </p>
      </div>
    </div>
  );
}
