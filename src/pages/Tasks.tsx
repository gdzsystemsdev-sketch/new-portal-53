import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, Loader as Loader2, PencilLine, Plus, Trash2 } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import {
  PRIORITY_PILL_CLASS,
  STATUS_PILL_CLASS,
  STATUS_SELECTOR_CLASS,
  TYPE_LABEL,
  TYPE_PILL_CLASS,
  deleteTask,
  fmtDueDate,
  insertTask,
  isOverdue,
  loadTasks,
  updateTask,
  type NewTaskInput,
  type TaskItem,
  type TaskStatus,
} from '@/lib/tasks';
import TaskModal from '@/components/tasks/TaskModal';

type CreatorFilter = 'all' | 'agency' | string;
type StatusFilter = 'All' | TaskStatus;

interface TaskRowProps {
  item: TaskItem;
  creatorName: (id: string | null) => string;
  expanded: boolean;
  onToggleExpand: () => void;
  onStatusChange: (item: TaskItem, status: TaskStatus) => void;
  onToggleChecklistItem: (item: TaskItem, itemId: string) => void;
  onEdit: (item: TaskItem) => void;
  onDelete: (id: string) => void;
}

function TaskRow({
  item,
  creatorName,
  expanded,
  onToggleExpand,
  onStatusChange,
  onToggleChecklistItem,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const checklist = item.checklist ?? [];
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length === 0 ? 0 : Math.round((doneCount / checklist.length) * 100);
  const overdue = isOverdue(item);

  return (
    <div className="border-b border-white/5 px-6 py-4 transition-colors last:border-0 hover:bg-white/[0.02]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                'inline-block rounded-full border px-2.5 py-0.5 text-[10px] ' +
                (TYPE_PILL_CLASS[item.item_type] ?? TYPE_PILL_CLASS.task)
              }
            >
              {TYPE_LABEL[item.item_type] ?? item.item_type}
            </span>
            <h3 className="truncate text-sm font-semibold text-white">{item.title}</h3>
            <span
              className={
                'inline-block rounded-full border px-2.5 py-0.5 text-[10px] ' +
                (PRIORITY_PILL_CLASS[item.priority] ?? PRIORITY_PILL_CLASS.Low)
              }
            >
              {item.priority}
            </span>
            {overdue && (
              <span className="inline-block rounded-full border border-red-400/30 bg-red-400/10 px-2.5 py-0.5 text-[10px] text-red-300">
                Overdue
              </span>
            )}
          </div>
          {item.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#888888]">{item.description}</p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#888888]">
            <span className="rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-white">
              {creatorName(item.creator_id)}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays size={11} />
              <span className={overdue ? 'text-red-300' : ''}>{fmtDueDate(item.due_date)}</span>
            </span>
            {checklist.length > 0 && (
              <button
                onClick={onToggleExpand}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111111] px-2.5 py-1 text-[11px] transition-colors hover:border-white/25 hover:text-white"
              >
                {doneCount}/{checklist.length} checklist
                {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
              </button>
            )}
          </div>

          {checklist.length > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#FF1493] transition-all duration-500"
                  style={{ width: pct + '%' }}
                />
              </div>
              <span className="text-[11px] text-white">{pct}%</span>
            </div>
          )}

          {expanded && checklist.length > 0 && (
            <div className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-[#111111] p-3">
              {checklist.map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => onToggleChecklistItem(item, sub.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/5"
                >
                  <span className={sub.done ? 'text-[#666666] line-through' : 'text-white'}>
                    {sub.label}
                  </span>
                  <span
                    className={
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ' +
                      (sub.done ? 'border-emerald-400 bg-emerald-400/20' : 'border-white/20')
                    }
                  >
                    {sub.done && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2.5">
          <div className="flex items-center gap-1.5">
            {(['To Do', 'In Progress', 'Completed'] as TaskStatus[]).map((status) => {
              const active = item.status === status;
              return (
                <button
                  key={status}
                  onClick={() => onStatusChange(item, status)}
                  className={
                    'rounded-full border px-2.5 py-1 text-[10px] transition-colors ' +
                    (active
                      ? STATUS_SELECTOR_CLASS[status]
                      : 'border-white/10 bg-black/40 text-[#555555] hover:border-white/25 hover:text-white')
                  }
                >
                  {status}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(item)}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111111] px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
            >
              <PencilLine size={12} />
              Edit
            </button>
            <button
              onClick={() => onDelete(item.id)}
              aria-label={'Delete ' + item.title}
              className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Tasks() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [items, setItems] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [creatorFilter, setCreatorFilter] = useState<CreatorFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TaskItem | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, tasksRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadTasks(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setItems(tasksRes);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const creatorName = (id: string | null) => {
    if (!id) return 'Agency-Wide';
    return creators.find((c) => c.id === id)?.display_name ?? 'Unknown Creator';
  };

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (creatorFilter === 'agency' && item.creator_id !== null) return false;
        if (creatorFilter !== 'all' && creatorFilter !== 'agency' && item.creator_id !== creatorFilter)
          return false;
        if (statusFilter !== 'All' && item.status !== statusFilter) return false;
        return true;
      }),
    [items, creatorFilter, statusFilter]
  );

  const kpis = useMemo(
    () => ({
      open: items.filter((i) => i.item_type === 'task' && i.status !== 'Completed').length,
      goals: items.filter((i) => i.item_type === 'goal' && i.status !== 'Completed').length,
      completed: items.filter((i) => i.status === 'Completed').length,
    }),
    [items]
  );

  const sortedItems = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const statusRank = (s: TaskStatus) => (s === 'Completed' ? 1 : 0);
        if (statusRank(a.status) !== statusRank(b.status)) return statusRank(a.status) - statusRank(b.status);
        const dateA = a.due_date || '9999-12-31';
        const dateB = b.due_date || '9999-12-31';
        return dateA.localeCompare(dateB);
      }),
    [filtered]
  );

  const openCreate = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (item: TaskItem) => {
    setEditTarget(item);
    setModalOpen(true);
  };

  const handleCreate = async (input: NewTaskInput) => {
    const saved = await insertTask(input);
    if (!saved) return false;
    setItems((prev) => [saved, ...prev]);
    return true;
  };

  const handleUpdate = async (id: string, patch: Partial<NewTaskInput>) => {
    const saved = await updateTask(id, patch);
    if (!saved) return false;
    setItems((prev) => prev.map((i) => (i.id === id ? saved : i)));
    return true;
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteTask(id);
    if (ok) setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleStatusChange = async (item: TaskItem, status: TaskStatus) => {
    if (item.status === status) return;
    const saved = await updateTask(item.id, { status });
    if (saved) setItems((prev) => prev.map((i) => (i.id === item.id ? saved : i)));
  };

  const handleToggleChecklistItem = async (item: TaskItem, itemId: string) => {
    const next = (item.checklist ?? []).map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    const saved = await updateTask(item.id, { checklist: next });
    if (saved) setItems((prev) => prev.map((i) => (i.id === item.id ? saved : i)));
  };

  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const pillClass = (active: boolean) =>
    'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
    (active
      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white');

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold uppercase tracking-tight text-white">
            Future Goals &amp; Actionable Tasks
          </h1>
          <p className="mt-2 text-sm text-[#888888]">
            Creator growth milestones, operational tasks, and deadline tracking
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Create Task / Goal
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load tasks. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Creator</h3>
            <button onClick={() => setCreatorFilter('all')} className={pillClass(creatorFilter === 'all')}>
              All Models
            </button>
            <button onClick={() => setCreatorFilter('agency')} className={pillClass(creatorFilter === 'agency')}>
              Agency-Wide
            </button>
            {creators.map((creator) => (
              <button
                key={creator.id}
                onClick={() => setCreatorFilter(creator.id)}
                className={pillClass(creatorFilter === creator.id)}
              >
                {creator.display_name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Status</h3>
            {(['All', 'To Do', 'In Progress', 'Completed'] as StatusFilter[]).map((status) => (
              <button key={status} onClick={() => setStatusFilter(status)} className={pillClass(statusFilter === status)}>
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'OPEN TASKS', value: String(kpis.open), subtitle: 'Active action items' },
          { label: 'FUTURE GOALS', value: String(kpis.goals), subtitle: 'Milestone targets' },
          { label: 'COMPLETED', value: String(kpis.completed), subtitle: 'Finished items' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-3xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">TASKS &amp; GOALS BOARD</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {filtered.length} of {items.length} item{items.length === 1 ? '' : 's'} shown
          </p>
        </div>

        {items.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">
              No tasks or goals created yet — click + Create Task / Goal to add one
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">No items match the selected filters</p>
          </div>
        ) : (
          <div>
            {sortedItems.map((item) => (
              <TaskRow
                key={item.id}
                item={item}
                creatorName={creatorName}
                expanded={expandedIds.has(item.id)}
                onToggleExpand={() => toggleExpand(item.id)}
                onStatusChange={handleStatusChange}
                onToggleChecklistItem={handleToggleChecklistItem}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <TaskModal
          open
          creators={creators}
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
