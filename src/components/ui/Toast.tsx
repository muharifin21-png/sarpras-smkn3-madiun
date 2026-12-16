import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  description?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 md:bottom-5 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)]"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning'
              ? AlertTriangle
              : toast.type === 'info'
                ? Info
                : XCircle;

        const iconColor =
          toast.type === 'success'
            ? 'text-[#15803D] bg-[#DCFCE7]'
            : toast.type === 'warning'
              ? 'text-[#B45309] bg-[#FEF3C7]'
              : toast.type === 'info'
                ? 'text-[#2563EB] bg-[#EFF6FF]'
                : 'text-rose-600 bg-rose-50';

        return (
          <div
            key={toast.id}
            className="animate-slide-up flex items-start gap-3 rounded-[18px] bg-white p-3.5 shadow-[0_12px_32px_-4px_rgba(15,23,42,0.14)] border border-slate-100"
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconColor}`}
            >
              <Icon className="h-4.5 w-4.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#0F172A]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
