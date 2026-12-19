import { useEffect, useState } from 'react';
import { X, Loader as Loader2, Trash2, Plus } from 'lucide-react';
import type { Creator } from '@/lib/supabase';
import {
  ITEM_TYPES,
  PRIORITIES,
  TASK_STATUSES,
  type ChecklistItem,
  type ItemType,
  type NewTaskInput,
  type Priority,
  type TaskItem,
  type TaskStatus,
} from '@/lib/tasks';

interface TaskModalProps {
  open: boolean;
  creators: Creator[];
  existing: TaskItem | null;
  onClose: () => void;
  onCreate: (input: NewTaskInput) => Promise<boolean>;
  onUpdate: (id: string, patch: Partial<NewTaskInput>) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

export default function TaskModal({
  open,
  creators,
  existing,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [itemType, setItemType] = useState<ItemType>('task');
  const [creatorId, setCreatorId] = useState<string>('agency');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [checklistDraft, setChecklistDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description);
      setItemType(existing.item_type);
      setCreatorId(existing.creator_id ?? 'agency');
      setPriority(existing.priority);
      setDueDate(existing.due_date);
      setStatus(existing.status);
      setChecklist(existing.checklist ?? []);
    } else {
      setTitle('');
      setDescription('');
      setItemType('task');
      setCreatorId('agency');
      setPriority('Medium');
      setDueDate('');
      setStatus('To Do');
      setChecklist([]);
    }
    setChecklistDraft('');
    setError(null);
  }, [open, existing]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const addChecklistItem = () => {
    const label = checklistDraft.trim();
    if (!label) return;
    setChecklist((prev) => [...prev, { id: crypto.randomUUID(), label, done: false }]);
    setChecklistDraft('');
  };

  const removeChecklistItem = (id: string) =>
    setChecklist((prev) => prev.filter((c) => c.id !== id));

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const payload: NewTaskInput = {
      title: title.trim(),
      description: description.trim(),
      item_type: itemType,
      creator_id: creatorId === 'agency' ? null : creatorId,
      priority,
      due_date: dueDate,
      status,
      checklist,
    };
    const ok = existing ? await onUpdate(existing.id, payload) : await onCreate(payload);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the item. Please try again.');
    }
  };

  const handleDelete = async () => {
    if (!existing || deleting) return;
    setDeleting(true);
    await onDelete(existing.id);
    setDeleting(false);
    onClose();
  };

  const valid = title.trim() !== '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Edit task or goal' : 'Create task or goal'}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">
              {existing ? 'Edit Task / Goal' : 'Create Task / Goal'}
            </h3>
            <p className="mt-1 text-xs text-[#888888]">
              {existing ? 'Update the details, status, or checklist.' : 'Add an actionable task or a long-term goal.'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Title</label>
            <input
              className={fieldClass}
              placeholder="e.g. Refresh media kit before Q1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Description</label>
            <textarea
              className={fieldClass + ' min-h-[70px] resize-y'}
              placeholder="Optional context for this item"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Type</label>
            <div className="grid grid-cols-2 gap-2">
              {ITEM_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setItemType(t)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (itemType === t
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {t === 'task' ? 'Actionable Task' : 'Future Goal'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Assigned Creator</label>
            <select
              className={fieldClass}
              value={creatorId}
              onChange={(e) => setCreatorId(e.target.value)}
            >
              <option value="agency" className="bg-[#111111]">Agency-Wide</option>
              {creators.map((creator) => (
                <option key={creator.id} value={creator.id} className="bg-[#111111]">
                  {creator.display_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Priority</label>
              <div className="grid grid-rows-3 gap-1.5">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPriority(p)}
                    className={
                      'rounded-lg border px-2 py-1.5 text-xs transition-colors ' +
                      (priority === p
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Due Date</label>
              <input
                type="date"
                className={fieldClass}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Status</label>
              <div className="grid grid-rows-3 gap-1.5">
                {TASK_STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(s)}
                    className={
                      'rounded-lg border px-2 py-1.5 text-xs transition-colors ' +
                      (status === s
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Sub-Checklist (optional)</label>
            <div className="flex gap-2">
              <input
                className={fieldClass}
                placeholder="Add a checklist item and press Enter"
                value={checklistDraft}
                onChange={(e) => setChecklistDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChecklistItem();
                  }
                }}
              />
              <button
                onClick={addChecklistItem}
                className="shrink-0 rounded-lg border border-white/10 bg-[#111111] px-3 py-2.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
              >
                <Plus size={14} />
              </button>
            </div>
            {checklist.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {checklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-white"
                  >
                    <span className="truncate">{item.label}</span>
                    <button
                      onClick={() => removeChecklistItem(item.id)}
                      aria-label={'Remove ' + item.label}
                      className="ml-2 rounded p-0.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
                    >
                      <Trash2 size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          {existing ? (
            <button
              onClick={handleDelete}
              disabled={deleting || saving}
              className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300 transition-colors hover:border-red-400/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} />
              {deleting ? 'Removing...' : 'Delete Item'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!valid || saving}
              className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Create Item'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
