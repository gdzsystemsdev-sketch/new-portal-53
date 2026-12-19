/* Structured payout method configuration — single source of truth.
   Saved from the model portal (Settings → Payout Method & Details) and read
   live by every admin payout/profile view. 100% local: snapshot KV +
   localStorage, zero Supabase, zero network. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeObj, safeTrim } from '@/lib/strings';
import { findModel, type ModelMatchInput } from '@/lib/modelMatch';
import type { Creator } from '@/lib/supabase';

export const PAYOUT_METHOD_KEYS = ['bank', 'crypto', 'revolut_wise', 'paypal', 'other'] as const;
export type PayoutMethodKey = (typeof PAYOUT_METHOD_KEYS)[number] | '';

export const PAYOUT_METHOD_LABELS: Record<Exclude<PayoutMethodKey, ''>, string> = {
  bank: 'Bank Transfer / SEPA',
  crypto: 'Crypto (USDT & USDC Only)',
  revolut_wise: 'Revolut / Wise',
  paypal: 'PayPal',
  other: 'Other Online Banking Apps',
};

export const CRYPTO_ASSETS = ['USDT', 'USDC'] as const;
export const CRYPTO_NETWORKS = ['ERC-20', 'TRC-20', 'Solana', 'Arbitrum', 'Polygon', 'Base'] as const;
export const REVOLUT_WISE_PROVIDERS = ['Revolut', 'Wise', 'Both'] as const;
export const TRANSFER_RAILS = ['Revolut-to-Revolut', 'Wise Transfer', 'SEPA Instant'] as const;

export interface PayoutMethodConfig {
  method: PayoutMethodKey;
  /* Shared across bank / Revolut-Wise / PayPal / Other */
  accountHolderName: string;
  currency: string;
  bicSwift: string;
  /* Bank Transfer / SEPA */
  ibanOrAccountNumber: string;
  bankName: string;
  bankCountry: string;
  routingOrSortCode: string;
  referenceNote: string;
  /* Crypto (USDT & USDC only) */
  asset: string;
  network: string;
  walletAddress: string;
  memoOrTag: string;
  bridgeConfirmed: boolean;
  backupNote: string;
  /* Revolut / Wise */
  provider: string;
  handleOrEmail: string;
  iban: string;
  transferRail: string;
  /* PayPal */
  paypalEmail: string;
  paypalMeHandle: string;
  country: string;
  paymentNote: string;
  /* Other Online Banking Apps */
  providerName: string;
  identifier: string;
  accountOrRouting: string;
  notes: string;
  /* Meta */
  lastUpdated: string;
}

export const EMPTY_PAYOUT_METHOD_CONFIG: PayoutMethodConfig = {
  method: '',
  accountHolderName: '',
  currency: '',
  bicSwift: '',
  ibanOrAccountNumber: '',
  bankName: '',
  bankCountry: '',
  routingOrSortCode: '',
  referenceNote: '',
  asset: '',
  network: '',
  walletAddress: '',
  memoOrTag: '',
  bridgeConfirmed: false,
  backupNote: '',
  provider: '',
  handleOrEmail: '',
  iban: '',
  transferRail: '',
  paypalEmail: '',
  paypalMeHandle: '',
  country: '',
  paymentNote: '',
  providerName: '',
  identifier: '',
  accountOrRouting: '',
  notes: '',
  lastUpdated: '',
};

const CONFIG_KEY = (creatorId: string) => `minicookies_settings_${creatorId}_payout_method_config`;
const LEGACY_SUMMARY_KEY = (creatorId: string) => `minicookies_settings_${creatorId}_payout_method`;
const LEGACY_PAYOUT_KEY = (creatorId: string) => `minicookies_settings_${creatorId}_payout`;

function parseMethod(value: unknown): PayoutMethodKey {
  const raw = safeTrim(value);
  return (PAYOUT_METHOD_KEYS as readonly string[]).includes(raw) ? (raw as PayoutMethodKey) : '';
}

function parseChoice(value: unknown, allowed: readonly string[]): string {
  const raw = safeTrim(value);
  return allowed.includes(raw) ? raw : '';
}

/* Unknown/legacy crypto assets (ETH, SOL, free text…) migrate to empty —
   the config then reads as Incomplete until USDT/USDC is picked. */
function sanitizeConfig(raw: unknown): PayoutMethodConfig {
  const saved = safeObj(raw);
  return {
    method: parseMethod(saved.method),
    accountHolderName: safeTrim(saved.accountHolderName),
    currency: safeTrim(saved.currency),
    bicSwift: safeTrim(saved.bicSwift),
    ibanOrAccountNumber: safeTrim(saved.ibanOrAccountNumber),
    bankName: safeTrim(saved.bankName),
    bankCountry: safeTrim(saved.bankCountry),
    routingOrSortCode: safeTrim(saved.routingOrSortCode),
    referenceNote: safeTrim(saved.referenceNote),
    asset: parseChoice(saved.asset, CRYPTO_ASSETS),
    network: parseChoice(saved.network, CRYPTO_NETWORKS),
    walletAddress: safeTrim(saved.walletAddress),
    memoOrTag: safeTrim(saved.memoOrTag),
    bridgeConfirmed: saved.bridgeConfirmed === true,
    backupNote: safeTrim(saved.backupNote),
    provider: parseChoice(saved.provider, REVOLUT_WISE_PROVIDERS),
    handleOrEmail: safeTrim(saved.handleOrEmail),
    iban: safeTrim(saved.iban),
    transferRail: parseChoice(saved.transferRail, TRANSFER_RAILS),
    paypalEmail: safeTrim(saved.paypalEmail),
    paypalMeHandle: safeTrim(saved.paypalMeHandle),
    country: safeTrim(saved.country),
    paymentNote: safeTrim(saved.paymentNote),
    providerName: safeTrim(saved.providerName),
    identifier: safeTrim(saved.identifier),
    accountOrRouting: safeTrim(saved.accountOrRouting),
    notes: safeTrim(saved.notes),
    lastUpdated: safeTrim(saved.lastUpdated),
  };
}

