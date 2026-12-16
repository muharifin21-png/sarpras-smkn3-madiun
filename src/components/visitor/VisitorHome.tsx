import {
  ShieldCheck,
  Lock,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowRight,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { PortalSection } from '../../types/sarpras';

interface VisitorHomeProps {
  isAuthenticated: boolean;
  adminLoginLoading?: boolean;
  onSelectAdminInventory: () => void;
  onNavigate: (section: Exclude<PortalSection, 'home'>) => void;
}

export function VisitorHome({
  isAuthenticated,
  adminLoginLoading = false,
  onSelectAdminInventory,
  onNavigate,
}: VisitorHomeProps) {
  return (
    <div className="min-h-[calc(100vh-140px)] flex flex-col justify-center py-6 sm:py-10 animate-fade-in">
      <div className="max-w-6xl mx-auto w-full space-y-8 sm:space-y-10">
        {/* Clean Portal Identity Header */}
        <section className="text-center max-w-2xl mx-auto space-y-3 px-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#DBEAFE] px-3.5 py-1.5 text-xs font-bold text-[#1D4ED8]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>PORTAL LAYANAN ONLINE</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
            SI-SARPRAS SMKN 3 MADIUN
          </h1>
          <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
            Sistem Manajemen Inventaris, Peminjaman &amp; Pemeliharaan Sarana Prasarana.
            Silakan pilih layanan yang ingin Anda akses di bawah ini.
          </p>
        </section>

        {/* 4 Minimalist Portal Selector Cards */}
        <section
          aria-label="Pilihan Menu Layanan Portal"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          {/* 1. Inventaris Admin */}
          <button
            type="button"
            disabled={adminLoginLoading}
            onClick={onSelectAdminInventory}
            className="group text-left rounded-[20px] bg-white p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-8px_rgba(15,23,42,0.12)] border border-slate-100/80 transition-all duration-200 flex flex-col justify-between disabled:opacity-70"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#080D1E] text-white shadow-[0_6px_16px_rgba(8,13,30,0.22)]">
                  {adminLoginLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-6 w-6" />
                  )}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E0E7FF] px-2.5 py-1 text-[11px] font-bold text-[#4338CA]">
                  <Lock className="h-3 w-3" />
                  <span>Khusus Admin</span>
                </span>
              </div>

              <h2 className="mt-5 text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                Inventaris Admin
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
                Kelola stok Instalasi Listrik, Instalasi Air, Bahan Kimia &amp; Non-Kimia,
                pengadaan, serta catatan pengambilan barang.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#1D4ED8]">
              <span>
                {adminLoginLoading
                  ? 'Membuka Login Google...'
                  : isAuthenticated
                    ? 'Masuk Dashboard Admin'
                    : 'Login Google Admin'}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 2. Peminjaman Sarpras */}
          <button
            type="button"
            onClick={() => onNavigate('peminjaman')}
            className="group text-left rounded-[20px] bg-white p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-8px_rgba(59,102,245,0.16)] border border-slate-100/80 transition-all duration-200 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DBEAFE] text-[#2563EB]">
                  <Handshake className="h-6 w-6" />
                </div>
                <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                  Pengunjung
                </span>
              </div>

              <h2 className="mt-5 text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                Peminjaman Sarpras
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
                Cek ketersediaan proyektor, sound system, kamera, atau alat bengkel, lalu
                ajukan peminjaman dengan bukti Google Drive.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#2563EB]">
              <span>Buka Peminjaman</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. Laporan Kerusakan */}
          <button
            type="button"
            onClick={() => onNavigate('kerusakan')}
            className="group text-left rounded-[20px] bg-white p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-8px_rgba(217,119,6,0.14)] border border-slate-100/80 transition-all duration-200 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                  <Wrench className="h-6 w-6" />
                </div>
                <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                  Pengunjung
                </span>
              </div>

              <h2 className="mt-5 text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                Laporan Kerusakan
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
                Laporkan kerusakan fasilitas ruang kelas, laboratorium, instalasi air/listrik
                lengkap dengan foto bukti Google Drive.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#2563EB]">
              <span>Buat Laporan</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 4. Permintaan Barang */}
          <button
            type="button"
            onClick={() => onNavigate('permintaan')}
            className="group text-left rounded-[20px] bg-white p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-8px_rgba(79,70,229,0.16)] border border-slate-100/80 transition-all duration-200 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
                  <ClipboardList className="h-6 w-6" />
                </div>
                <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                  Pengunjung
                </span>
              </div>

              <h2 className="mt-5 text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                Permintaan Barang
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
                Ajukan usulan pengadaan bahan praktik, perlengkapan instalasi, atau sarana
                penunjang untuk unit/jurusan Anda.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#2563EB]">
              <span>Ajukan Permintaan</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </section>
      </div>
    </div>
  );
}
