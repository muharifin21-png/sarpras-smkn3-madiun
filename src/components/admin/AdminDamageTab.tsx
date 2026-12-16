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
import { SearchableSelect, type SearchableSelectOption } from '../ui/SearchableSelect';
import { StatusBadge } from '../ui/StatusBadge';

const DAMAGE_STATUS_FILTER_OPTIONS: SearchableSelectOption[] = [
  { value: 'Semua', label: 'Semua Status' },
  { value: 'Menunggu', label: 'Menunggu' },
  { value: 'Sedang Diperbaiki', label: 'Sedang Diperbaiki' },
  { value: 'Selesai', label: 'Selesai' },
];

const DAMAGE_STATUS_OPTIONS: SearchableSelectOption[] = [
  { value: 'Menunggu', label: 'Menunggu', badgeTone: 'warning' },
  { value: 'Sedang Diperbaiki', label: 'Sedang Diperbaiki', badgeTone: 'neutral' },
  { value: 'Selesai', label: 'Selesai', badgeTone: 'success' },
];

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
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Kelola Laporan Kerusakan
          </h2>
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
          <div className="w-full md:w-56">
            <SearchableSelect
              compact
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'Semua' | DamageStatus)}
              options={DAMAGE_STATUS_FILTER_OPTIONS}
              ariaLabel="Filter status laporan kerusakan"
              searchPlaceholder="Cari status laporan..."
            />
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
                <th className="py-3 px-4">Foto Kerusakan</th>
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
                        {safeDrive ? (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] whitespace-nowrap transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Lihat Foto</span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">Tidak ada foto</span>
                        )}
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
                          <div className="w-40">
                            <SearchableSelect
                              compact
                              value={report.status}
                              onChange={(val) =>
                                onUpdateReport(report.id, {
                                  status: val as DamageStatus,
                                })
                              }
                              options={DAMAGE_STATUS_OPTIONS}
                              ariaLabel={`Ubah status laporan ${report.location}`}
                              searchPlaceholder="Pilih status..."
                            />
                          </div>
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
    </div>
  );
}
