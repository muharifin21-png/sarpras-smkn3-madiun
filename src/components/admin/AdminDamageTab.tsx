import { useMemo, useState } from 'react';
import {
  Search,
  ExternalLink,
  Trash2,
  MessageSquarePlus,
} from 'lucide-react';
import type { DamageReport, DamageStatus, SarprasDatabase } from '../../types/sarpras';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID, sanitizeExternalUrl } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExportButtons } from '../ui/ExportButtons';
import { PhotoModal } from '../ui/PhotoModal';
import { StatusBadge } from '../ui/StatusBadge';

interface AdminDamageTabProps {
  db: SarprasDatabase;
  onUpdateReport: (
    reportId: string,
    patch: { status?: DamageStatus; adminNotes?: string }
  ) => void;
  onDeleteReport: (reportId: string) => void;
}

export function AdminDamageTab({
  db,
  onUpdateReport,
  onDeleteReport,
}: AdminDamageTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | DamageStatus>('Semua');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [photoModal, setPhotoModal] = useState<{
    open: boolean;
    url: string | null;
    title: string;
  }>({ open: false, url: null, title: '' });

  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    report: DamageReport | null;
  }>({ open: false, report: null });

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

  function handleExportExcel() {
    const headers = [
      'Tanggal Lapor',
      'Pelapor',
      'Lokasi',
      'Uraian Kerusakan',
      'Link Foto Drive',
      'Status',
      'Catatan Admin',
    ];
    const rows = filteredReports.map((r) => [
      formatDateID(r.reportDate),
      r.reporterName,
      r.location,
      r.description,
      r.drivePhotoLink || '—',
      r.status,
      r.adminNotes || '—',
    ]);
    exportToExcel(
      'Laporan_Kerusakan_SMKN3_Madiun',
      'Laporan Kerusakan',
      headers,
      rows
    );
  }

  function handleExportPDF() {
    const headers = [
      'Tgl Lapor',
      'Pelapor',
      'Lokasi',
      'Uraian Kerusakan',
      'Status',
      'Catatan',
    ];
    const rows = filteredReports.map((r) => [
      formatDateID(r.reportDate),
      r.reporterName,
      r.location,
      r.description,
      r.status,
      r.adminNotes || '—',
    ]);
    exportToPDF(
      'Laporan_Kerusakan_SMKN3_Madiun',
      'Laporan Kerusakan Sarana & Prasarana',
      'SMKN 3 Madiun',
      headers,
      rows
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Kelola Laporan Kerusakan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Periksa dokumentasi foto kerusakan di Google Drive dan perbarui status
            penanganan teknisi sekolah.
          </p>
        </div>

        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={handleExportPDF}
          disabled={filteredReports.length === 0}
        />
      </div>

      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {(['Semua', 'Menunggu', 'Sedang Diperbaiki', 'Selesai'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari lokasi, pelapor, uraian..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Tgl Lapor</th>
                <th className="py-3 px-4">Pelapor &amp; Lokasi</th>
                <th className="py-3 px-4">Uraian Kerusakan</th>
                <th className="py-3 px-4">Foto Bukti</th>
                <th className="py-3 px-4">Catatan Perbaikan</th>
                <th className="py-3 px-4">Status &amp; Kontrol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada laporan kerusakan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => {
                  const safeDrive = sanitizeExternalUrl(report.drivePhotoLink);
                  const noteVal =
                    noteDrafts[report.id] !== undefined
                      ? noteDrafts[report.id]
                      : report.adminNotes || '';
                  return (
                    <tr key={report.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(report.reportDate)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F172A]">
                          {report.location}
                        </div>
                        <div className="text-xs text-slate-600">
                          Pelapor: {report.reporterName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 max-w-xs">
                        {report.description}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {safeDrive && (
                            <a
                              href={safeDrive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] whitespace-nowrap"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Buka Drive</span>
                            </a>
                          )}
                          {report.fallbackPhotoUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhotoModal({
                                  open: true,
                                  url: report.fallbackPhotoUrl!,
                                  title: `Kerusakan — ${report.location}`,
                                })
                              }
                              className="inline-flex items-center rounded-lg border border-slate-200 p-1 hover:border-[#1E3A8A] transition-colors"
                              title="Klik untuk memperbesar foto"
                            >
                              <img
                                src={report.fallbackPhotoUrl}
                                alt={`Kerusakan ${report.location}`}
                                className="h-9 w-12 rounded object-cover"
                              />
                            </button>
                          )}
                          {!safeDrive && !report.fallbackPhotoUrl && (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [report.id]: e.target.value,
                              }))
                            }
                            placeholder="Catatan teknisi..."
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateReport(report.id, {
                                adminNotes: noteVal.trim(),
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-[#E0F2FE] hover:text-[#0F172A]"
                            title="Simpan catatan"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={report.status} />
                          <select
                            value={report.status}
                            onChange={(e) =>
                              onUpdateReport(report.id, {
                                status: e.target.value as DamageStatus,
                              })
                            }
                            aria-label={`Ubah status laporan ${report.location}`}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:border-[#1E3A8A] focus:outline-none"
                          >
                            <option value="Menunggu">Menunggu</option>
                            <option value="Sedang Diperbaiki">Sedang Diperbaiki</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirm({ open: true, report })}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            aria-label="Hapus laporan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={deleteConfirm.open}
        title="Hapus Laporan Kerusakan?"
        message={
          deleteConfirm.report
            ? `Apakah Anda yakin ingin menghapus laporan kerusakan di "${deleteConfirm.report.location}"?`
            : ''
        }
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteConfirm.report) {
            onDeleteReport(deleteConfirm.report.id);
          }
          setDeleteConfirm({ open: false, report: null });
        }}
        onCancel={() => setDeleteConfirm({ open: false, report: null })}
      />

      <PhotoModal
        open={photoModal.open}
        imageUrl={photoModal.url}
        title={photoModal.title}
        onClose={() => setPhotoModal({ open: false, url: null, title: '' })}
      />
    </div>
  );
}
