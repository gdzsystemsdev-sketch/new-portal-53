import { supabase } from '@/lib/supabase';

export const ITEM_TYPES = ['task', 'goal'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const TASK_STATUSES = ['To Do', 'In Progress', 'Completed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  item_type: ItemType;
  creator_id: string | null;
  priority: Priority;
  due_date: string;
  status: TaskStatus;
  checklist: ChecklistItem[];
  created_at: string;
  updated_at: string;
}

export interface NewTaskInput {
  title: string;
  description: string;
  item_type: ItemType;
  creator_id: string | null;
  priority: Priority;
  due_date: string;
  status: TaskStatus;
  checklist: ChecklistItem[];
}

export async function loadTasks(): Promise<TaskItem[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data as TaskItem[];
}

export async function insertTask(input: NewTaskInput): Promise<TaskItem | null> {
  const { data, error } = await supabase.from('tasks').insert(input).select().single();
  if (error || !data) return null;
  return data as TaskItem;
}

export async function updateTask(
  id: string,
  patch: Partial<NewTaskInput>
): Promise<TaskItem | null> {
  const { data, error } = await supabase
    .from('tasks')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return null;
  return data as TaskItem;
}

export async function deleteTask(id: string): Promise<boolean> {
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  return !error;
}

export const TYPE_LABEL: Record<ItemType, string> = {
  task: 'Task',
  goal: 'Goal',
};

export const TYPE_PILL_CLASS: Record<ItemType, string> = {
  task: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  goal: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
};

export const PRIORITY_PILL_CLASS: Record<Priority, string> = {
  High: 'border-[#FF1493]/40 bg-[#FF1493]/10 text-[#FF1493]',
  Medium: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  Low: 'border-white/15 bg-white/5 text-[#888888]',
};

export const STATUS_PILL_CLASS: Record<TaskStatus, string> = {
  'To Do': 'border-white/15 bg-white/5 text-[#888888]',
  'In Progress': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Completed': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export const STATUS_SELECTOR_CLASS: Record<TaskStatus, string> = {
  'To Do': 'border-white/15 bg-white/5 text-[#888888]',
  'In Progress': 'border-sky-400/40 bg-sky-400/10 text-sky-300',
  'Completed': 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
};

export function fmtDueDate(date: string): string {
  if (!date) return 'No due date';
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isOverdue(item: Pick<TaskItem, 'due_date' | 'status'>): boolean {
  if (!item.due_date || item.status === 'Completed') return false;
  const today = new Date();
  const iso =
    today.getFullYear() +
    '-' +
    String(today.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(today.getDate()).padStart(2, '0');
  return item.due_date < iso;
}
