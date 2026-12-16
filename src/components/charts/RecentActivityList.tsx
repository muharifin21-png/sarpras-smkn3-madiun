import { useMemo } from 'react';
import {
  PackageMinus,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowRight,
} from 'lucide-react';
import type { SarprasDatabase } from '../../types/sarpras';
import { formatDateID } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

export interface ActivityFeedRow {
  id: string;
  kind: 'pickup' | 'loan' | 'damage' | 'request';
  title: string;
  actor: string;
  date: string;
  sortKey: string;
  badge:
    | 'Proses Peminjaman'
    | 'Sudah Kembali'
    | 'Berhasil'
    | 'Proses'
    | 'Selesai'
    | 'Menunggu'
    | 'Sedang Diperbaiki'
    | 'Tersedia / Aktif';
  meta: string;
}

export function useRecentActivities(db: SarprasDatabase, limit = 8): ActivityFeedRow[] {
  return useMemo(() => {
    const rows: ActivityFeedRow[] = [
      ...db.loanRecords.map((l) => ({
        id: `loan-${l.id}`,
        kind: 'loan' as const,
        title: `Peminjaman ${l.assetName}`,
        actor: `${l.borrowerName} · ${l.unitClass}`,
        date: l.loanDate,
        sortKey: l.createdAt || l.loanDate,
        badge: l.status,
        meta: `${l.quantity} Unit`,
      })),
      ...db.usageRecords.map((u) => ({
        id: `usage-${u.id}`,
        kind: 'pickup' as const,
        title: `Ambil Stok: ${u.itemName}`,
        actor: `${u.picName} · ${u.unitClass}`,
        date: u.pickupDate,
        sortKey: u.createdAt || u.pickupDate,
        badge: 'Selesai' as const,
        meta: `${u.quantity} ${u.unit}`,
      })),
      ...db.damageReports.map((d) => ({
        id: `dmg-${d.id}`,
        kind: 'damage' as const,
        title: `Kerusakan: ${d.location}`,
        actor: `${d.reporterName} · ${d.description}`,
        date: d.reportDate,
        sortKey: d.createdAt || d.reportDate,
        badge: d.status,
        meta: 'Laporan',
      })),
      ...db.itemRequests.map((r) => ({
        id: `req-${r.id}`,
        kind: 'request' as const,
        title: `Permintaan: ${r.itemName}`,
        actor: `${r.requesterName} · ${r.unitClass}`,
        date: r.requestDate,
        sortKey: r.createdAt || r.requestDate,
        badge: 'Berhasil' as const,
        meta: `${r.quantity} ${r.unit}`,
      })),
    ];

    rows.sort((a, b) => (a.sortKey < b.sortKey ? 1 : -1));
    return rows.slice(0, limit);
  }, [db.loanRecords, db.usageRecords, db.damageReports, db.itemRequests, limit]);
}

interface RecentActivityCardProps {
  db: SarprasDatabase;
  limit?: number;
  title?: string;
  onViewAll?: () => void;
  onRowClick?: (kind: ActivityFeedRow['kind']) => void;
}

export function RecentActivityCard({
  db,
  limit = 6,
  title = 'Aktivitas & Peminjaman Terbaru',
  onViewAll,
  onRowClick,
}: RecentActivityCardProps) {
  const rows = useRecentActivities(db, limit);

  function getIconConfig(kind: ActivityFeedRow['kind']) {
    switch (kind) {
      case 'pickup':
        return {
          Icon: PackageMinus,
          boxClass: 'bg-[#CCFBF1] text-[#0D9488]',
        };
      case 'loan':
        return {
          Icon: Handshake,
          boxClass: 'bg-[#E0F2FE] text-[#0284C7]',
        };
      case 'damage':
        return {
          Icon: Wrench,
          boxClass: 'bg-[#FEF3C7] text-[#D97706]',
        };
      case 'request':
        return {
          Icon: ClipboardList,
          boxClass: 'bg-[#E0E7FF] text-[#4F46E5]',
        };
    }
  }

  return (
    <section className="rounded-[20px] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Catatan transaksi real-time dari Firestore
          </p>
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded-xl bg-[#F6F8FC] px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#DBEAFE]/60 transition-colors whitespace-nowrap"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Belum ada aktivitas atau peminjaman sarpras tercatat.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {rows.map((row) => {
            const { Icon, boxClass } = getIconConfig(row.kind);
            return (
              <div
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.kind) : undefined}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1 ${
                  onRowClick
                    ? 'cursor-pointer rounded-xl px-2 -mx-2 hover:bg-[#F6F8FC] transition-colors'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${boxClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {row.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {row.actor}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 pl-13 sm:pl-0">
                  <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                    {row.meta}
                  </span>
                  <StatusBadge status={row.badge} />
                  <span className="text-xs font-mono tabular-nums text-slate-400 w-24 text-right hidden md:inline-block">
                    {formatDateID(row.date)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
