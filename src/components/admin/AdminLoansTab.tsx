import { useMemo, useState } from 'react';
import {
  Search,
  MessageCircle,
  CheckCircle2,
  Trash2,
  Plus,
  Pencil,
  X,
  ExternalLink,
} from 'lucide-react';
import type { LoanRecord, SarprasAsset, SarprasDatabase } from '../../types/sarpras';
import type { ParsedExcelStockRow } from '../../utils/excelImportExport';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import {
  buildWhatsAppUrl,
  formatDateID,
  getTodayISO,
  sanitizeExternalUrl,
} from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExcelTemplateControls } from '../ui/ExcelTemplateControls';
import { ExportButtons } from '../ui/ExportButtons';
import { SearchableSelect, type SearchableSelectOption } from '../ui/SearchableSelect';
import { LowStockBadge, StatusBadge } from '../ui/StatusBadge';

const LOAN_STATUS_FILTER_OPTIONS: SearchableSelectOption[] = [
  { value: 'Semua', label: 'Semua Status Peminjaman' },
  { value: 'Proses Peminjaman', label: 'Proses Peminjaman' },
  { value: 'Sudah Kembali', label: 'Sudah Kembali' },
];

const ASSET_CONDITION_OPTIONS: SearchableSelectOption[] = [
  { value: 'Baik', label: 'Baik' },
  { value: 'Perlu Perawatan', label: 'Perlu Perawatan' },
];

interface AdminLoansTabProps {
  db: SarprasDatabase;
  onReleaseLoan: (loanId: string, returnDate: string) => void;
  onDeleteLoan: (loanId: string) => void;
  onAddAsset: (input: {
    code: string;
    name: string;
    totalStock: number;
    condition: 'Baik' | 'Perlu Perawatan';
    location: string;
  }) => void;
  onUpdateAsset: (
    assetId: string,
    patch: Partial<
      Pick<
        SarprasAsset,
        'code' | 'name' | 'condition' | 'totalStock' | 'availableStock' | 'location'
      >
    >
  ) => void;
  onDeleteAsset: (assetId: string) => void;
  onBulkImportAssets: (rows: ParsedExcelStockRow[]) => Promise<void>;
  onParseError: (message: string) => void;
}

