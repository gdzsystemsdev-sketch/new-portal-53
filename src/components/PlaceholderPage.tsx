import type { PageDef } from '@/lib/pages';

export default function PlaceholderPage({ page }: { page: PageDef }) {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white">{page.title}</h1>
        <p className="mt-2 text-sm text-[#888888]">{page.subtitle}</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {Array.from({ length: page.cards }, (_, i) => (
          <div
            key={i}
            className="min-h-[220px] rounded-2xl border border-white/10 bg-[#0A0A0A] p-6"
          >
            <div className="h-3 w-24 rounded-full bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
