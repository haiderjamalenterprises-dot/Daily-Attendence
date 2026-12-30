import { useState } from 'react';
import { AlertTriangle, X, CheckCircle2 } from 'lucide-react';
import { ConfirmDialogState } from '../types';

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export function ConfirmModal({ dialog, onClose }: ConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);

  if (!dialog || !dialog.open) return null;

  const isDanger = dialog.tone === 'danger';

  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      await dialog.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E2E]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="animate-panel w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isDanger ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'bg-[#E6F4F0] text-[#0D7A5F]'
              }`}
            >
              {isDanger ? <AlertTriangle className="h-4.5 w-4.5" /> : <CheckCircle2 className="h-4.5 w-4.5" />}
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="font-display text-lg font-semibold text-[#111827]">
                {dialog.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">{dialog.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] disabled:opacity-50"
            aria-label="Close confirmation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {dialog.details && dialog.details.length > 0 && (
          <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
            <ul className="space-y-1 text-xs text-[#374151]">
              {dialog.details.map((line, i) => (
                <li key={i} className="font-mono leading-relaxed tabular-nums">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
              isDanger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#0D7A5F] hover:bg-[#0A624C]'
            }`}
          >
            {submitting ? 'Processing...' : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