export function AdminLoansTab({
  db,
  onReleaseLoan,
  onDeleteLoan,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onBulkImportAssets,
  onParseError,
}: AdminLoansTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'loans' | 'assets'>('loans');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Proses Peminjaman' | 'Sudah Kembali'
  >('Semua');

  // Return date map per loan row
  const [returnDates, setReturnDates] = useState<Record<string, string>>({});

  // Confirm release / delete
  const [releaseModal, setReleaseModal] = useState<{
    open: boolean;
    loan: LoanRecord | null;
    returnDate: string;
  }>({ open: false, loan: null, returnDate: getTodayISO() });

  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    type: 'loan' | 'asset';
    id: string;
    label: string;
  }>({ open: false, type: 'loan', id: '', label: '' });

  // Asset Add/Edit modals
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [assetCode, setAssetCode] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetStock, setAssetStock] = useState('5');
  const [assetCondition, setAssetCondition] = useState<'Baik' | 'Perlu Perawatan'>(
    'Baik'
  );
  const [assetLocation, setAssetLocation] = useState('Ruang Sarpras Utama');

  const [editingAsset, setEditingAsset] = useState<SarprasAsset | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editTotal, setEditTotal] = useState('0');
  const [editAvail, setEditAvail] = useState('0');
  const [editCond, setEditCond] = useState<'Baik' | 'Perlu Perawatan'>('Baik');
  const [editLoc, setEditLoc] = useState('');

  const assetStockMap = useMemo(() => {
    const map = new Map<string, SarprasAsset>();
    for (const a of db.sarprasAssets) {
      map.set(a.id, a);
    }
    return map;
  }, [db.sarprasAssets]);

  const filteredLoans = useMemo(() => {
    return db.loanRecords.filter((loan) => {
      if (statusFilter !== 'Semua' && loan.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          loan.borrowerName.toLowerCase().includes(q) ||
          loan.unitClass.toLowerCase().includes(q) ||
          loan.assetName.toLowerCase().includes(q) ||
          loan.phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.loanRecords, statusFilter, searchQuery]);

  const filteredAssets = useMemo(() => {
    if (!searchQuery.trim()) return db.sarprasAssets;
    const q = searchQuery.toLowerCase();
    return db.sarprasAssets.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }, [db.sarprasAssets, searchQuery]);

  function handleExportLoansExcel() {
    const headers = [
      'Tanggal Pinjam',
      'Nama Peminjam',
      'Unit / Kelas',
      'No HP',
      'Barang',
      'Jumlah',
      'Link Foto Bukti',
      'Status',
      'Tanggal Kembali',
    ];
    const rows = filteredLoans.map((l) => [
      formatDateID(l.loanDate),
      l.borrowerName,
      l.unitClass,
      l.phone,
      l.assetName,
      l.quantity,
      l.proofPhotoUrl || '—',
      l.status,
      formatDateID(l.returnDate),
    ]);
    exportToExcel(
      'Laporan_Peminjaman_Sarpras_SMKN3_Madiun',
      'Peminjaman Sarpras',
      headers,
      rows
    );
  }

  function handleExportLoansPDF() {
    const headers = [
      'Tgl Pinjam',
      'Peminjam',
      'Unit/Kelas',
      'No HP',
      'Barang',
      'Jml',
      'Status',
      'Tgl Kembali',
    ];
    const rows = filteredLoans.map((l) => [
      formatDateID(l.loanDate),
      l.borrowerName,
      l.unitClass,
      l.phone,
      l.assetName,
      l.quantity,
      l.status,
      formatDateID(l.returnDate),
    ]);
    exportToPDF(
      'Laporan_Peminjaman_Sarpras_SMKN3_Madiun',
      'Laporan Peminjaman Sarana & Prasarana',
      'SMKN 3 Madiun',
      headers,
      rows
    );
  }

  function handleExportAssetsExcel() {
    const headers = [
      'Kode',
      'Nama Barang',
      'Kondisi',
      'Lokasi',
      'Total Stok',
      'Sisa Stok',
    ];
    const rows = filteredAssets.map((a) => [
      a.code,
      a.name,
      a.condition,
      a.location,
      a.totalStock,
      a.availableStock,
    ]);
    exportToExcel('Master_Aset_Sarpras_SMKN3_Madiun', 'Aset Sarpras', headers, rows);
  }

  function handleExportAssetsPDF() {
    const headers = ['Kode', 'Nama Barang', 'Kondisi', 'Lokasi', 'Total', 'Tersedia'];
    const rows = filteredAssets.map((a) => [
      a.code,
      a.name,
      a.condition,
      a.location,
      a.totalStock,
      a.availableStock,
    ]);
    exportToPDF(
      'Master_Aset_Sarpras_SMKN3_Madiun',
      'Daftar Master Aset Peminjaman Sarpras',
      'SMKN 3 Madiun',
      headers,
      rows
    );
  }

  function handleAddAssetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assetName.trim()) return;
    onAddAsset({
      code: assetCode.trim(),
      name: assetName.trim(),
      totalStock: Math.max(0, Number(assetStock) || 0),
      condition: assetCondition,
      location: assetLocation.trim() || 'Ruang Sarpras Utama',
    });
    setAssetCode('');
    setAssetName('');
    setAssetStock('5');
    setShowAddAsset(false);
  }

  function openEditAsset(asset: SarprasAsset) {
    setEditingAsset(asset);
    setEditCode(asset.code);
    setEditName(asset.name);
    setEditTotal(String(asset.totalStock));
    setEditAvail(String(asset.availableStock));
    setEditCond(asset.condition);
    setEditLoc(asset.location);
  }

  function handleEditAssetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAsset || !editName.trim()) return;
    onUpdateAsset(editingAsset.id, {
      code: editCode.trim(),
      name: editName.trim(),
      totalStock: Math.max(0, Number(editTotal) || 0),
      availableStock: Math.max(0, Number(editAvail) || 0),
      condition: editCond,
      location: editLoc.trim(),
    });
    setEditingAsset(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              Kelola Peminjaman &amp; Aset Sarpras
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Periksa link bukti Google Drive peminjam, konfirmasi pengembalian barang
              (Release), atau kelola master aset peminjaman.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('loans')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'loans'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 hover:bg-[#E0F2FE]'
                }`}
              >
                Monitoring Peminjaman
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('assets')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'assets'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 hover:bg-[#E0F2FE]'
                }`}
              >
                Master Aset Sarpras
              </button>
            </div>

            {activeSubTab === 'assets' && (
              <button
                type="button"
                onClick={() => setShowAddAsset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Aset</span>
              </button>
            )}

            <ExportButtons
              onExportExcel={
                activeSubTab === 'loans'
                  ? handleExportLoansExcel
                  : handleExportAssetsExcel
              }
              onExportPDF={
                activeSubTab === 'loans' ? handleExportLoansPDF : handleExportAssetsPDF
              }
            />
          </div>
        </div>

        {/* Template & Import Excel Bar on Master Aset Sarpras */}
        {activeSubTab === 'assets' && (
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Tambah atau perbarui master barang peminjaman sarpras sekaligus melalui
              template Excel (.xlsx).
            </p>
            <ExcelTemplateControls
              target="sarpras_asset"
              label="Master Barang Peminjaman Sarpras"
              onImportRows={onBulkImportAssets}
              onParseError={onParseError}
            />
          </div>
        )}
      </div>

      {/* Subtab 1: Loans Monitoring */}
      {activeSubTab === 'loans' ? (
        <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="w-full md:w-60">
              <SearchableSelect
                compact
                value={statusFilter}
                onChange={(val) =>
                  setStatusFilter(
                    val as 'Semua' | 'Proses Peminjaman' | 'Sudah Kembali'
                  )
                }
                options={LOAN_STATUS_FILTER_OPTIONS}
                ariaLabel="Filter status peminjaman"
                searchPlaceholder="Cari status peminjaman..."
              />
            </div>

            <div className="relative w-full md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari peminjam, unit, barang..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Peminjam &amp; Unit</th>
                  <th className="py-3 px-4">No HP / WA</th>
                  <th className="py-3 px-4">Barang &amp; Jumlah</th>
                  <th className="py-3 px-4">Tgl Pinjam</th>
                  <th className="py-3 px-4">Foto Bukti</th>
                  <th className="py-3 px-4 text-right">Sisa Stok</th>
                  <th className="py-3 px-4">Tgl Kembali</th>
                  <th className="py-3 px-4">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLoans.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Tidak ada data peminjaman yang sesuai.
                    </td>
                  </tr>
                ) : (
                  filteredLoans.map((loan) => {
                    const asset = assetStockMap.get(loan.assetId);
                    const avail = asset ? asset.availableStock : 0;
                    const chosenReturnDate = returnDates[loan.id] || getTodayISO();
                    const safeDrive = sanitizeExternalUrl(loan.proofPhotoUrl);
                    const waHref = buildWhatsAppUrl(
                      loan.phone,
                      `Halo ${loan.borrowerName} (${loan.unitClass}), konfirmasi peminjaman Sarpras SMKN 3 Madiun: ${loan.assetName} (${loan.quantity} unit).`
                    );

                    return (
                      <tr key={loan.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {loan.borrowerName}
                          </div>
                          <div className="text-xs text-slate-500">{loan.unitClass}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-xs font-mono text-slate-700">
                            {loan.phone}
                          </div>
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>Chat WA</span>
                          </a>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {loan.assetName}
                          </div>
                          <div className="text-xs font-mono text-[#0F172A]">
                            Pinjam: {loan.quantity} Unit
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatDateID(loan.loanDate)}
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
                        <td className="py-3 px-4 text-right">
                          <LowStockBadge stock={avail} unit="Unit" />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {loan.status === 'Proses Peminjaman' ? (
                            <input
                              type="date"
                              value={chosenReturnDate}
                              onChange={(e) =>
                                setReturnDates((prev) => ({
                                  ...prev,
                                  [loan.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                              aria-label={`Tanggal pengembalian untuk ${loan.borrowerName}`}
                            />
                          ) : (
                            <span className="text-xs font-mono tabular-nums text-slate-700">
                              {formatDateID(loan.returnDate)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={loan.status} />
                            {loan.status === 'Proses Peminjaman' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReleaseModal({
                                    open: true,
                                    loan,
                                    returnDate: chosenReturnDate,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Release / Sudah Kembali</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  open: true,
                                  type: 'loan',
                                  id: loan.id,
                                  label: `peminjaman ${loan.assetName} oleh ${loan.borrowerName}`,
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                              aria-label="Hapus peminjaman"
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
      ) : (
        /* Subtab 2: Master Assets */
        <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-bold text-[#0F172A]">
              Master Data Barang Peminjaman Sarpras
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari aset sarpras..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Nama Barang Sarpras</th>
                  <th className="py-3 px-4">Kondisi</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-right">Total Stok</th>
                  <th className="py-3 px-4 text-right">Sisa Tersedia</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {asset.code}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{asset.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{asset.condition}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{asset.location}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {asset.totalStock} Unit
                    </td>
                    <td className="py-3 px-4 text-right">
                      <LowStockBadge stock={asset.availableStock} unit="Unit" />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditAsset(asset)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-[#E0F2FE] hover:text-[#0F172A]"
                          aria-label={`Edit ${asset.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              open: true,
                              type: 'asset',
                              id: asset.id,
                              label: asset.name,
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Hapus ${asset.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Asset Modal */}
      {showAddAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Tambah Aset Sarpras Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddAsset(false)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddAssetSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Aset
                  </label>
                  <input
                    type="text"
                    value={assetCode}
                    onChange={(e) => setAssetCode(e.target.value)}
                    placeholder="SPR-007"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Stok
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={assetStock}
                    onChange={(e) => setAssetStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang Sarpras
                </label>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="Contoh: Tangga Lipat Aluminium 3m"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kondisi
                  </label>
                  <SearchableSelect
                    value={assetCondition}
                    onChange={(val) =>
                      setAssetCondition(val as 'Baik' | 'Perlu Perawatan')
                    }
                    options={ASSET_CONDITION_OPTIONS}
                    ariaLabel="Kondisi aset baru"
                    searchPlaceholder="Cari kondisi..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    required
                    value={assetLocation}
                    onChange={(e) => setAssetLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAsset(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Simpan Aset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Asset Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Edit Aset Sarpras</h3>
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditAssetSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode Aset
                </label>
                <input
                  type="text"
                  required
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang Sarpras
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Stok
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editTotal}
                    onChange={(e) => setEditTotal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sisa Tersedia
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editAvail}
                    onChange={(e) => setEditAvail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kondisi
                  </label>
                  <SearchableSelect
                    value={editCond}
                    onChange={(val) =>
                      setEditCond(val as 'Baik' | 'Perlu Perawatan')
                    }
                    options={ASSET_CONDITION_OPTIONS}
                    ariaLabel="Edit kondisi aset"
                    searchPlaceholder="Cari kondisi..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    required
                    value={editLoc}
                    onChange={(e) => setEditLoc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAsset(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Release Loan */}
      <ConfirmModal
        open={releaseModal.open}
        title="Konfirmasi Pengembalian (Release)"
        message={
          releaseModal.loan
            ? `Konfirmasi bahwa ${releaseModal.loan.borrowerName} telah mengembalikan ${releaseModal.loan.quantity} unit ${releaseModal.loan.assetName} pada tanggal ${formatDateID(releaseModal.returnDate)}? Stok barang akan otomatis bertambah kembali.`
            : ''
        }
        confirmLabel="Ya, Release / Sudah Kembali"
        variant="release"
        onConfirm={() => {
          if (releaseModal.loan) {
            onReleaseLoan(releaseModal.loan.id, releaseModal.returnDate);
          }
          setReleaseModal({ open: false, loan: null, returnDate: getTodayISO() });
        }}
        onCancel={() =>
          setReleaseModal({ open: false, loan: null, returnDate: getTodayISO() })
        }
      />

      {/* Confirm Delete */}
      <ConfirmModal
        open={deleteConfirm.open}
        title="Konfirmasi Hapus Data"
        message={`Apakah Anda yakin ingin menghapus "${deleteConfirm.label}"?`}
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteConfirm.type === 'loan') {
            onDeleteLoan(deleteConfirm.id);
          } else {
            onDeleteAsset(deleteConfirm.id);
          }
          setDeleteConfirm({ open: false, type: 'loan', id: '', label: '' });
        }}
        onCancel={() =>
          setDeleteConfirm({ open: false, type: 'loan', id: '', label: '' })
        }
      />
    </div>
  );
}
