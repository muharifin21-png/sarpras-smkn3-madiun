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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080D1E]/70 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[20px] bg-white shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-[#F6F8FC] hover:text-[#0F172A] transition-colors"
            aria-label="Tutup foto"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="bg-[#F6F8FC] p-4 flex items-center justify-center max-h-[75vh]">
          <img
            src={imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="max-h-[68vh] w-auto rounded-xl object-contain bg-white shadow-xs"
          />
        </div>
      </div>
    </div>
  );
}
