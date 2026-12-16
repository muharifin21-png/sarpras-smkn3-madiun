import { useState } from 'react';
import {
  Package,
  AlertTriangle,
  Handshake,
  Wrench,
  ClipboardList,
  Database,
  Sparkles,
  ArrowRight,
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

  const statCards: Array<{
    label: string;
    value: number;
    helper: string;
    icon: typeof Package;
    tone: 'navy' | 'rose' | 'amber' | 'sky';
    targetTab: AdminSection;
  }> = [
    {
      label: 'Total Item',
      value: totalInventoryCount + totalAssetCount,
      helper: `${totalInventoryCount} habis pakai · ${totalAssetCount} aset pinjam`,
      icon: Package,
      tone: 'navy',
      targetTab: 'listrik',
    },
    {
      label: 'Barang Stok Menipis',
      value: totalLowStock,
      helper: 'Sisa stok < 5 unit',
      icon: AlertTriangle,
      tone: 'rose',
      targetTab: 'listrik',
    },
    {
      label: 'Peminjaman Aktif',
      value: activeLoansCount,
      helper: 'Sedang dipinjam unit/siswa',
      icon: Handshake,
      tone: 'amber',
      targetTab: 'peminjaman',
    },
    {
      label: 'Laporan Kerusakan Baru',
      value: newDamageCount,
      helper: 'Menunggu penanganan teknisi',
      icon: Wrench,
      tone: 'sky',
      targetTab: 'kerusakan',
    },
    {
      label: 'Permintaan Belum Selesai',
      value: pendingRequestsCount,
      helper: 'Pengajuan berstatus Proses',
      icon: ClipboardList,
      tone: 'amber',
      targetTab: 'permintaan',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1E3A8A]">
            Dashboard Ringkasan Sarpras
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sinkronisasi real-time Firebase Firestore untuk inventaris, peminjaman,
            kerusakan, dan permintaan barang SMKN 3 Madiun.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportMonthlyExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Rekap Bulanan Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportMonthlyPDF}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 transition-colors whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>Rekap Bulanan PDF</span>
          </button>
        </div>
      </div>

      {/* Empty Firestore Seed Prompt */}
      {isDatabaseEmpty && (
        <div className="rounded-2xl border border-[#BAE6FD] bg-[#E0F2FE]/60 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E3A8A] text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1E3A8A]">
                Database Firestore Masih Kosong
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-700">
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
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

      {/* 5 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          const cardBg =
            card.tone === 'rose' && card.value > 0
              ? 'border-rose-200 bg-rose-50/70'
              : 'border-slate-200 bg-white';
          const iconBox =
            card.tone === 'rose'
              ? 'bg-rose-100 text-rose-700'
              : card.tone === 'amber'
                ? 'bg-amber-100 text-amber-800'
                : card.tone === 'sky'
                  ? 'bg-[#E0F2FE] text-[#1E3A8A]'
                  : 'bg-[#1E3A8A] text-white';

          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.targetTab)}
              className={`text-left rounded-2xl border p-4 transition-all hover:border-[#BAE6FD] hover:shadow-sm ${cardBg}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconBox}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-600">{card.label}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{card.helper}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Low Stock Alert Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-rose-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <h2 className="text-sm font-bold text-rose-900">
                Peringatan Stok Menipis (&lt; 5 Unit)
              </h2>
            </div>
            <span className="text-xs font-semibold font-mono tabular-nums text-rose-800">
              {totalLowStock} Item
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {totalLowStock === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">
                {isDatabaseEmpty
                  ? 'Belum ada data barang. Klik tombol Seed Data di atas untuk memulai.'
                  : 'Seluruh stok inventaris dan aset peminjaman dalam kondisi aman (≥ 5 unit).'}
              </p>
            ) : (
              <>
                {lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-rose-50/30"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{item.name}</p>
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
                                : 'bahan_praktik'
                          )
                        }
                        className="rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white transition-colors whitespace-nowrap"
                      >
                        Restok
                      </button>
                    </div>
                  </div>
                ))}
                {lowStockAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-rose-50/30"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{asset.name}</p>
                      <p className="text-xs text-slate-500">
                        Aset Peminjaman Sarpras · {asset.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <LowStockBadge stock={asset.availableStock} unit="Unit" />
                      <button
                        type="button"
                        onClick={() => onNavigateTab('peminjaman')}
                        className="rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white transition-colors whitespace-nowrap"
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
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#1E3A8A]">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#1E3A8A]">
                  Sinkronisasi Firebase Cloud
                </h2>
                <p className="text-xs text-slate-500">
                  Firestore Real-Time &amp; Google Auth (Spark Plan)
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/40 p-4 text-xs text-slate-700 space-y-2 leading-relaxed">
              <p className="flex items-center gap-1.5 font-semibold text-[#1E3A8A]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Real-time Listener &amp; Transaksi Atomik Aktif</span>
              </p>
              <p>
                Setiap pengambilan stok dan peminjaman oleh guru atau siswa dari HP
                menggunakan <code className="font-mono">runTransaction</code> sehingga
                sisa stok langsung terbarui secara akurat di semua perangkat.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Pembaruan terakhir:{' '}
              <span className="font-mono">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Isi Data Contoh Awal (Seed Data)</span>
            </button>
          </div>
        </div>
      </div>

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
