/* Local-only data layer for the Model Credentials Vault page.
   Persists saved logins, verification items, and security notes under
   minicookies_credentials_* keys, scoped per active creator. No network,
   no Supabase calls. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { platformRosterForModel, type PlatformCategoryKey } from '@/lib/platformStore';

export type LoginCategory = 'streaming' | 'off_platform' | 'subscription';
export type LoginStatus = 'Active' | 'Pending Setup' | 'Needs Verification';
export type VerificationGroup = 'Identity & Account Verification' | 'Two-Factor Authentication (2FA) & Security';
export type VerificationStatus = 'Verified' | 'Pending' | 'Not Started';
export type SecurityNoteCategory = 'Account Safety Rules' | 'Password & Reset Notes' | 'General Notes';

export interface SavedLogin {
  id: string;
  category: LoginCategory;
  platform: string;
  handle: string;
  email: string;
  password: string;
  status: LoginStatus;
  created_at: string;
}

export interface VerificationItem {
  id: string;
  group: VerificationGroup;
  title: string;
  status: VerificationStatus;
  note: string;
  created_at: string;
}

export interface SecurityNote {
  id: string;
  category: SecurityNoteCategory;
  title: string;
  body: string;
  created_at: string;
}

export const LOGIN_STATUSES: LoginStatus[] = ['Active', 'Pending Setup', 'Needs Verification'];
export const VERIFICATION_STATUSES: VerificationStatus[] = ['Verified', 'Pending', 'Not Started'];
export const SECURITY_NOTE_CATEGORIES: SecurityNoteCategory[] = ['Account Safety Rules', 'Password & Reset Notes', 'General Notes'];

export const LOGIN_STATUS_PILL: Record<LoginStatus, string> = {
  Active: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  'Pending Setup': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Needs Verification': 'border-red-400/30 bg-red-400/10 text-red-300',
};

export const VERIFICATION_STATUS_PILL: Record<VerificationStatus, string> = {
  Verified: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  Pending: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Not Started': 'border-white/15 bg-white/5 text-[#888888]',
};

const MODEL_PREFIX = 'minicookies_credentials_';

function modelKey(creatorId: string, name: string): string {
  return MODEL_PREFIX + creatorId + '_' + name;
}

function readArray<T>(key: string): T[] {
  const parsed = readKV<unknown>(key, null);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

function writeArray<T>(key: string, rows: T[]): boolean {
  return writeKV(key, rows);
}

/* Platform rosters read from the shared admin config (fixed + optional slots). */

export function loadPlatformRoster(creatorId: string, category: PlatformCategoryKey, fixed: string[]): string[] {
  void fixed;
  return platformRosterForModel(creatorId, category);
}

export function loadLogins(creatorId: string): SavedLogin[] {
  return readArray<SavedLogin>(modelKey(creatorId, 'logins'));
}

export function saveLogins(creatorId: string, logins: SavedLogin[]): boolean {
  return writeArray(modelKey(creatorId, 'logins'), logins);
}

export function loadVerifications(creatorId: string): VerificationItem[] {
  return readArray<VerificationItem>(modelKey(creatorId, 'verifications'));
}

export function saveVerifications(creatorId: string, items: VerificationItem[]): boolean {
  return writeArray(modelKey(creatorId, 'verifications'), items);
}

export function loadSecurityNotes(creatorId: string): SecurityNote[] {
  return readArray<SecurityNote>(modelKey(creatorId, 'notes'));
}

export function saveSecurityNotes(creatorId: string, notes: SecurityNote[]): boolean {
  return writeArray(modelKey(creatorId, 'notes'), notes);
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
