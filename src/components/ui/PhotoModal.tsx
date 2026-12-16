import { X } from 'lucide-react';

interface PhotoModalProps {
  open: boolean;
  imageUrl: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export function PhotoModal({
  open,
  imageUrl,
  title = 'Pratinjau Foto Bukti',
  subtitle,
  onClose,
}: PhotoModalProps) {
  if (!open || !imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Tutup foto"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="bg-slate-100 p-4 flex items-center justify-center max-h-[75vh]">
          <img
            src={imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="max-h-[68vh] w-auto rounded-lg object-contain border border-slate-200 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
