import { useState } from 'react';
import { X, BadgeCheck, Loader as Loader2 } from 'lucide-react';
import { PAYOUT_METHODS, type PaymentConfig, type PayoutMethod } from '@/lib/payouts';

interface PaymentConfigModalProps {
  open: boolean;
  creatorId: string;
  creatorName: string;
  existing: PaymentConfig | null;
  onClose: () => void;
  onSave: (input: {
    creator_id: string;
    method: PayoutMethod;
    account_details: string;
    verified: boolean;
    routing_streaming: string;
    routing_off_platform: string;
    routing_subscription: string;
  }) => Promise<boolean>;
}

const FIELD_CLASS =
  'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

export default function PaymentConfigModal({
  open,
  creatorId,
  creatorName,
  existing,
  onClose,
  onSave,
}: PaymentConfigModalProps) {
  const [method, setMethod] = useState<PayoutMethod>(existing?.method ?? 'Bank Wire / ACH');
  const [details, setDetails] = useState(existing?.account_details ?? '');
  const [verified, setVerified] = useState(existing?.verified ?? false);
  const [routing, setRouting] = useState({
    streaming: existing?.routing_streaming ?? '',
    off_platform: existing?.routing_off_platform ?? '',
    subscription: existing?.routing_subscription ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const valid = details.trim() !== '';

  const handleSave = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const ok = await onSave({
      creator_id: creatorId,
      method,
      account_details: details.trim(),
      verified,
      routing_streaming: routing.streaming.trim(),
      routing_off_platform: routing.off_platform.trim(),
      routing_subscription: routing.subscription.trim(),
    });
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the payment details. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={'Payment details for ' + creatorName}
        className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Payment Details — {creatorName}</h3>
            <p className="mt-1 text-xs text-[#888888]">Saved securely and shown on the routing card.</p>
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
            <label className="mb-1.5 block text-xs text-[#888888]">Payout Method</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PAYOUT_METHODS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (method === m
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Account / Wallet Details</label>
            <input
              className={FIELD_CLASS}
              placeholder={method === 'USDT' || method === 'BTC' ? 'Wallet address' : 'Account / email on file'}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          <button
            onClick={() => setVerified((prev) => !prev)}
            className={
              'flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ' +
              (verified
                ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
            }
          >
            <BadgeCheck size={15} />
            {verified ? 'Verified' : 'Mark as Verified'}
          </button>

          <div className="space-y-3 rounded-xl border border-white/10 bg-[#111111] p-4">
            <h4 className="text-sm font-medium text-white">Per-Platform Routing Rules</h4>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Streaming apps</label>
              <input
                className={FIELD_CLASS}
                placeholder="e.g. Weekly to USDT"
                value={routing.streaming}
                onChange={(e) => setRouting((prev) => ({ ...prev, streaming: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Off-platform apps</label>
              <input
                className={FIELD_CLASS}
                placeholder="e.g. Monthly wire"
                value={routing.off_platform}
                onChange={(e) => setRouting((prev) => ({ ...prev, off_platform: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Subscription apps</label>
              <input
                className={FIELD_CLASS}
                placeholder="e.g. Monthly to Revolut"
                value={routing.subscription}
                onChange={(e) => setRouting((prev) => ({ ...prev, subscription: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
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
            {saving ? 'Saving...' : 'Save Details'}
          </button>
        </div>
      </div>
    </div>
  );
}
