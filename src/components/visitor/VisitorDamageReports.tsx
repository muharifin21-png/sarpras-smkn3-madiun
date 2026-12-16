import { useMemo, useRef, useState } from 'react';
import {
  Wrench,
  ExternalLink,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Search,
  FolderUp,
  X,
  Loader2,
} from 'lucide-react';
import { SCHOOL_DRIVE_DAMAGE_FOLDER_URL } from '../../data/seedData';
import type { DamageStatus, SarprasDatabase } from '../../types/sarpras';
import {
  compressImageToBase64,
  formatDateID,
  getTodayISO,
  sanitizeExternalUrl,
} from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';
import { PhotoModal } from '../ui/PhotoModal';

interface VisitorDamageReportsProps {
  db: SarprasDatabase;
  onCreateReport: (input: {
    reportDate: string;
    reporterName: string;
    location: string;
    description: string;
    drivePhotoLink?: string;
    fallbackPhotoUrl?: string;
  }) => Promise<void>;
}

export function VisitorDamageReports({
  db,
  onCreateReport,
}: VisitorDamageReportsProps) {
  const [reportDate, setReportDate] = useState(getTodayISO());
  const [reporterName, setReporterName] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [drivePhotoLink, setDrivePhotoLink] = useState('');
  const [fallbackPhotoBase64, setFallbackPhotoBase64] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | DamageStatus>('Semua');

  const [photoModal, setPhotoModal] = useState<{
    open: boolean;
    url: string | null;
    title: string;
  }>({ open: false, url: null, title: '' });

  const fileRef = useRef<HTMLInputElement | null>(null);

  const filteredReports = useMemo(() => {
    return db.damageReports.filter((r) => {
      if (statusFilter !== 'Semua' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.location.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.reporterName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.damageReports, statusFilter, searchQuery]);

  async function handleFallbackUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setPhotoProcessing(true);
    try {
      const base64 = await compressImageToBase64(file, 800, 0.6);
      setFallbackPhotoBase64(base64);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setPhotoProcessing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!reporterName.trim() || !location.trim() || !description.trim()) {
      setFormError('Nama pelapor, lokasi kerusakan, dan uraian kerusakan wajib diisi.');
      return;
    }

    let cleanLink: string | undefined;
    if (drivePhotoLink.trim()) {
      const safe = sanitizeExternalUrl(drivePhotoLink);
      if (!safe) {
        setFormError(
          'Link foto Google Drive harus berupa URL valid (diawali https://).'
        );
        return;
      }
      cleanLink = safe;
    }

    setSubmitting(true);
    try {
      await onCreateReport({
        reportDate,
        reporterName: reporterName.trim(),
        location: location.trim(),
        description: description.trim(),
        drivePhotoLink: cleanLink,
        fallbackPhotoUrl: fallbackPhotoBase64 || undefined,
      });

      setReporterName('');
      setLocation('');
      setDescription('');
      setDrivePhotoLink('');
      setFallbackPhotoBase64('');
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim laporan kerusakan ke Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const approxKb = fallbackPhotoBase64
    ? Math.round((fallbackPhotoBase64.length * 3) / 4 / 1024)
    : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
          Laporan Kerusakan Sarana Prasarana
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Laporkan kerusakan fasilitas kelas, bengkel, laboratorium, atau instalasi agar
          segera ditindaklanjuti oleh tim pemeliharaan sekolah.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-5">
          <div className="rounded-[20px] bg-[#DBEAFE]/55 p-5 sm:p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <FolderUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Unggah Foto / Video ke Google Drive Sekolah
                </h2>
                <p className="text-xs text-slate-600">
                  Alternatif jika mengunggah banyak foto atau video
                </p>
              </div>
            </div>

            <ol className="mt-4 space-y-2.5 text-xs sm:text-sm text-slate-700 list-decimal pl-5 leading-relaxed">
              <li>
                Klik tombol <strong>Buka Folder Google Drive</strong> di bawah ini untuk
                membuka folder arsip foto kerusakan resmi SMKN 3 Madiun.
              </li>
              <li>
                Unggah foto atau video kerusakan yang jelas (beri nama file sesuai
                lokasi, misal: <em>Kran_LabKimia.jpg</em>).
              </li>
              <li>
                Klik kanan pada file &rarr; <strong>Bagikan / Salin Link</strong>, lalu
                tempelkan link tersebut pada kolom formulir di samping.
              </li>
            </ol>

            <a
              href={SCHOOL_DRIVE_DAMAGE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Buka Folder Google Drive Kerusakan</span>
            </a>

            <p className="mt-3 text-[11px] text-slate-600">
              Untuk 1 foto cepat, Anda juga bisa langsung memilih foto dari HP pada tombol{' '}
              <strong>Upload Foto Langsung</strong> di formulir (otomatis terkompresi
              ringan ke Firestore).
            </p>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Formulir Laporan Kerusakan
              </h2>
              <p className="text-xs text-slate-500">
                Lengkapi detail lokasi dan uraian kondisi kerusakan
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="dmg-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tanggal Lapor
                </label>
                <input
                  id="dmg-date"
                  type="date"
                  required
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label
                  htmlFor="dmg-reporter"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Pelapor
                </label>
                <input
                  id="dmg-reporter"
                  type="text"
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Nama guru, siswa, atau staf"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="dmg-location"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Lokasi Kerusakan
              </label>
              <input
                id="dmg-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Bengkel TKR, Lab Kimia, Ruang Kelas X TKJ 1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <label
                htmlFor="dmg-desc"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Uraian Kerusakan
              </label>
              <textarea
                id="dmg-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan bagian yang rusak, gejala kerusakan, atau tingkat urgensi..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <label
                htmlFor="dmg-drive-link"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Link Foto / Video Kerusakan (Google Drive — Opsional)
              </label>
              <input
                id="dmg-drive-link"
                type="url"
                value={drivePhotoLink}
                onChange={(e) => setDrivePhotoLink(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Upload Foto Langsung (Kompresi Otomatis &amp; Simpan ke Firestore)
              </span>
              {!fallbackPhotoBase64 ? (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-[#E0F2FE] hover:border-[#BAE6FD] hover:text-[#0F172A] transition-colors">
                  <Upload className="h-4 w-4" />
                  <span>
                    {photoProcessing ? 'Mengompresi...' : 'Pilih Foto dari Perangkat'}
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFallbackUpload}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <img
                    src={fallbackPhotoBase64}
                    alt="Foto kerusakan"
                    className="h-16 w-20 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800">
                      Foto terkompresi siap dikirim (~{approxKb} KB)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Foto akan tampil di pratinjau Admin Dashboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setFallbackPhotoBase64('');
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Hapus foto"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={photoProcessing || submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>
                {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan Kerusakan'}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Public Status Tracker */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-[#0F172A]">
            Pantauan Status Laporan Kerusakan
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['Semua', 'Menunggu', 'Sedang Diperbaiki', 'Selesai'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari lokasi atau uraian..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Pelapor</th>
                <th className="py-3 px-4">Lokasi</th>
                <th className="py-3 px-4">Uraian Kerusakan</th>
                <th className="py-3 px-4">Bukti Foto</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada laporan kerusakan yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredReports.map((r) => {
                  const safeDrive = sanitizeExternalUrl(r.drivePhotoLink);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(r.reportDate)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {r.reporterName}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A]">
                        {r.location}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 max-w-md">
                        <p>{r.description}</p>
                        {r.adminNotes && (
                          <p className="mt-1 text-xs text-slate-500">
                            Catatan Admin: {r.adminNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {safeDrive && (
                            <a
                              href={safeDrive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] whitespace-nowrap"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Drive</span>
                            </a>
                          )}
                          {r.fallbackPhotoUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhotoModal({
                                  open: true,
                                  url: r.fallbackPhotoUrl!,
                                  title: `Foto Kerusakan — ${r.location}`,
                                })
                              }
                              className="inline-flex items-center rounded-md border border-slate-200 p-0.5 hover:border-[#1E3A8A] transition-colors"
                              title="Klik untuk memperbesar foto"
                            >
                              <img
                                src={r.fallbackPhotoUrl}
                                alt={`Kerusakan ${r.location}`}
                                className="h-8 w-10 rounded object-cover"
                              />
                            </button>
                          )}
                          {!safeDrive && !r.fallbackPhotoUrl && (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PhotoModal
        open={photoModal.open}
        imageUrl={photoModal.url}
        title={photoModal.title}
        onClose={() => setPhotoModal({ open: false, url: null, title: '' })}
      />
    </div>
  );
}
