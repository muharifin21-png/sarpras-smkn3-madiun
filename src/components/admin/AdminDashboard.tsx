import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Sparkles,
  FileSpreadsheet,
  FileText,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { AdminSection, SarprasDatabase } from '../../types/sarpras';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { LowStockBadge } from '../ui/StatusBadge';
import {
  CategoryDonutChart,
  SparklineArea,
  SplineActivityChart,
} from '../charts/DashboardCharts';
import { RecentActivityCard } from '../charts/RecentActivityList';

interface AdminDashboardProps {
  db: SarprasDatabase;
  onNavigateTab: (tab: AdminSection) => void;
  onSeedInitialData: () => Promise<void>;
}

export function AdminDashboard({
  db,
  onNavigateTab,
  onSeedInitialData,
}: AdminDashboardProps) {
  const [confirmSeedOpen, setConfirmSeedOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const totalInventoryCount = db.inventoryItems.length;
  const totalAssetCount = db.sarprasAssets.length;
  const isDatabaseEmpty = totalInventoryCount === 0 && totalAssetCount === 0;

  const totalInventoryUnits = useMemo(
    () => db.inventoryItems.reduce((sum, i) => sum + i.currentStock, 0),
    [db.inventoryItems]
  );
  const availableLoanUnits = useMemo(
    () => db.sarprasAssets.reduce((sum, a) => sum + a.availableStock, 0),
    [db.sarprasAssets]
  );

  const lowStockItems = db.inventoryItems.filter((i) => i.currentStock < 5);
  const lowStockAssets = db.sarprasAssets.filter((a) => a.availableStock < 5);
  const totalLowStock = lowStockItems.length + lowStockAssets.length;

  const activeLoansCount = db.loanRecords.filter(
    (l) => l.status === 'Proses Peminjaman'
  ).length;
  const newDamageCount = db.damageReports.filter(
    (d) => d.status === 'Menunggu'
  ).length;
  const pendingRequestsCount = db.itemRequests.filter(
    (r) => r.status === 'Proses'
  ).length;

  const stockSparkline = useMemo(() => {
    const base = Math.max(8, Math.round((totalInventoryUnits + availableLoanUnits) / 6));
    return [
      Math.max(2, base - 4),
      Math.max(3, base - 1),
      Math.max(2, base - 2),
      base + 3,
      base + 1,
      base + 5,
    ];
  }, [totalInventoryUnits, availableLoanUnits]);

  const loanSparkline = useMemo(() => {
    const c = Math.max(2, activeLoansCount);
    return [1, c + 1, Math.max(1, c - 1), c + 2, c, c + 3];
  }, [activeLoansCount]);

  const reportSparkline = useMemo(() => {
    const c = Math.max(2, newDamageCount + pendingRequestsCount);
    return [c + 2, c + 1, c + 3, Math.max(1, c - 1), c + 1, c];
  }, [newDamageCount, pendingRequestsCount]);

  async function handleConfirmSeed() {
    setConfirmSeedOpen(false);
    setSeeding(true);
    try {
      await onSeedInitialData();
    } finally {
      setSeeding(false);
    }
  }

  function handleExportMonthlyExcel() {
    const headers = [
      'Modul',
      'Nama Item / Perihal',
      'Kategori / Unit',
      'Jumlah / Stok',
      'Status / Lokasi',
      'Tanggal Terbaru',
    ];
    const rows = [
      ...db.inventoryItems.map((i) => [
        'Inventaris',
        i.name,
        i.category === 'listrik'
          ? 'Instalasi Listrik'
          : i.category === 'air'
            ? 'Instalasi Air'
            : `Bahan Praktik (${i.subCategory || 'Umum'})`,
        `${i.currentStock} ${i.unit}`,
        i.currentStock < 5 ? 'Stok Menipis' : 'Aman',
        formatDateID(i.lastProcurementDate),
      ]),
      ...db.loanRecords.map((l) => [
        'Peminjaman',
        l.assetName,
        `${l.borrowerName} (${l.unitClass})`,
        `${l.quantity} Unit`,
        l.status,
        formatDateID(l.loanDate),
      ]),
      ...db.damageReports.map((d) => [
        'Kerusakan',
        d.description,
        `${d.location} (${d.reporterName})`,
        '1 Laporan',
        d.status,
        formatDateID(d.reportDate),
      ]),
      ...db.itemRequests.map((r) => [
        'Permintaan',
        r.itemName,
        `${r.requesterName} (${r.unitClass})`,
        `${r.quantity} ${r.unit}`,
        r.status,
        formatDateID(r.requestDate),
      ]),
    ];
    exportToExcel('Rekap_Bulanan_Sarpras_SMKN3_Madiun', 'Rekap Bulanan', headers, rows);
  }

  function handleExportMonthlyPDF() {
    const headers = [
      'Modul',
      'Nama Item / Perihal',
      'Kategori / Unit',
      'Jumlah / Stok',
      'Status',
      'Tanggal',
    ];
    const rows = [
      ...db.inventoryItems.map((i) => [
        'Inventaris',
        i.name,
        i.category === 'listrik'
          ? 'Listrik'
          : i.category === 'air'
            ? 'Air'
            : i.subCategory || 'Bahan Praktik',
        `${i.currentStock} ${i.unit}`,
        i.currentStock < 5 ? 'Stok Menipis' : 'Aman',
        formatDateID(i.lastProcurementDate),
      ]),
      ...db.loanRecords.map((l) => [
        'Peminjaman',
        l.assetName,
        `${l.borrowerName} (${l.unitClass})`,
        `${l.quantity} Unit`,
        l.status,
        formatDateID(l.loanDate),
      ]),
      ...db.damageReports.map((d) => [
        'Kerusakan',
        d.location,
        d.reporterName,
        '1 Laporan',
        d.status,
        formatDateID(d.reportDate),
      ]),
      ...db.itemRequests.map((r) => [
        'Permintaan',
        r.itemName,
        `${r.requesterName} (${r.unitClass})`,
        `${r.quantity} ${r.unit}`,
        r.status,
        formatDateID(r.requestDate),
      ]),
    ];
    exportToPDF(
      'Rekap_Bulanan_Sarpras_SMKN3_Madiun',
      'Laporan Rekapitulasi Bulanan Sarana & Prasarana',
      'Seluruh Data Inventaris, Peminjaman, Kerusakan & Permintaan',
      headers,
      rows
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Summary Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[20px] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            Ringkasan Operasional Admin Sarpras
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Sinkronisasi real-time Firebase Firestore untuk seluruh modul SMKN 3 Madiun.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportMonthlyExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3.5 py-2 text-xs font-semibold text-[#15803D] hover:bg-emerald-200/80 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Rekap Bulanan Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportMonthlyPDF}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-200/80 transition-colors whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>Rekap Bulanan PDF</span>
          </button>
        </div>
      </div>

      {/* Empty Firestore Seed Prompt */}
      {isDatabaseEmpty && (
        <div
          className="rounded-[20px] p-5 sm:p-6 text-white shadow-[0_10px_28px_-6px_rgba(59,102,245,0.35)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            background: 'linear-gradient(135deg, #3B66F5 0%, #5B46F6 100%)',
          }}
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Database Firestore Masih Kosong
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-blue-100">
                Isi data contoh awal (Instalasi Listrik, Air, Bahan Praktik Kimia &amp;
                Non-Kimia, Aset Sarpras, dan riwayat) secara otomatis untuk langsung uji
                coba aplikasi.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => setConfirmSeedOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#2563EB] hover:bg-blue-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {seeding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            <span>
              {seeding
                ? 'Mengisi Data...'
                : 'Isi Data Contoh Awal (Seed Data)'}
            </span>
          </button>
        </div>
      )}

      {/* Row 1: 3 KPI Sparkline Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => onNavigateTab('listrik')}
          className="text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-400">
              Total Stok Tersedia
            </p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
              {totalInventoryUnits + availableLoanUnits}
            </p>
            <p className="mt-2 text-xs font-semibold text-[#10B981]">
              {totalInventoryCount} habis pakai · {totalAssetCount} aset pinjam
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
          onClick={() => onNavigateTab('peminjaman')}
          className="text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-400">
              Peminjaman Aktif
            </p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
              {activeLoansCount}
            </p>
            <p className="mt-2 text-xs font-semibold text-[#10B981]">
              {availableLoanUnits} unit siap dipinjam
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
          onClick={() => onNavigateTab('kerusakan')}
          className="text-left rounded-[20px] bg-white p-5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_-4px_rgba(59,102,245,0.12)] transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-400">
              Laporan &amp; Permintaan
            </p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0F172A]">
              {newDamageCount + pendingRequestsCount}
            </p>
            <p className="mt-2 text-xs font-semibold text-[#10B981]">
              {newDamageCount} kerusakan baru · {pendingRequestsCount} permintaan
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <SplineActivityChart db={db} />
        </div>
        <div className="lg:col-span-4">
          <CategoryDonutChart db={db} />
        </div>
      </div>

      {/* Row 3: Low Stock Alert Panel + Cloud Sync Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Peringatan Stok Menipis (&lt; 5 Unit)
              </h2>
            </div>
            <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold font-mono tabular-nums text-rose-700">
              {totalLowStock} Item
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {totalLowStock === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">
                {isDatabaseEmpty
                  ? 'Belum ada data barang. Klik tombol Seed Data di atas untuk memulai.'
                  : 'Seluruh stok inventaris dan aset peminjaman dalam kondisi aman (≥ 5 unit).'}
              </p>
            ) : (
              <>
                {lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#F6F8FC] transition-colors"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category === 'listrik'
                          ? 'Instalasi Listrik'
                          : item.category === 'air'
                            ? 'Instalasi Air'
                            : `Bahan Praktik · ${item.subCategory}`}{' '}
                        · {item.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <LowStockBadge stock={item.currentStock} unit={item.unit} />
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateTab(
                            item.category === 'listrik'
                              ? 'listrik'
                              : item.category === 'air'
                                ? 'air'
                                : item.subCategory === 'Bahan Kimia'
                                  ? 'bahan_kimia'
                                  : 'bahan_non_kimia'
                          )
                        }
                        className="rounded-xl bg-[#DBEAFE] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#2563EB] hover:text-white transition-colors whitespace-nowrap"
                      >
                        Restok
                      </button>
                    </div>
                  </div>
                ))}
                {lowStockAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#F6F8FC] transition-colors"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{asset.name}</p>
                      <p className="text-xs text-slate-500">
                        Aset Peminjaman Sarpras · {asset.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <LowStockBadge stock={asset.availableStock} unit="Unit" />
                      <button
                        type="button"
                        onClick={() => onNavigateTab('peminjaman')}
                        className="rounded-xl bg-[#DBEAFE] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#2563EB] hover:text-white transition-colors whitespace-nowrap"
                      >
                        Kelola
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Cloud Sync & Seed Card */}
        <div className="lg:col-span-5 rounded-[20px] bg-white p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Sinkronisasi Firebase Cloud
                </h2>
                <p className="text-xs text-slate-500">
                  Firestore Real-Time &amp; Google Auth (Spark Plan)
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#F6F8FC] p-4 text-xs text-slate-600 space-y-2 leading-relaxed">
              <p className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>Real-time Listener &amp; Transaksi Atomik Aktif</span>
              </p>
              <p>
                Setiap pengambilan stok dan peminjaman oleh guru atau siswa dari HP
                menggunakan <code className="font-mono text-[#2563EB]">runTransaction</code>{' '}
                sehingga sisa stok langsung terbarui secara akurat di semua perangkat.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Pembaruan:{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {new Date(db.lastUpdated).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </span>
            <button
              type="button"
              disabled={!isDatabaseEmpty || seeding}
              onClick={() => setConfirmSeedOpen(true)}
              title={
                isDatabaseEmpty
                  ? 'Isi database Firestore yang masih kosong dengan data contoh'
                  : 'Database sudah memiliki data'
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#2563EB] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Isi Data Contoh Awal</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 4: Full-width Recent Activity Table */}
      <RecentActivityCard
        db={db}
        limit={6}
        onViewAll={() => onNavigateTab('peminjaman')}
        onRowClick={(kind) => {
          if (kind === 'pickup') onNavigateTab('listrik');
          else if (kind === 'loan') onNavigateTab('peminjaman');
          else if (kind === 'damage') onNavigateTab('kerusakan');
          else onNavigateTab('permintaan');
        }}
      />

      <ConfirmModal
        open={confirmSeedOpen}
        title="Isi Data Contoh Awal ke Firestore?"
        message="Sistem akan mengisi koleksi Firestore yang masih kosong dengan data contoh realistis SMKN 3 Madiun (Instalasi Listrik, Air, Bahan Kimia & Non-Kimia, Aset Sarpras, serta contoh transaksi)."
        confirmLabel="Ya, Isi Data Contoh"
        variant="primary"
        onConfirm={handleConfirmSeed}
        onCancel={() => setConfirmSeedOpen(false)}
      />
    </div>
  );
}
