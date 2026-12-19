import { useState } from 'react';
import { Check, Copy, ShieldCheck, ShieldAlert } from 'lucide-react';
import {
  configDateDdMmYyyy,
  isConfigured,
  PAYOUT_METHOD_LABELS,
  type PayoutMethodConfig,
} from '@/lib/payoutMethod';

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={'Copy ' + label}
      title={'Copy ' + label}
      className="shrink-0 rounded-lg p-1.5 text-[#888888] transition-colors hover:bg-white/5 hover:text-[#FF1493]"
    >
      {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
    </button>
  );
}

export function PayoutStatusBadge({ config }: { config: PayoutMethodConfig }) {
  const configured = isConfigured(config);
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ' +
        (configured
          ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
          : 'border-amber-400/30 bg-amber-400/10 text-amber-300')
      }
    >
      {configured ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
      {configured ? 'Configured' : 'Incomplete'}
    </span>
  );
}

interface DetailRow {
  label: string;
  value: string;
  copyable?: boolean;
}

function rowsFor(config: PayoutMethodConfig): DetailRow[] {
  switch (config.method) {
    case 'bank':
      return [
        { label: 'Account holder', value: config.accountHolderName },
        { label: 'IBAN / Account number', value: config.ibanOrAccountNumber, copyable: true },
        { label: 'BIC / SWIFT', value: config.bicSwift, copyable: true },
        { label: 'Bank name', value: config.bankName },
        { label: 'Bank country', value: config.bankCountry },
        { label: 'Routing / sort code', value: config.routingOrSortCode },
        { label: 'Currency', value: config.currency },
        { label: 'Reference note', value: config.referenceNote },
      ];
    case 'crypto':
      return [
        { label: 'Asset', value: config.asset },
        { label: 'Network', value: config.network },
        { label: 'Wallet address', value: config.walletAddress, copyable: true },
        { label: 'Memo / tag', value: config.memoOrTag, copyable: true },
        { label: 'Backup note', value: config.backupNote },
      ];
    case 'revolut_wise':
      return [
        { label: 'Provider', value: config.provider },
        { label: 'Account holder', value: config.accountHolderName },
        { label: 'Handle / email', value: config.handleOrEmail, copyable: true },
        { label: 'IBAN', value: config.iban, copyable: true },
        { label: 'BIC / SWIFT', value: config.bicSwift, copyable: true },
        { label: 'Currency', value: config.currency },
        { label: 'Transfer rail', value: config.transferRail },
      ];
    case 'paypal':
      return [
        { label: 'Account holder', value: config.accountHolderName },
        { label: 'PayPal email', value: config.paypalEmail, copyable: true },
        { label: 'PayPal.me handle', value: config.paypalMeHandle, copyable: true },
        { label: 'Country', value: config.country },
        { label: 'Currency', value: config.currency },
        { label: 'Payment note', value: config.paymentNote },
      ];
    case 'other':
      return [
        { label: 'Provider / app', value: config.providerName },
        { label: 'Account holder', value: config.accountHolderName },
        { label: 'Identifier', value: config.identifier, copyable: true },
        { label: 'Account / routing', value: config.accountOrRouting, copyable: true },
        { label: 'Currency', value: config.currency },
        { label: 'Notes', value: config.notes },
      ];
    default:
      return [];
  }
}

/* Read-only structured payout details, shared by every admin surface and the
   model portal's saved-details preview. Shows only the fields relevant to
   the selected method, with one-click copy on destination fields. */
export default function PayoutMethodDetails({
  config,
  showMeta = true,
  size = 'md',
}: {
  config: PayoutMethodConfig;
  showMeta?: boolean;
  size?: 'sm' | 'md';
}) {
  if (config.method === '') {
    return (
      <p className="rounded-xl border border-white/10 bg-[#111111] px-4 py-3 text-sm text-[#666666]">
        No payout method submitted yet.
      </p>
    );
  }

  const rows = rowsFor(config).filter((row) => row.value !== '');
  const labelClass = size === 'sm' ? 'text-[11px]' : 'text-xs';
  const valueClass = size === 'sm' ? 'text-xs' : 'text-sm';

  return (
    <div className="space-y-3">
      {showMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1 text-[11px] font-bold text-[#FF1493]">
              {PAYOUT_METHOD_LABELS[config.method]}
            </span>
            {config.method === 'crypto' && config.asset !== '' && (
              <span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-bold text-sky-300">
                {config.asset} · {config.network || 'network not set'}
              </span>
            )}
            {config.method === 'crypto' && (
              <span
                className={
                  'rounded-full border px-3 py-1 text-[11px] font-bold ' +
                  (config.bridgeConfirmed
                    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                    : 'border-amber-400/30 bg-amber-400/10 text-amber-300')
                }
              >
                {config.bridgeConfirmed ? 'Network match confirmed' : 'Bridge confirmation missing'}
              </span>
            )}
            <PayoutStatusBadge config={config} />
          </div>
          <span className={labelClass + ' text-[#888888]'}>
            Last updated: {configDateDdMmYyyy(config.lastUpdated) || '—'}
          </span>
        </div>
      )}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111111]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-2.5 last:border-0"
          >
            <span className={'shrink-0 ' + labelClass + ' text-[#888888]'}>{row.label}</span>
            <span className="flex min-w-0 items-center gap-1">
              <span className={'break-all text-right font-mono ' + valueClass + ' text-white'}>{row.value}</span>
              {row.copyable && <CopyButton value={row.value} label={row.label} />}
            </span>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="px-4 py-3 text-sm text-[#666666]">No details filled in yet.</p>
        )}
      </div>
    </div>
  );
}
