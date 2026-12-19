import { useEffect, useMemo, useState } from 'react';
import { Loader as Loader2, PencilLine, Plus } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import { loadPlatformConfig, CATEGORIES, DEFAULT_PLATFORM_CONFIG, type PlatformConfig } from '@/lib/statistics';
import { loadShifts } from '@/lib/schedule';
import {
  ROLE_PILL_CLASS,
  STAFF_ROLES,
  categoryOfPlatform,
  deleteStaff,
  fmtShiftWindow,
  insertStaff,
  loadStaff,
  updateStaff,
  type StaffMember,
  type StaffRole,
} from '@/lib/staff';
import StaffModal from '@/components/staff/StaffModal';

function roleLabel(role: StaffRole): string {
  return role;
}

export default function Staff() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [shifts, setShifts] = useState<{ id: string; creator_id: string }[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [creatorFilter, setCreatorFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StaffMember | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, staffRes, configRes, shiftsRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadStaff(),
        loadPlatformConfig(),
        loadShifts(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setMembers(staffRes);
      if (configRes) setPlatformConfig(configRes);
      setShifts(shiftsRes.map((s) => ({ id: s.id, creator_id: s.creator_id })));
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const creatorName = (id: string) => creators.find((c) => c.id === id)?.display_name ?? 'Unknown';

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (creatorFilter === 'all') return true;
      return m.assigned_creators.includes(creatorFilter);
    });
  }, [members, roleFilter, creatorFilter]);

  const activeAssignments = useMemo(
    () => members.reduce((sum, m) => sum + m.assigned_creators.length, 0),
    [members]
  );

  const coveredShifts = useMemo(() => {
    if (members.length === 0) return 0;
    const staffCreatorIds = new Set(members.flatMap((m) => m.assigned_creators));
    return shifts.filter((s) => staffCreatorIds.has(s.creator_id)).length;
  }, [members, shifts]);

  const coverage = useMemo(() => {
    return CATEGORIES.map(({ key, title }) => {
      const categoryCreators = creators.map((creator) => {
        const covered = members.some(
          (m) =>
            m.assigned_creators.includes(creator.id) &&
            m.dedicated_platforms.some((p) => categoryOfPlatform(p, platformConfig) === key)
        );
        return { creator, covered };
      });
      const platforms = [
        ...new Set(
          members
            .flatMap((m) => m.dedicated_platforms)
            .filter((p) => categoryOfPlatform(p, platformConfig) === key)
        ),
      ];
      const coveredCount = categoryCreators.filter((c) => c.covered).length;
      return {
        key,
        title,
        platforms,
        total: categoryCreators.length,
        covered: coveredCount,
        uncovered: categoryCreators.filter((c) => !c.covered).map((c) => c.creator),
      };
    });
  }, [creators, members, platformConfig]);

  const openCreate = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditTarget(member);
    setModalOpen(true);
  };

  const handleCreate = async (input: {
    name: string;
    role: StaffRole;
    assigned_creators: string[];
    dedicated_platforms: string[];
    shift_start: string;
    shift_end: string;
    active: boolean;
  }) => {
    const saved = await insertStaff(input);
    if (!saved) return false;
    setMembers((prev) => [...prev, saved]);
    return true;
  };

  const handleUpdate = async (id: string, patch: Partial<{
    name: string;
    role: StaffRole;
    assigned_creators: string[];
    dedicated_platforms: string[];
    shift_start: string;
    shift_end: string;
    active: boolean;
  }>) => {
    const saved = await updateStaff(id, patch);
    if (!saved) return false;
    setMembers((prev) => prev.map((m) => (m.id === id ? saved : m)));
    return true;
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteStaff(id);
    if (ok) setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const activeStaffCount = members.filter((m) => m.active).length;
  const kpis = [
    { label: 'TOTAL STAFF', value: String(activeStaffCount), subtitle: 'Active team members' },
    { label: 'ACTIVE ASSIGNMENTS', value: String(activeAssignments), subtitle: 'Creator-to-platform mappings' },
    { label: 'COVERED SHIFTS', value: String(coveredShifts), subtitle: 'Assigned duty blocks' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Staff Scheduling &amp; Allocation Matrix</h1>
          <p className="mt-2 text-sm text-[#888888]">Team accountability, creator mapping, and platform duty coverage.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Add Staff Member
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load staff data. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Role</h3>
            {(['all', ...STAFF_ROLES] as const).map((role) => (
              <button
                key={role}
                onClick={() => setRoleFilter(role)}
                className={
                  'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                  (roleFilter === role
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {role === 'all' ? 'All Roles' : roleLabel(role)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Model</h3>
            <button
              onClick={() => setCreatorFilter('all')}
              className={
                'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                (creatorFilter === 'all'
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              All Models
            </button>
            {creators.map((creator) => (
              <button
                key={creator.id}
                onClick={() => setCreatorFilter(creator.id)}
                className={
                  'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                  (creatorFilter === creator.id
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {creator.display_name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-3xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">STAFF ALLOCATION MATRIX</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {filteredMembers.length} of {members.length} team member{members.length === 1 ? '' : 's'} shown
          </p>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">
              {members.length === 0 ? 'No staff members added yet' : 'No staff match the selected filters'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-[#888888]">
                  <th className="px-6 py-3 font-medium">Staff Member</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Assigned Creators</th>
                  <th className="px-4 py-3 font-medium">Dedicated Platforms</th>
                  <th className="px-4 py-3 font-medium">Shift / Duty Window</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((member) => (
                  <tr
                    key={member.id}
                    onClick={() => openEdit(member)}
                    className="cursor-pointer border-b border-white/5 text-[#888888] last:border-0 hover:bg-white/[0.03]"
                  >
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF1493]/15 text-sm font-semibold text-[#FF1493]">
                          {member.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="font-medium text-white">{member.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={
                          'inline-block rounded-full border px-3 py-1 text-[10px] ' + ROLE_PILL_CLASS[member.role]
                        }
                      >
                        {member.role}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {member.assigned_creators.length === 0 ? (
                        <span className="text-xs text-[#666666]">None assigned</span>
                      ) : (
                        <span className="flex flex-wrap gap-1.5">
                          {member.assigned_creators.map((id) => (
                            <span
                              key={id}
                              className="rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-xs text-white"
                            >
                              {creatorName(id)}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {member.dedicated_platforms.length === 0 ? (
                        <span className="text-xs text-[#666666]">None set</span>
                      ) : (
                        <span className="flex flex-wrap gap-1.5">
                          {member.dedicated_platforms.map((platform) => {
                            const category = categoryOfPlatform(platform, platformConfig);
                            return (
                              <span
                                key={member.id + platform}
                                className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-xs text-white"
                              >
                                <span
                                  className={
                                    'h-1.5 w-1.5 rounded-full ' +
                                    (category === 'streaming'
                                      ? 'bg-[#FF1493]'
                                      : category === 'off_platform'
                                        ? 'bg-sky-400'
                                        : 'bg-emerald-400')
                                  }
                                />
                                {platform}
                              </span>
                            );
                          })}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">{fmtShiftWindow(member.shift_start, member.shift_end)}</td>
                    <td className="px-4 py-4">
                      <span
                        className={
                          'inline-block rounded-full border px-3 py-1 text-[10px] ' +
                          (member.active
                            ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                            : 'border-white/15 bg-white/5 text-[#888888]')
                        }
                      >
                        {member.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(member);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111111] px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                      >
                        <PencilLine size={12} />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">SHIFT &amp; DUTY COVERAGE SUMMARY</h2>
          <p className="mt-1 text-xs text-[#888888]">
            Which creators and channels are covered, by platform category
          </p>
        </div>

        <div className="grid gap-4 p-6 lg:grid-cols-3">
          {coverage.map((group) => (
            <div key={group.key} className="rounded-xl border border-white/10 bg-[#111111] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-white">{group.title}</h3>
                <span
                  className={
                    'text-xs ' +
                    (group.total > 0 && group.covered === group.total ? 'text-emerald-300' : 'text-[#FF1493]')
                  }
                >
                  {group.covered}/{group.total} creators covered
                </span>
              </div>

              <div className="mt-3">
                <p className="text-[10px] uppercase tracking-wide text-[#666666]">Channels staffed</p>
                {group.platforms.length === 0 ? (
                  <p className="mt-1.5 text-xs text-[#666666]">No staff covering this category yet</p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.platforms.map((platform) => (
                      <span
                        key={group.key + platform}
                        className="rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-xs text-white"
                      >
                        {platform}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 border-t border-white/5 pt-3">
                <p className="text-[10px] uppercase tracking-wide text-[#666666]">Unassigned creators</p>
                {creators.length === 0 ? (
                  <p className="mt-1.5 text-xs text-[#666666]">No creators on the roster</p>
                ) : group.uncovered.length === 0 ? (
                  <p className="mt-1.5 text-xs text-emerald-300">All creators covered</p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.uncovered.map((creator) => (
                      <span
                        key={group.key + creator.id}
                        className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2.5 py-0.5 text-xs text-[#FF1493]"
                      >
                        {creator.display_name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <StaffModal
          open
          creators={creators}
          platformConfig={platformConfig}
          existing={editTarget}
          onClose={() => setModalOpen(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
