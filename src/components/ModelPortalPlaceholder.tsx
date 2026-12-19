import type { LucideIcon } from 'lucide-react';
import { Sparkles } from 'lucide-react';

interface ModelPortalPlaceholderProps {
  icon: LucideIcon;
  label: string;
}

export default function ModelPortalPlaceholder({ icon, label }: ModelPortalPlaceholderProps) {
  const Icon = icon;
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF1493]/15 text-[#FF1493]">
        <Icon size={26} />
      </span>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Model Portal</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#888888]">
          Model Portal — Ready to build Model pages. You are viewing the portal as a model; the
          {label} view will live here once Model pages are added.
        </p>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-4 py-1.5 text-xs text-[#FF1493]">
        <Sparkles size={12} />
        Coming soon
      </span>
    </div>
  );
}
