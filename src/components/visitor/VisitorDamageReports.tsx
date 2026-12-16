import { useMemo, useState } from 'react';
import {
  Wrench,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Search,
  FolderUp,
  Loader2,
  Link2,
} from 'lucide-react';
import { SCHOOL_DRIVE_DAMAGE_FOLDER_URL } from '../../data/seedData';
import type { DamageStatus, SarprasDatabase } from '../../types/sarpras';
import {
  formatDateID,
  getTodayISO,
  sanitizeExternalUrl,
} from '../../utils/formatters';
import { useSessionDraft } from '../../hooks/useSessionDraft';
import { StatusBadge } from '../ui/StatusBadge';

interface VisitorDamageReportsProps {
  db: SarprasDatabase;
  onCreateReport: (input: {
    reportDate: string;
    reporterName: string;
    location: string;
    description: string;
    drivePhotoLink?: string;
  }) => Promise<void>;
}

export function VisitorDamageReports({
  db,
  onCreateReport,
}: VisitorDamageReportsProps) {
  const { draft, updateDraft, resetDraft } = useSessionDraft(
    'si_sarpras_draft_visitor_damage',
    {
      reportDate: getTodayISO(),
      reporterName: '',
      location: '',
      description: '',
      drivePhotoLink: '',
    }
  );
  const { reportDate, reporterName, location, description, drivePhotoLink } =
    draft;
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | DamageStatus>('Semua');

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!reporterName.trim() || !location.trim() || !description.trim()) {
      setFormError('Nama pelapor, lokasi kerusakan, dan uraian kerusakan wajib diisi.');
      return;
    }

    const rawLink = drivePhotoLink.trim();
    let cleanLink = '';
    if (rawLink) {
      const sanitized = sanitizeExternalUrl(rawLink);
      if (!sanitized) {
        setFormError(
          'Format Link Google Drive tidak valid. Gunakan link https://... atau kosongkan jika tidak melampirkan foto.'
        );
        return;
      }
      cleanLink = sanitized;
    }

    setSubmitting(true);
    try {
      await onCreateReport({
        reportDate,
        reporterName: reporterName.trim(),
        location: location.trim(),
        description: description.trim(),
        drivePhotoLink: cleanLink,
      });

      resetDraft({
        reportDate: getTodayISO(),
        reporterName: '',
        location: '',
        description: '',
        drivePhotoLink: '',
      });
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">
          Layanan Laporan Kerusakan Sarana Prasarana
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Laporkan kerusakan fasilitas kelas, bengkel, laboratorium, atau instalasi.
          Lampiran link foto Google Drive bersifat opsional jika ingin menyertakan
          dokumentasi.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-5">
          <div className="rounded-[20px] bg-[#DBEAFE]/55 p-5 sm:p-6 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white shrink-0">
                <FolderUp className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Panduan Upload Foto Google Drive
                </h3>
                <p className="text-xs text-slate-600">
                  Opsional — jika ingin melampirkan foto dokumentasi
                </p>
              </div>
            </div>

            <ol className="mt-4 space-y-2.5 text-xs sm:text-sm text-slate-700 list-decimal pl-5 leading-relaxed">
              <li>
                Klik tombol{' '}
                <strong>Buka Folder Google Drive &amp; Upload Foto</strong>{' '}
                di bawah ini jika ingin mengunggah foto/video kerusakan ke arsip resmi SMKN 3 Madiun.
              </li>
              <li>
                Unggah foto atau video kerusakan yang jelas (beri nama file sesuai
                lokasi, misal: <em>Kran_LabKimia.jpg</em>).
              </li>
              <li>
                Klik kanan / titik tiga pada file &rarr;{' '}
                <strong>Bagikan / Salin Link</strong>, lalu tempelkan link tersebut pada
                kolom opsional di formulir sebelah kanan.
              </li>
            </ol>

            <a
              href={SCHOOL_DRIVE_DAMAGE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>Buka Folder Google Drive (Opsional)</span>
            </a>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Formulir Laporan Kerusakan
              </h3>
              <p className="text-xs text-slate-500">
                Lengkapi detail lokasi dan uraian kerusakan (link foto Drive opsional)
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
                  onChange={(e) => updateDraft({ reportDate: e.target.value })}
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
                  onChange={(e) => updateDraft({ reporterName: e.target.value })}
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
                onChange={(e) => updateDraft({ location: e.target.value })}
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
                onChange={(e) => updateDraft({ description: e.target.value })}
                placeholder="Jelaskan bagian yang rusak, gejala kerusakan, atau tingkat urgensi..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <label
                htmlFor="dmg-drive-link"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Link Foto Kerusakan Google Drive{' '}
                <span className="font-normal text-slate-500">(Opsional)</span>
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="dmg-drive-link"
                  type="url"
                  value={drivePhotoLink}
                  onChange={(e) => {
                    updateDraft({ drivePhotoLink: e.target.value });
                    if (formError) setFormError('');
                  }}
                  placeholder="https://drive.google.com/file/d/... (boleh dikosongkan)"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Kolom ini bersifat opsional. Laporan tetap dapat dikirim meskipun
                dikosongkan.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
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
          <h3 className="text-base font-bold text-[#0F172A]">
            Pantauan Status Laporan Kerusakan
          </h3>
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
                <th className="py-3 px-4">Foto Kerusakan</th>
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
                        {safeDrive ? (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] whitespace-nowrap transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Lihat Foto</span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">Tidak ada foto</span>
                        )}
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
    </div>
  );
}
