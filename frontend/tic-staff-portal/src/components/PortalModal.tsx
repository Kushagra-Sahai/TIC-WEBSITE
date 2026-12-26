import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface PortalModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  description?: string;
  size?: 'md' | 'lg' | 'xl';
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function PortalModal({
  open,
  onClose,
  title,
  subtitle,
  description,
  size = 'lg',
  maxWidthClass,
  children,
}: PortalModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    maxWidthClass ?? (size === 'xl' ? 'max-w-4xl' : size === 'md' ? 'max-w-lg' : 'max-w-2xl');
  const helperText = subtitle ?? description;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1D35]/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`relative w-full ${widthClass} max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-sm shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#102C52] truncate">{title}</h2>
            {helperText && <p className="text-xs text-slate-500 mt-0.5">{helperText}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-sm text-slate-500 hover:bg-slate-100 hover:text-[#102C52] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  destructive = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  destructive?: boolean;
}) {
  const isDanger = danger || destructive;
  return (
    <PortalModal open={open} onClose={onClose} title={title} size="md">
      <p className="text-sm text-slate-600 leading-relaxed">{description ?? message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-sm hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-4 py-2 text-xs font-semibold text-white rounded-sm cursor-pointer ${
            isDanger ? 'bg-red-700 hover:bg-red-800' : 'bg-[#102C52] hover:bg-[#0B1D35]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </PortalModal>
  );
}
