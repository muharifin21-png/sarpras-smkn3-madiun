import { useMemo } from 'react';
import {
  Package,
  Handshake,
  Wrench,
  ClipboardList,
  Zap,
  Droplets,
  FlaskConical,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { PortalSection, SarprasDatabase } from '../../types/sarpras';
import {
  CategoryDonutChart,
  SparklineArea,
  SplineActivityChart,
} from '../charts/DashboardCharts';
import { RecentActivityCard } from '../charts/RecentActivityList';

interface VisitorHomeProps {
  db: SarprasDatabase;
  onNavigate: (section: PortalSection) => void;
}

export function VisitorHome({ db, onNavigate }: VisitorHomeProps) {
  const totalInventoryUnits = useMemo(
    () => db.inventoryItems.reduce((sum, i) => sum + i.currentStock, 0),
    [db.inventoryItems]
  );
  const availableLoanUnits = useMemo(
    () => db.sarprasAssets.reduce((sum, a) => sum + a.availableStock, 0),
    [db.sarprasAssets]
  );
  const totalAvailableUnits = totalInventoryUnits + availableLoanUnits;

  const activeLoansCount = db.loanRecords.filter(
    (l) => l.status === 'Proses Peminjaman'
  ).length;
  const pendingDamageCount = db.damageReports.filter(
    (d) => d.status !== 'Selesai'
  ).length;
  const pendingRequestsCount = db.itemRequests.filter(
    (r) => r.status === 'Proses'
  ).length;

  const totalReportsAndRequests = pendingDamageCount + pendingRequestsCount;
  const lowStockCount = db.inventoryItems.filter((i) => i.currentStock < 5).length;

  // Dynamic sparkline points derived from current records
  const stockSparkline = useMemo(() => {
    const base = Math.max(8, Math.round(totalAvailableUnits / 6));
    return [
      Math.max(2, base - 4),
      Math.max(3, base - 1),
      Math.max(2, base - 3),
      base + 2,
      base + 1,
      Math.max(4, base + 4),
    ];
  }, [totalAvailableUnits]);

  const loanSparkline = useMemo(() => {
    const c = Math.max(2, activeLoansCount);
    return [1, c + 1, Math.max(1, c - 1), c + 2, c, c + 3];
  }, [activeLoansCount]);

  const reportSparkline = useMemo(() => {
    const c = Math.max(2, totalReportsAndRequests);
    return [c + 2, c + 1, c + 3, Math.max(1, c - 1), c + 1, c];
  }, [totalReportsAndRequests]);

  // Mobile category breakdown bars
  const categoryBreakdown = useMemo(() => {
    const listrik = db.inventoryItems
      .filter((i) => i.category === 'listrik')
      .reduce((s, i) => s + i.currentStock, 0);
    const air = db.inventoryItems
      .filter((i) => i.category === 'air')
      .reduce((s, i) => s + i.currentStock, 0);
    const kimia = db.inventoryItems
      .filter(
        (i) => i.category === 'bahan_praktik' && i.subCategory === 'Bahan Kimia'
      )
      .reduce((s, i) => s + i.currentStock, 0);
    const nonKimia = db.inventoryItems
      .filter(
        (i) => i.category === 'bahan_praktik' && i.subCategory !== 'Bahan Kimia'
      )
      .reduce((s, i) => s + i.currentStock, 0);

    const total = Math.max(1, listrik + air + kimia + nonKimia);
    return [
      {
        label: 'Instalasi Listrik',
        value: listrik,
        pct: Math.round((listrik / total) * 100),
        icon: Zap,
        iconBox: 'bg-[#DBEAFE] text-[#2563EB]',
        barColor: 'bg-[#2563EB]',
      },
      {
        label: 'Instalasi Air',
        value: air,
        pct: Math.round((air / total) * 100),
        icon: Droplets,
        iconBox: 'bg-[#E0F2FE] text-[#0284C7]',
        barColor: 'bg-[#38BDF8]',
      },
      {
        label: 'Bahan Kimia',
        value: kimia,
        pct: Math.round((kimia / total) * 100),
        icon: FlaskConical,
        iconBox: 'bg-[#DCFCE7] text-[#15803D]',
        barColor: 'bg-[#10B981]',
      },
      {
        label: 'Bahan Non-Kimia',
        value: nonKimia,
        pct: Math.round((nonKimia / total) * 100),
        icon: Layers,
        iconBox: 'bg-[#E0E7FF] text-[#4F46E5]',
        barColor: 'bg-[#818CF8]',
      },
    ];
  }, [db.inventoryItems]);

  const quickActions: Array<{
    id: PortalSection;
    label: string;
    icon: typeof Package;
    boxClass: string;
  }> = [
    {
      id: 'inventaris',
      label: 'Ambil Stok',
      icon: Package,
      boxClass: 'bg-[#DBEAFE] text-[#2563EB]',
    },
    {
      id: 'peminjaman',
      label: 'Pinjam',
      icon: Handshake,
      boxClass: 'bg-[#CCFBF1] text-[#0D9488]',
    },
    {
      id: 'kerusakan',
      label: 'Lapor Rusak',
      icon: Wrench,
      boxClass: 'bg-[#FEF3C7] text-[#D97706]',
    },
    {
      id: 'permintaan',
      label: 'Minta Barang',
      icon: ClipboardList,
      boxClass: 'bg-[#E0E7FF] text-[#4F46E5]',
    },
  ];

  return (
    <div className="animate-fade-in">
      {/* ================= DESKTOP VIEW (>= 768px) ================= */}
      <div className="hidden md:block space-y-5">
        {/* Row 1: 3 KPI Sparkline Cards */}
        <div className="grid grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('inventaris')}
            className="group text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400">
                Total Stok Tersedia
              </p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
                {totalAvailableUnits}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#10B981]">
                {db.inventoryItems.length} item ·{' '}
                {lowStockCount > 0 ? `${lowStockCount} menipis` : 'Stok aman'}
              </p>
            </div>
            <SparklineArea
              values={stockSparkline}
              stroke="#3B66F5"
              fillFrom="rgba(59, 102, 245, 0.22)"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('peminjaman')}
            className="group text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400">
                Peminjaman Aktif
              </p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
                {activeLoansCount}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#10B981]">
                {availableLoanUnits} unit aset siap dipinjam
              </p>
            </div>
            <SparklineArea
              values={loanSparkline}
              stroke="#4F46E5"
              fillFrom="rgba(99, 102, 241, 0.22)"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('kerusakan')}
            className="group text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400">
                Laporan &amp; Permintaan
              </p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
                {totalReportsAndRequests}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#10B981]">
                {pendingDamageCount} kerusakan · {pendingRequestsCount} permintaan
              </p>
            </div>
            <SparklineArea
              values={reportSparkline}
              stroke="#10B981"
              fillFrom="rgba(16, 185, 129, 0.20)"
            />
          </button>
        </div>

        {/* Row 2: 8-col Spline Chart + 4-col Donut Chart */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-8">
            <SplineActivityChart db={db} />
          </div>
          <div className="col-span-4">
            <CategoryDonutChart db={db} />
          </div>
        </div>

        {/* Row 3: Recent Activity & Loans Table */}
        <RecentActivityCard
          db={db}
          limit={6}
          onViewAll={() => onNavigate('peminjaman')}
          onRowClick={(kind) => {
            if (kind === 'pickup') onNavigate('inventaris');
            else if (kind === 'loan') onNavigate('peminjaman');
            else if (kind === 'damage') onNavigate('kerusakan');
            else onNavigate('permintaan');
          }}
        />
      </div>

      {/* ================= MOBILE VIEW (< 768px) ================= */}
      <div className="md:hidden space-y-5">
        {/* Hero Banner Card (Blue-Indigo Gradient) */}
        <section
          className="rounded-[22px] p-5 text-white shadow-[0_12px_28px_-6px_rgba(59,102,245,0.42)]"
          style={{
            background: 'linear-gradient(135deg, #3B66F5 0%, #5B46F6 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              <Sparkles className="h-3 w-3" />
              Layanan Tanpa Login
            </span>
            <span className="text-[11px] font-medium text-blue-100">
              Real-time Online
            </span>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-blue-100">
              Total Stok Sarpras Tersedia
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums tracking-tight">
                {totalAvailableUnits}
              </span>
              <span className="text-xs font-medium text-blue-100">
                Unit &amp; Bahan
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] text-blue-100">Dipinjam</p>
              <p className="text-sm font-bold font-mono tabular-nums">
                {activeLoansCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-blue-100">Kerusakan</p>
              <p className="text-sm font-bold font-mono tabular-nums">
                {pendingDamageCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-blue-100">Permintaan</p>
              <p className="text-sm font-bold font-mono tabular-nums">
                {pendingRequestsCount}
              </p>
            </div>
          </div>
        </section>

        {/* 4 Quick Action Buttons */}
        <section aria-label="Aksi Cepat" className="grid grid-cols-4 gap-2.5">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.id)}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white p-3 shadow-[0_4px_18px_-2px_rgba(15,23,42,0.04)] active:scale-95 transition-transform"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${act.boxClass}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-[#0F172A] text-center leading-tight">
                  {act.label}
                </span>
              </button>
            );
          })}
        </section>

        {/* Mini Weekly Activity Curve */}
        <SplineActivityChart db={db} compact />

        {/* Kategori Inventaris Breakdown Card */}
        <section className="rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#0F172A]">
              Kategori Inventaris
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventaris')}
              className="text-xs font-semibold text-[#2563EB]"
            >
              Ambil Stok
            </button>
          </div>

          <div className="space-y-4">
            {categoryBreakdown.map((cat) => {
              const Icon = cat.icon;
              return (
                <div key={cat.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.iconBox}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">
                          {cat.label}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {cat.value} unit tersedia
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold font-mono tabular-nums text-[#0F172A]">
                      {cat.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${cat.barColor}`}
                      style={{ width: `${Math.max(4, cat.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
