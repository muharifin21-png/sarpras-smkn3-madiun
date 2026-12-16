import { useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  Pencil,
  X,
  ClipboardList,
  CheckCircle2,
} from 'lucide-react';
import type {
  ItemRequest,
  RequestItemType,
  SarprasDatabase,
} from '../../types/sarpras';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExportButtons } from '../ui/ExportButtons';
import { StatusBadge } from '../ui/StatusBadge';

interface AdminRequestsTabProps {
  db: SarprasDatabase;
  onUpdateRequest: (
    requestId: string,
    patch: Partial<
      Pick<
        ItemRequest,
        | 'itemName'
        | 'itemType'
        | 'quantity'
        | 'unit'
        | 'purpose'
        | 'unitClass'
        | 'status'
      >
    >
  ) => Promise<void>;
  onDeleteRequest: (requestId: string) => Promise<void>;
}

const ITEM_TYPES: RequestItemType[] = [
  'Listrik',
  'Air',
  'Bahan Kimia',
  'Bahan Non-Kimia',
];

export function AdminRequestsTab({
  db,
  onUpdateRequest,
  onDeleteRequest,
}: AdminRequestsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'Semua' | RequestItemType>(
    'Semua'
  );

  // Delete confirm
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    id: string;
    label: string;
  }>({ open: false, id: '', label: '' });

  // Edit Request Modal
  const [editingReq, setEditingReq] = useState<ItemRequest | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemType, setEditItemType] = useState<RequestItemType>('Listrik');
  const [editQty, setEditQty] = useState('1');
  const [editUnit, setEditUnit] = useState('Pcs');
  const [editPurpose, setEditPurpose] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const filteredRequests = useMemo(() => {
    return db.itemRequests.filter((req) => {
      if (typeFilter !== 'Semua' && req.itemType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          req.itemName.toLowerCase().includes(q) ||
          req.requesterName.toLowerCase().includes(q) ||
          req.unitClass.toLowerCase().includes(q) ||
          req.purpose.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.itemRequests, typeFilter, searchQuery]);

  function openEditReq(req: ItemRequest) {
    setEditingReq(req);
    setEditItemName(req.itemName);
    setEditItemType(req.itemType);
    setEditQty(String(req.quantity));
    setEditUnit(req.unit);
    setEditPurpose(req.purpose);
  }

  async function handleEditReqSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReq || !editItemName.trim()) return;
    setSavingEdit(true);
    try {
      await onUpdateRequest(editingReq.id, {
        itemName: editItemName.trim(),
        itemType: editItemType,
        quantity: Math.max(1, Number(editQty) || 1),
        unit: editUnit.trim() || 'Pcs',
        purpose: editPurpose.trim(),
      });
      setEditingReq(null);
    } finally {
      setSavingEdit(false);
    }
  }

  function handleExportExcel() {
    const headers = [
      'Tanggal Permintaan',
      'Nama Pemohon',
      'Unit / Kelas',
      'Kategori Barang',
      'Nama Barang',
      'Jumlah',
      'Satuan',
      'Peruntukan',
      'Status',
    ];
    const rows = filteredRequests.map((r) => [
      formatDateID(r.requestDate),
      r.requesterName,
      r.unitClass,
      r.itemType,
      r.itemName,
      r.quantity,
      r.unit,
      r.purpose,
      'Berhasil',
    ]);
    exportToExcel(
      'Permintaan_Barang_SMKN3_Madiun',
      'Permintaan Barang',
      headers,
      rows
    );
  }

  function handleExportPDF() {
    const headers = [
      'Tgl',
      'Pemohon',
      'Unit',
      'Kategori',
      'Nama Barang',
      'Jml',
      'Peruntukan',
      'Status',
    ];
    const rows = filteredRequests.map((r) => [
      formatDateID(r.requestDate),
      r.requesterName,
      r.unitClass,
      r.itemType,
      r.itemName,
      `${r.quantity} ${r.unit}`,
      r.purpose,
      'Berhasil',
    ]);
    exportToPDF(
      'Permintaan_Barang_SMKN3_Madiun',
      'Laporan Monitoring Permintaan Barang',
      'SMKN 3 Madiun',
      headers,
      rows
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Card */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Monitoring Permintaan Barang
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh pengajuan permintaan barang pengunjung terhubung langsung ke
            Inventaris Admin (Listrik, Air, Bahan Kimia, Bahan Non-Kimia) dan
            otomatis memotong stok saat dikirim.
          </p>
        </div>

        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={handleExportPDF}
          disabled={filteredRequests.length === 0}
        />
      </div>

      {/* Info Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-white px-5 py-3.5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <span>
            Setiap permintaan pengunjung langsung berstatus{' '}
            <strong className="text-[#15803D]">Berhasil</strong>, mengurangi sisa
            stok inventaris, dan tercatat di riwayat pengambilan barang.
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DBEAFE] px-3 py-1 text-xs font-bold font-mono text-[#1D4ED8]">
          <ClipboardList className="h-3.5 w-3.5" />
          <span>{db.itemRequests.length} Permintaan Tercatat</span>
        </span>
      </div>

      {/* Main Table Card */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto">
              {(['Semua', ...ITEM_TYPES] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari barang, pemohon, peruntukan..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Pemohon &amp; Unit</th>
                <th className="py-3 px-4">Barang &amp; Kategori</th>
                <th className="py-3 px-4 text-right">Jumlah</th>
                <th className="py-3 px-4">Peruntukan</th>
                <th className="py-3 px-4">Status &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada data permintaan barang yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateID(req.requestDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {req.requesterName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {req.unitClass}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {req.itemName}
                      </div>
                      <div className="text-xs font-semibold text-[#0F172A]">
                        {req.itemType}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {req.quantity} {req.unit}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      {req.purpose}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status="Berhasil" />
                        <button
                          type="button"
                          onClick={() => openEditReq(req)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-[#E0F2FE] hover:text-[#0F172A]"
                          aria-label="Edit permintaan"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              open: true,
                              id: req.id,
                              label: `${req.itemName} oleh ${req.requesterName}`,
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Hapus permintaan"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Request Modal */}
      {editingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Edit Permintaan Barang</h3>
              <button
                type="button"
                onClick={() => setEditingReq(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditReqSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={editItemType}
                    onChange={(e) =>
                      setEditItemType(e.target.value as RequestItemType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editQty}
                    onChange={(e) => setEditQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Peruntukan
                </label>
                <textarea
                  rows={3}
                  required
                  value={editPurpose}
                  onChange={(e) => setEditPurpose(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingReq(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        open={deleteConfirm.open}
        title="Hapus Permintaan Barang?"
        message={`Apakah Anda yakin ingin menghapus "${deleteConfirm.label}"?`}
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          void onDeleteRequest(deleteConfirm.id);
          setDeleteConfirm({
            open: false,
            id: '',
            label: '',
          });
        }}
        onCancel={() =>
          setDeleteConfirm({
            open: false,
            id: '',
            label: '',
          })
        }
      />
    </div>
  );
}
