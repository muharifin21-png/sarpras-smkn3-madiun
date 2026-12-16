import {
  Package,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowRight,
  Zap,
  Droplets,
  FlaskConical,
  AlertTriangle,
} from 'lucide-react';
import type { PortalSection, SarprasDatabase } from '../../types/sarpras';

interface VisitorHomeProps {
  db: SarprasDatabase;
  onNavigate: (section: PortalSection) => void;
}

export function VisitorHome({ db, onNavigate }: VisitorHomeProps) {
  const totalInventoryItems = db.inventoryItems.length;
  const lowStockCount = db.inventoryItems.filter((i) => i.currentStock < 5).length;
  const availableLoanUnits = db.sarprasAssets.reduce(
    (sum, a) => sum + a.availableStock,
    0
  );
  const activeLoansCount = db.loanRecords.filter(
    (l) => l.status === 'Proses Peminjaman'
  ).length;
  const pendingDamageCount = db.damageReports.filter(
    (d) => d.status !== 'Selesai'
  ).length;
  const pendingRequestsCount = db.itemRequests.filter(
    (r) => r.status === 'Proses'
  ).length;

  const menuCards: Array<{
    id: PortalSection;
    title: string;
    subtitle: string;
    description: string;
    statText: string;
    icon: typeof Package;
    highlights: Array<{ label: string; icon?: typeof Zap }>;
  }> = [
    {
      id: 'inventaris',
      title: 'Inventaris Barang',
      subtitle: 'Pengambilan Stok & Cek Ketersediaan',
      description:
        'Akses stok real-time instalasi listrik, instalasi air, serta bahan praktik kimia dan non-kimia untuk kegiatan pembelajaran dan pemeliharaan.',
      statText: `${totalInventoryItems} jenis barang tercatat`,
      icon: Package,
      highlights: [
        { label: 'Instalasi Listrik', icon: Zap },
        { label: 'Instalasi Air', icon: Droplets },
        { label: 'Bahan Kimia & Non-Kimia', icon: FlaskConical },
      ],
    },
    {
      id: 'peminjaman',
      title: 'Peminjaman Sarpras',
      subtitle: 'Katalog Aset & Pengajuan Pinjam',
      description:
        'Pinjam proyektor LCD, kabel roll, sound portable, kamera, hingga kunci bengkel lengkap dengan bukti serah terima foto.',
      statText: `${availableLoanUnits} unit siap dipinjam · ${activeLoansCount} sedang dipinjam`,
      icon: Handshake,
      highlights: [
        { label: 'Cek Sisa Stok' },
        { label: 'Upload Foto Bukti' },
        { label: 'Pantau Status Pinjam' },
      ],
    },
    {
      id: 'kerusakan',
      title: 'Laporan Kerusakan',
      subtitle: 'Pelaporan Fasilitas & Perbaikan',
      description:
        'Laporkan kerusakan ruang kelas, bengkel, laboratorium, atau instalasi disertai dokumentasi foto melalui Google Drive sekolah.',
      statText: `${pendingDamageCount} laporan dalam penanganan`,
      icon: Wrench,
      highlights: [
        { label: 'Upload Foto Google Drive' },
        { label: 'Lokasi & Uraian Detail' },
        { label: 'Pantau Progres Perbaikan' },
      ],
    },
    {
      id: 'permintaan',
      title: 'Permintaan Barang',
      subtitle: 'Pengajuan Kebutuhan Unit & Kelas',
      description:
        'Ajukan pengadaan barang atau bahan praktik baru untuk mendukung kebutuhan kelas, bengkel, laboratorium, dan unit kerja.',
      statText: `${pendingRequestsCount} pengajuan berstatus Proses`,
      icon: ClipboardList,
      highlights: [
        { label: 'Kategori Lengkap' },
        { label: 'Catatan Fungsi Barang' },
        { label: 'Transparansi Status' },
      ],
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-[#BAE6FD] bg-gradient-to-br from-[#1E3A8A] via-[#1E40AF] to-[#1D4ED8] p-6 sm:p-8 lg:p-10 text-white shadow-sm">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#BAE6FD]">
            Portal Layanan Pengunjung · Guru, Siswa &amp; Unit Kerja
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            SI-SARPRAS SMKN 3 MADIUN
          </h1>
          <p className="text-sm sm:text-base text-blue-100 leading-relaxed max-w-2xl">
            Sistem Manajemen Inventaris, Peminjaman &amp; Pemeliharaan Sarana Prasarana.
            Gunakan menu layanan di bawah tanpa perlu login untuk mengambil stok bahan,
            meminjam aset sarpras, melapor kerusakan, atau mengajukan kebutuhan barang.
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-xs">
            <p className="text-xs text-blue-100">Jenis Item Inventaris</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
              {totalInventoryItems}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-xs">
            <p className="text-xs text-blue-100">Unit Sarpras Siap Pinjam</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
              {availableLoanUnits}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-xs">
            <p className="text-xs text-blue-100">Laporan Kerusakan Aktif</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
              {pendingDamageCount}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-xs">
            <p className="text-xs text-blue-100">Stok Menipis (&lt; 5)</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#BAE6FD] flex items-center gap-1.5">
              {lowStockCount > 0 && <AlertTriangle className="h-4 w-4 text-amber-300" />}
              {lowStockCount}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Portal Menu Cards */}
      <section aria-labelledby="portal-menu-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2
              id="portal-menu-heading"
              className="text-lg sm:text-xl font-bold text-[#1E3A8A]"
            >
              Menu Layanan Utama
            </h2>
            <p className="text-sm text-slate-600">
              Pilih layanan yang dibutuhkan oleh guru, siswa, bengkel, atau laboratorium.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {menuCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-left rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:scale-[1.015] hover:border-[#BAE6FD] hover:bg-[#E0F2FE]/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#1E3A8A] group-hover:bg-[#1E3A8A] group-hover:text-white transition-colors">
                      <Icon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">{card.subtitle}</p>
                      <h3 className="text-lg font-bold text-[#1E3A8A] mt-0.5">
                        {card.title}
                      </h3>
                    </div>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 group-hover:border-[#BAE6FD] group-hover:bg-[#E0F2FE] group-hover:text-[#1E3A8A] transition-colors">
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>

                <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                  {card.description}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600">
                    {card.highlights.map((h, idx) => (
                      <span key={h.label} className="inline-flex items-center gap-1">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                        )}
                        <span>{h.label}</span>
                      </span>
                    ))}
                  </div>
                  <span className="font-semibold text-[#1E3A8A] tabular-nums">
                    {card.statText}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
