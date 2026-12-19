import { useState } from 'react';
import { TriangleAlert as AlertTriangle, Loader as Loader2, Trash2 } from 'lucide-react';
import { safeTrim } from '@/lib/strings';

interface DeleteModelModalProps {
  modelName: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function DeleteModelModal({ modelName, busy = false, onConfirm, onClose }: DeleteModelModalProps) {
  const name = safeTrim(modelName) || 'this model';
  const [confirmText, setConfirmText] = useState('');
  const matched = confirmText.trim() === name;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-delete-model-modal>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={busy ? undefined : onClose} aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0A] shadow-2xl">
        <div className="flex items-start gap-4 p-6">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/15">
            <AlertTriangle size={20} className="text-red-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-white">Delete {name}?</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#888888]">
              This permanently removes the model and all their synced records.
            </p>
            <p className="mt-2 text-xs text-[#666666]">
              Includes schedule shifts, payouts, statistics, vault items, notes, ideas, credentials, settings and onboarding data.
            </p>
          </div>
        </div>
        <div className="px-6 pb-2">
          <label className="block text-sm font-semibold text-white">
            Type &quot;{name}&quot; to confirm
            <input
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              disabled={busy}
              placeholder={name}
              autoFocus
              className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
            />
          </label>
        </div>
        <div className="flex justify-end gap-3 border-t border-white/10 px-6 py-4">
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy || !matched}
            className="flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
            Confirm Delete
          </button>
        </div>
      </div>
    </div>
  );
}
