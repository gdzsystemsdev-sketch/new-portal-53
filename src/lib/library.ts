import { supabase } from '@/lib/supabase';

export const RESOURCE_CATEGORIES = [
  'Onboarding',
  'Platform Compliance',
  'Technical Setup',
  'Streaming Performance',
] as const;
export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

export const RESOURCE_VISIBILITY = ['all_creators', 'onboarding_only'] as const;
export type ResourceVisibility = (typeof RESOURCE_VISIBILITY)[number];

export const VISIBILITY_LABEL: Record<ResourceVisibility, string> = {
  all_creators: 'All Creators',
  onboarding_only: 'Onboarding Only',
};

export const CATEGORY_PILL_CLASS: Record<ResourceCategory, string> = {
  Onboarding: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Platform Compliance': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Technical Setup': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  'Streaming Performance': 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
};

export interface LibraryResource {
  id: string;
  title: string;
  description: string;
  category: ResourceCategory | string;
  visibility: ResourceVisibility | string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_content: string;
  created_at: string;
  updated_at: string;
}

export interface NewResourceInput {
  title: string;
  description: string;
  category: string;
  visibility: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_content: string;
}

export async function loadResources(): Promise<LibraryResource[]> {
  const { data, error } = await supabase
    .from('library_resources')
    .select('id, title, description, category, visibility, file_name, file_type, file_size, created_at, updated_at')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data as LibraryResource[];
}

export async function insertResource(input: NewResourceInput): Promise<LibraryResource | null> {
  const { data, error } = await supabase.from('library_resources').insert(input).select().single();
  if (error || !data) return null;
  return data as LibraryResource;
}

export async function updateResource(
  id: string,
  patch: Partial<NewResourceInput>
): Promise<LibraryResource | null> {
  const { data, error } = await supabase
    .from('library_resources')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, title, description, category, visibility, file_name, file_type, file_size, created_at, updated_at')
    .single();
  if (error || !data) return null;
  return data as LibraryResource;
}

export async function deleteResource(id: string): Promise<boolean> {
  const { error } = await supabase.from('library_resources').delete().eq('id', id);
  return !error;
}

export async function fetchResourceFile(id: string): Promise<{ fileName: string; fileType: string; content: string } | null> {
  const { data, error } = await supabase
    .from('library_resources')
    .select('file_name, file_type, file_content')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return { fileName: data.file_name, fileType: data.file_type, content: data.file_content };
}

function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function readUploadFile(file: File): Promise<{
  name: string;
  type: string;
  size: number;
  content: string;
}> {
  const buffer = await file.arrayBuffer();
  return {
    name: file.name,
    type: file.type || 'application/octet-stream',
    size: file.size,
    content: bytesToBase64(buffer),
  };
}

export function downloadResourceFile(
  resource: Pick<LibraryResource, 'id' | 'file_name'>,
  content: string,
  fileType: string
) {
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: fileType || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = resource.file_name;
  a.click();
  URL.revokeObjectURL(url);
}

export function fmtFileSize(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function fmtUploadDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
