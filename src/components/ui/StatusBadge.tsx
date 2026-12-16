import { CheckCircle2, Clock, Wrench, AlertTriangle } from 'lucide-react';

type StatusValue =
  | 'Proses Peminjaman'
  | 'Sudah Kembali'
  | 'Berhasil'
  | 'Proses'
  | 'Selesai'
  | 'Menunggu'
  | 'Sedang Diperbaiki'
  | 'Tersedia / Aktif';

interface StatusBadgeProps {
  status: StatusValue;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  switch (status) {
    case 'Proses Peminjaman':
    case 'Proses':
    case 'Menunggu':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#B45309] whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-[#B45309] shrink-0" />
          {status}
        </span>
      );
    case 'Sudah Kembali':
    case 'Selesai':
    case 'Berhasil':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#15803D] whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
          {status}
        </span>
      );
    case 'Sedang Diperbaiki':
    case 'Tersedia / Aktif':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DBEAFE] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
          {status}
        </span>
      );
  }
}

export function LowStockBadge({ stock, unit }: { stock: number; unit: string }) {
  if (stock >= 5) {
    return (
      <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
        {stock} {unit}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 whitespace-nowrap tabular-nums"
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