/* One-time carry-over from the old generic 3-field payout form. */
function migrateLegacy(creatorId: string): PayoutMethodConfig {
  const legacy = safeObj(readKV<unknown>(LEGACY_PAYOUT_KEY(creatorId), {}));
  if (!safeTrim(legacy.method) && !safeTrim(legacy.destination)) return { ...EMPTY_PAYOUT_METHOD_CONFIG };

  const legacyMethod = safeTrim(legacy.method).toLowerCase();
  const method: PayoutMethodKey = legacyMethod.includes('crypto')
    ? 'crypto'
    : legacyMethod.includes('bank')
      ? 'bank'
      : legacyMethod.includes('revolut') || legacyMethod.includes('wise')
        ? 'revolut_wise'
        : 'other';
  const destination = safeTrim(legacy.destination);
  return sanitizeConfig({
    ...EMPTY_PAYOUT_METHOD_CONFIG,
    method,
    accountHolderName: safeTrim(legacy.accountHolder),
    currency: safeTrim(legacy.currency),
    ibanOrAccountNumber: method === 'bank' ? destination : '',
    walletAddress: method === 'crypto' ? destination : '',
    handleOrEmail: method === 'revolut_wise' ? destination : '',
    identifier: method === 'other' ? destination : '',
  });
}

export function loadPayoutMethodConfig(creatorId: string): PayoutMethodConfig {
  const saved = readKV<unknown>(CONFIG_KEY(creatorId), null);
  if (saved !== null && typeof saved === 'object') return sanitizeConfig(saved);
  return migrateLegacy(creatorId);
}

/* Resolve a model by the shared matcher (id / trimmed lowercase name /
   @-stripped handle) so any admin surface can read the right record. */
export function resolvePayoutConfigCreatorId(input: ModelMatchInput, creators: Creator[]): string | null {
  return findModel(input, creators)?.id ?? null;
}

export function loadPayoutMethodConfigFor(input: ModelMatchInput, creators: Creator[]): PayoutMethodConfig | null {
  const id = resolvePayoutConfigCreatorId(input, creators);
  return id ? loadPayoutMethodConfig(id) : null;
}

export function savePayoutMethodConfig(creatorId: string, config: PayoutMethodConfig): boolean {
  const next: PayoutMethodConfig = { ...config, lastUpdated: new Date().toISOString() };
  const saved = writeKV(CONFIG_KEY(creatorId), next);
  /* Legacy summary mirror so existing readers (model statistics, overview
     counts) keep working without reload. */
  writeKV(LEGACY_SUMMARY_KEY(creatorId), {
    method: next.method ? PAYOUT_METHOD_LABELS[next.method] : '',
    detail: primaryDestination(next),
  });
  return saved;
}

/* ---------- Validation ---------- */

export function missingFields(config: PayoutMethodConfig): string[] {
  const missing: string[] = [];
  const need = (filled: boolean, label: string) => {
    if (!filled) missing.push(label);
  };
  switch (config.method) {
    case 'bank':
      need(Boolean(config.accountHolderName), 'Account holder name');
      need(Boolean(config.ibanOrAccountNumber), 'IBAN / account number');
      need(Boolean(config.bicSwift), 'BIC / SWIFT');
      need(Boolean(config.bankName), 'Bank name');
      need(Boolean(config.bankCountry), 'Bank country');
      need(Boolean(config.currency), 'Currency');
      break;
    case 'crypto':
      need(Boolean(config.asset), 'Asset (USDT or USDC)');
      need(Boolean(config.network), 'Network');
      need(Boolean(config.walletAddress), 'Wallet address');
      need(config.bridgeConfirmed, 'Network-match confirmation');
      break;
    case 'revolut_wise':
      need(Boolean(config.provider), 'Provider');
      need(Boolean(config.accountHolderName), 'Account holder name');
      need(Boolean(config.handleOrEmail), 'Handle / email');
      need(Boolean(config.currency), 'Currency');
      break;
    case 'paypal':
      need(Boolean(config.accountHolderName), 'Account holder name');
      need(Boolean(config.paypalEmail), 'PayPal email');
      need(Boolean(config.country), 'Country');
      need(Boolean(config.currency), 'Currency');
      break;
    case 'other':
      need(Boolean(config.providerName), 'Provider / app name');
      need(Boolean(config.accountHolderName), 'Account holder name');
      need(Boolean(config.identifier), 'Handle, tag, phone or email');
      need(Boolean(config.currency), 'Currency');
      break;
    default:
      missing.push('Payout method');
  }
  return missing;
}

export function isConfigured(config: PayoutMethodConfig): boolean {
  return config.method !== '' && missingFields(config).length === 0;
}

/* The one line legacy readers show as the payout "detail". */
export function primaryDestination(config: PayoutMethodConfig): string {
  switch (config.method) {
    case 'bank':
      return config.ibanOrAccountNumber;
    case 'crypto':
      return [config.asset, config.network, config.walletAddress].filter(Boolean).join(' · ');
    case 'revolut_wise':
      return config.handleOrEmail;
    case 'paypal':
      return config.paypalEmail;
    case 'other':
      return config.identifier;
    default:
      return '';
  }
}

export function configDateDdMmYyyy(iso: string): string {
  const raw = safeTrim(iso);
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + '/' + date.getFullYear();
}
