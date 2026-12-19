import { LogOut, Menu } from 'lucide-react';

export type PortalRole = 'admin' | 'model';

interface TopNavProps {
  onOpenMenu: () => void;
  role: PortalRole;
  onRoleChange: (role: PortalRole) => void;
}

export default function TopNav({ onOpenMenu, role, onRoleChange }: TopNavProps) {
  const pill = (active: boolean) =>
    'rounded-full px-4 py-1.5 text-xs font-medium transition-colors ' +
    (active ? 'bg-[#FF1493] text-white' : 'text-[#888888] hover:text-white');

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 backdrop-blur">
      <div className="flex h-16 w-full items-center gap-3 px-5 sm:px-8 lg:px-12">
        <button
          onClick={onOpenMenu}
          aria-label="Open menu"
          className="flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-sm text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
        >
          <Menu size={15} />
          <span className="hidden sm:inline">Menu</span>
        </button>

        <span className="shrink-0 text-lg font-semibold tracking-tight text-white">
          Mini Cookies<span className="text-[#FF1493]">.</span>
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-3">
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[#111111] p-1">
            <button onClick={() => onRoleChange('admin')} className={pill(role === 'admin')}>
              Admin
            </button>
            <button onClick={() => onRoleChange('model')} className={pill(role === 'model')}>
              Model
            </button>
          </div>
          <button
            onClick={() => {}}
            aria-label="Logout"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <LogOut size={15} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
