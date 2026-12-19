import { useEffect, useState } from 'react';
import { X, FileText, Hash, StickyNote, Loader as Loader2, BadgeCheck } from 'lucide-react';
import { todayDdMmYyyy } from '@/lib/payouts';
import PayoutMethodDetails from '@/components/payouts/PayoutMethodDetails';
import ProofUploadSlot, { ProofLightbox } from '@/components/payouts/ProofUploadSlot';
import { compressImageBlob, type ProofAttachment } from '@/lib/proofScreenshot';
import type { PayoutMethodConfig } from '@/lib/payoutMethod';

const PROOF_TYPES = ['Transaction Hash', 'Receipt ID', 'Payment Note'] as const;
type ProofType = (typeof PROOF_TYPES)[number];

interface IssuePaymentModalProps {
  open: boolean;
  creatorName: string;
  platform: string;
  amount: number;
  methodConfig?: PayoutMethodConfig | null;
  onClose: () => void;
  onConfirm: (proof: {
    type: ProofType;
    ref: string;
    note: string;
    issuedAt: string;
    paymentScreenshot: ProofAttachment | null;
    transactionScreenshot: ProofAttachment | null;
  }) => Promise<boolean>;
}

const FIELD_CLASS =
  'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

export default function IssuePaymentModal({
  open,
  creatorName,
  platform,
  amount,
  methodConfig = null,
  onClose,
  onConfirm,
}: IssuePaymentModalProps) {
  const [proofType, setProofType] = useState<ProofType>('Receipt ID');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [issuedAt, setIssuedAt] = useState(todayDdMmYyyy());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentScreenshot, setPaymentScreenshot] = useState<ProofAttachment | null>(null);
  const [transactionScreenshot, setTransactionScreenshot] = useState<ProofAttachment | null>(null);
  const [slotWarning, setSlotWarning] = useState('');
  const [preview, setPreview] = useState<ProofAttachment | null>(null);

  /* Ctrl+V pastes a clipboard screenshot into the first empty slot. */
  useEffect(() => {
    if (!open) return;
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find((entry) =>
        entry.type.startsWith('image/')
      );
      const blob = item?.getAsFile();
      if (!blob) return;
      event.preventDefault();
      if (paymentScreenshot) {
        void compressImageBlob(blob).then((next) => {
          if (next) setTransactionScreenshot(next);
          else setSlotWarning('The pasted image could not be read.');
        });
      } else {
        void compressImageBlob(blob).then((next) => {
          if (next) setPaymentScreenshot(next);
          else setSlotWarning('The pasted image could not be read.');
        });
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, paymentScreenshot, transactionScreenshot]);

  if (!open) return null;

  const valid = (reference.trim() !== '' || note.trim() !== '') && /^\d{2}\/\d{2}\/\d{4}$/.test(issuedAt.trim());

  const handleConfirm = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const ok = await onConfirm({
      type: proofType,
      ref: reference.trim(),
      note: note.trim(),
      issuedAt: issuedAt.trim(),
      paymentScreenshot,
      transactionScreenshot,
    });
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not record the payment. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Issue payment"
        className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Issue Payment</h3>
            <p className="mt-1 text-xs text-[#888888]">
              {creatorName} · {platform}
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

        <div className="mt-5 rounded-xl border border-white/10 bg-[#111111] px-4 py-3">
          <p className="text-xs text-[#888888]">Payout Amount</p>
          <p className="mt-1 text-2xl font-semibold text-[#FF1493]">
            ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        {methodConfig && methodConfig.method !== '' && (
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#888888]">
              Verify destination before issuing
            </p>
            <PayoutMethodDetails config={methodConfig} size="sm" />
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Proof Type</label>
            <div className="grid grid-cols-3 gap-2">
              {PROOF_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => setProofType(type)}
                  className={
                    'rounded-lg border px-2 py-2 text-xs transition-colors ' +
                    (proofType === type
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs text-[#888888]">
              {proofType === 'Transaction Hash' ? (
                <Hash size={12} />
              ) : proofType === 'Receipt ID' ? (
                <FileText size={12} />
              ) : (
                <StickyNote size={12} />
              )}
              {proofType === 'Payment Note' ? 'Note' : 'Reference'}
            </label>
            <input
              className={FIELD_CLASS}
              placeholder={
                proofType === 'Transaction Hash'
                  ? '0x...'
                  : proofType === 'Receipt ID'
                    ? 'Receipt / transaction ID'
                    : 'Short payment note'
              }
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Issued Date (dd/mm/yyyy)</label>
            <input
              className={FIELD_CLASS}
              placeholder="dd/mm/yyyy"
              value={issuedAt}
              onChange={(e) => setIssuedAt(e.target.value)}
            />
          </div>

          {proofType !== 'Payment Note' && (
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Note (optional)</label>
              <textarea
                className={FIELD_CLASS + ' min-h-[70px] resize-y'}
                placeholder="Anything worth recording alongside the proof"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="mt-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#888888]">
            Proof Screenshots (Optional / Recommended)
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <ProofUploadSlot
              label="Payment Screenshot"
              hint="Revolut / Wise / bank / PayPal confirmation screen"
              attachment={paymentScreenshot}
              onChange={(next) => { setPaymentScreenshot(next); setSlotWarning(''); }}
              onWarning={setSlotWarning}
              onPreview={setPreview}
            />
            <ProofUploadSlot
              label="Transaction Screenshot"
              hint="Blockchain explorer, transaction hash or wire confirmation"
              attachment={transactionScreenshot}
              onChange={(next) => { setTransactionScreenshot(next); setSlotWarning(''); }}
              onWarning={setSlotWarning}
              onPreview={setPreview}
            />
          </div>
          {slotWarning && (
            <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              {slotWarning}
            </p>
          )}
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
            onClick={handleConfirm}
            disabled={!valid || saving}
            className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? 'Recording...' : 'Confirm Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}
