import { CheckCircle2, Clock, Wrench, AlertTriangle } from 'lucide-react';

type StatusValue =
  | 'Proses Peminjaman'
  | 'Sudah Kembali'
  | 'Proses'
  | 'Selesai'
  | 'Menunggu'
  | 'Sedang Diperbaiki';

interface StatusBadgeProps {
  status: StatusValue;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  switch (status) {
    case 'Proses Peminjaman':
    case 'Proses':
    case 'Menunggu':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-amber-700 shrink-0" />
          {status}
        </span>
      );
    case 'Sudah Kembali':
    case 'Selesai':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          {status}
        </span>
      );
    case 'Sedang Diperbaiki':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 text-[#1E3A8A] shrink-0" />
          {status}
        </span>
      );
  }
}

export function LowStockBadge({ stock, unit }: { stock: number; unit: string }) {
  if (stock >= 5) {
    return (
      <span className="font-mono tabular-nums font-semibold text-slate-900">
        {stock} {unit}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 whitespace-nowrap tabular-nums"
      title="Stok menipis (< 5 unit)"
    >
      <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
      <span className="font-mono">
        {stock} {unit}
      </span>
      <span>(Menipis)</span>
    </span>
  );
}
