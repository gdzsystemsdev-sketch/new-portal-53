interface ProfileFieldSectionProps {
  title: string;
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
}

export default function ProfileFieldSection({ title, options, selected, onToggle }: ProfileFieldSectionProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
      <h4 className="text-sm font-medium text-white">{title}</h4>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              onClick={() => onToggle(option)}
              className={
                'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
                (active
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              {option}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-[#666666]">
        {selected.length > 0 ? selected.length + ' selected' : 'Not submitted yet'}
      </p>
    </div>
  );
}
