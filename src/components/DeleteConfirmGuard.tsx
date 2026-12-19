import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { TriangleAlert as AlertTriangle, Trash2 } from 'lucide-react';

const DANGER_WORDS = /^(delete|remove)\b|^delete$|^remove$|^x$/i;

interface PendingTarget {
  button: HTMLButtonElement;
  label: string;
}

function isModelDeleteButton(button: HTMLButtonElement): boolean {
  const label = (button.getAttribute('aria-label') || button.textContent || '').trim();
  const title = (button.getAttribute('title') || '').trim();
  return /^delete model/i.test(label) || /^delete model/i.test(title);
}

/**
 * Global click-to-confirm for every small destructive action (notes, ideas,
 * bookings, tasks, updates, content items...). Renders one shared dialog and
 * only forwards the original click when the user confirms. Model deletion has
 * its own stronger type-to-confirm dialog and is excluded here.
 */
export default function DeleteConfirmGuard() {
  const [pending, setPending] = useState<PendingTarget | null>(null);
  const captureRef = useRef<(event: ReactMouseEvent) => void>(() => undefined);
  const dispatchingRef = useRef(false);

  captureRef.current = (event) => {
    if (dispatchingRef.current) return;
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const button = target.closest<HTMLButtonElement>('button');
    if (!button) return;
    const label = (button.getAttribute('aria-label') || button.textContent || '').trim();
    if (!label || !DANGER_WORDS.test(label)) return;
    if (button.hasAttribute('data-skip-delete-confirm') || button.closest('[data-skip-delete-confirm]')) return;
    if (
      isModelDeleteButton(button) ||
      button.closest('[data-delete-model-modal]') ||
      button.closest('[data-type-confirm-modal]')
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setPending({ button, label });
  };

  useEffect(() => {
    const handler = (event: Event) => captureRef.current(event as unknown as ReactMouseEvent);
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPending(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);

  const confirm = () => {
    if (!pending) return;
    const { button } = pending;
    setPending(null);
    // Re-dispatch the original click while suspended from our own capture
    // listener, otherwise the dialog would intercept its own confirmation
    // and the real handler would never run.
    dispatchingRef.current = true;
    try {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    } finally {
      dispatchingRef.current = false;
    }
  };

  if (!pending) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setPending(null)} aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/15">
            <AlertTriangle size={20} className="text-red-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-white">Delete this item?</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#888888]">
              This will permanently remove &quot;{pending.label}&quot; from your saved records.
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-4">
          <button
            onClick={() => setPending(null)}
            className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={confirm}
            className="flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Trash2 size={15} />
            Confirm Delete
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
