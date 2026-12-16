import { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  Trash2,
  Pencil,
  X,
  Plus,
  PackagePlus,
  Loader2,
  ClipboardList,
  Package,
} from 'lucide-react';
import type {
  ItemRequest,
  RequestItemType,
  RequestStatus,
  RequestStockItem,
  SarprasDatabase,
} from '../../types/sarpras';
import type { ParsedExcelStockRow } from '../../utils/excelImportExport';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID, getTodayISO } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExcelTemplateControls } from '../ui/ExcelTemplateControls';
import { ExportButtons } from '../ui/ExportButtons';
import { LowStockBadge, StatusBadge } from '../ui/StatusBadge';

interface AdminRequestsTabProps {
  db: SarprasDatabase;
  onReleaseRequest: (requestId: string) => Promise<void>;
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
  onAddRequestStock: (input: {
    name: string;
    itemType: RequestItemType;
    unit: string;
    initialStock: number;
    receivedDate: string;
    notes: string;
  }) => Promise<void>;
  onRestockRequestStock: (input: {
    stockId: string;
    quantity: number;
    receivedDate: string;
    notes?: string;
  }) => Promise<void>;
  onUpdateRequestStock: (
    stockId: string,
    patch: Partial<
      Pick<
        RequestStockItem,
        | 'name'
        | 'itemType'
        | 'unit'
        | 'totalReceived'
        | 'currentStock'
        | 'receivedDate'
        | 'notes'
      >
    >
  ) => Promise<void>;
  onDeleteRequestStock: (stockId: string) => Promise<void>;
  onBulkImportRequestStocks: (rows: ParsedExcelStockRow[]) => Promise<void>;
  onParseError: (message: string) => void;
}

const ITEM_TYPES: RequestItemType[] = [
  'Listrik',
  'Air',
  'Bahan Kimia',
  'Bahan Non-Kimia',
  'Sarpras Lainnya',
];

const UNITS = [
  'Pcs',
  'Unit',
  'Roll',
  'Meter',
  'Liter',
  'Kg',
  'Pack',
  'Botol',
  'Set',
  'Batang',
  'Tube',
];

export function AdminRequestsTab({
  db,
  onReleaseRequest,
  onUpdateRequest,
  onDeleteRequest,
  onAddRequestStock,
  onRestockRequestStock,
  onUpdateRequestStock,
  onDeleteRequestStock,
  onBulkImportRequestStocks,
  onParseError,
}: AdminRequestsTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'requests' | 'stocks'>(
    'requests'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | RequestStatus>(
    'Semua'
  );
  const [typeFilter, setTypeFilter] = useState<'Semua' | RequestItemType>(
    'Semua'
  );

  // Direct Release loading state per row
  const [releasingId, setReleasingId] = useState<string | null>(null);

  // Delete confirm (requests or stocks)
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    kind: 'request' | 'stock';
    id: string;
    label: string;
  }>({ open: false, kind: 'request', id: '', label: '' });

  // Edit Request Modal
  const [editingReq, setEditingReq] = useState<ItemRequest | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemType, setEditItemType] = useState<RequestItemType>('Listrik');
  const [editQty, setEditQty] = useState('1');
  const [editUnit, setEditUnit] = useState('Pcs');
  const [editPurpose, setEditPurpose] = useState('');

  // Master Stok Permintaan Barang — Add Modal
  const [showAddStock, setShowAddStock] = useState(false);
  const [newStockName, setNewStockName] = useState('');
  const [newStockType, setNewStockType] =
    useState<RequestItemType>('Sarpras Lainnya');
  const [newStockUnit, setNewStockUnit] = useState('Pcs');
  const [newStockQty, setNewStockQty] = useState('10');
  const [newStockDate, setNewStockDate] = useState(getTodayISO());
  const [newStockNotes, setNewStockNotes] = useState('');

  // Restock Modal
  const [restockTarget, setRestockTarget] = useState<RequestStockItem | null>(
    null
  );
  const [restockQty, setRestockQty] = useState('10');
  const [restockDate, setRestockDate] = useState(getTodayISO());
  const [restockNotes, setRestockNotes] = useState('');

  // Edit Stock Modal
  const [editingStock, setEditingStock] = useState<RequestStockItem | null>(
    null
  );
  const [editStockName, setEditStockName] = useState('');
  const [editStockType, setEditStockType] =
    useState<RequestItemType>('Sarpras Lainnya');
  const [editStockUnit, setEditStockUnit] = useState('Pcs');
  const [editStockCurrent, setEditStockCurrent] = useState('0');
  const [editStockTotal, setEditStockTotal] = useState('0');
  const [editStockDate, setEditStockDate] = useState(getTodayISO());
  const [editStockNotes, setEditStockNotes] = useState('');

  const pendingCount = useMemo(
    () => db.itemRequests.filter((r) => r.status === 'Proses').length,
    [db.itemRequests]
  );

  const filteredRequests = useMemo(() => {
    return db.itemRequests.filter((req) => {
      if (statusFilter !== 'Semua' && req.status !== statusFilter) return false;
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
  }, [db.itemRequests, statusFilter, typeFilter, searchQuery]);

  const filteredStocks = useMemo(() => {
    return db.requestStocks.filter((stock) => {
      if (typeFilter !== 'Semua' && stock.itemType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          stock.name.toLowerCase().includes(q) ||
          stock.itemType.toLowerCase().includes(q) ||
          stock.notes.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.requestStocks, typeFilter, searchQuery]);

  async function handleDirectRelease(req: ItemRequest) {
    setReleasingId(req.id);
    try {
      await onReleaseRequest(req.id);
    } finally {
      setReleasingId(null);
    }
  }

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
    await onUpdateRequest(editingReq.id, {
      itemName: editItemName.trim(),
      itemType: editItemType,
      quantity: Math.max(1, Number(editQty) || 1),
      unit: editUnit.trim() || 'Pcs',
      purpose: editPurpose.trim(),
    });
    setEditingReq(null);
  }

  async function handleAddStockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newStockName.trim()) return;
    await onAddRequestStock({
      name: newStockName.trim(),
      itemType: newStockType,
      unit: newStockUnit.trim() || 'Pcs',
      initialStock: Math.max(0, Number(newStockQty) || 0),
      receivedDate: newStockDate || getTodayISO(),
      notes: newStockNotes.trim(),
    });
    setNewStockName('');
    setNewStockQty('10');
    setNewStockNotes('');
    setShowAddStock(false);
  }

  async function handleRestockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Math.max(1, Number(restockQty) || 0);
    await onRestockRequestStock({
      stockId: restockTarget.id,
      quantity: qty,
      receivedDate: restockDate || getTodayISO(),
      notes: restockNotes.trim() || undefined,
    });
    setRestockTarget(null);
    setRestockQty('10');
    setRestockNotes('');
  }

  function openEditStock(stock: RequestStockItem) {
    setEditingStock(stock);
    setEditStockName(stock.name);
    setEditStockType(stock.itemType);
    setEditStockUnit(stock.unit);
    setEditStockCurrent(String(stock.currentStock));
    setEditStockTotal(String(stock.totalReceived));
    setEditStockDate(stock.receivedDate || getTodayISO());
    setEditStockNotes(stock.notes || '');
  }

  async function handleEditStockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStock || !editStockName.trim()) return;
    await onUpdateRequestStock(editingStock.id, {
      name: editStockName.trim(),
      itemType: editStockType,
      unit: editStockUnit.trim() || 'Pcs',
      currentStock: Math.max(0, Number(editStockCurrent) || 0),
      totalReceived: Math.max(0, Number(editStockTotal) || 0),
      receivedDate: editStockDate || getTodayISO(),
      notes: editStockNotes.trim(),
    });
    setEditingStock(null);
  }

  function handleExportExcel() {
    if (activeSubTab === 'stocks') {
      const headers = [
        'Nama Barang',
        'Jenis Barang',
        'Satuan',
        'Tanggal Masuk',
        'Jumlah Stok Masuk',
        'Sisa Stok',
        'Keterangan',
      ];
      const rows = filteredStocks.map((s) => [
        s.name,
        s.itemType,
        s.unit,
        formatDateID(s.receivedDate),
        s.totalReceived,
        s.currentStock,
        s.notes,
      ]);
      exportToExcel(
        'Master_Stok_Permintaan_Barang_SMKN3_Madiun',
        'Master Stok Permintaan',
        headers,
        rows
      );
      return;
    }

    const headers = [
      'Tanggal Permintaan',
      'Nama Pemohon',
      'Unit / Kelas',
      'Jenis Barang',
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
      r.status,
    ]);
    exportToExcel(
      'Permintaan_Barang_SMKN3_Madiun',
      'Permintaan Barang',
      headers,
      rows
    );
  }

  function handleExportPDF() {
    if (activeSubTab === 'stocks') {
      const headers = [
        'Nama Barang',
        'Jenis',
        'Tgl Masuk',
        'Total Masuk',
        'Sisa Stok',
        'Keterangan',
      ];
      const rows = filteredStocks.map((s) => [
        s.name,
        s.itemType,
        formatDateID(s.receivedDate),
        `${s.totalReceived} ${s.unit}`,
        `${s.currentStock} ${s.unit}`,
        s.notes || '-',
      ]);
      exportToPDF(
        'Master_Stok_Permintaan_Barang_SMKN3_Madiun',
        'Master Stok Permintaan Barang',
        'SMKN 3 Madiun',
        headers,
        rows
      );
      return;
    }

    const headers = [
      'Tgl',
      'Pemohon',
      'Unit',
      'Jenis',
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
      r.status,
    ]);
    exportToPDF(
      'Permintaan_Barang_SMKN3_Madiun',
      'Laporan Pengajuan Permintaan Barang',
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
            Kelola Permintaan Barang &amp; Master Stok
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola master stok barang permintaan (manual &amp; Excel) serta
            tinjau pengajuan dari pengunjung beserta peruntukannya.
          </p>
        </div>

        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={handleExportPDF}
          disabled={
            activeSubTab === 'requests'
              ? filteredRequests.length === 0
              : filteredStocks.length === 0
          }
        />
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-white p-1.5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)]">
          <button
            type="button"
            onClick={() => setActiveSubTab('requests')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeSubTab === 'requests'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Daftar Pengajuan Permintaan</span>
            {pendingCount > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono ${
                  activeSubTab === 'requests'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('stocks')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeSubTab === 'stocks'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Master Stok Permintaan Barang</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono ${
                activeSubTab === 'stocks'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {db.requestStocks.length}
            </span>
          </button>
        </div>

        {activeSubTab === 'stocks' && (
          <div className="flex flex-wrap items-center gap-2">
            <ExcelTemplateControls
              target="request_stock"
              label="Stok Permintaan Barang"
              onImportRows={onBulkImportRequestStocks}
              onParseError={onParseError}
            />
            <button
              type="button"
              onClick={() => setShowAddStock(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Stok Barang</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table Card */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {activeSubTab === 'requests' && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['Semua', 'Proses', 'Selesai'] as const).map((st) => (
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
                ))}
              </div>
            )}

            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'Semua' | RequestItemType)
              }
              aria-label="Filter jenis barang"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#1E3A8A] focus:outline-none"
            >
              <option value="Semua">Semua Jenis</option>
              {ITEM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeSubTab === 'requests'
                  ? 'Cari barang, pemohon, peruntukan...'
                  : 'Cari nama barang atau keterangan...'
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {activeSubTab === 'requests' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Pemohon &amp; Unit</th>
                  <th className="py-3 px-4">Barang &amp; Jenis</th>
                  <th className="py-3 px-4 text-right">Jumlah</th>
                  <th className="py-3 px-4">Peruntukan</th>
                  <th className="py-3 px-4">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Tidak ada pengajuan permintaan barang yang sesuai.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const isReleasing = releasingId === req.id;
                    return (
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
                            <StatusBadge status={req.status} />
                            {req.status === 'Proses' && (
                              <button
                                type="button"
                                disabled={isReleasing}
                                onClick={() => void handleDirectRelease(req)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                              >
                                {isReleasing ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {isReleasing
                                    ? 'Menyimpan...'
                                    : 'Release / Selesai'}
                                </span>
                              </button>
                            )}
                            {req.status === 'Selesai' && req.completedDate && (
                              <span className="text-[11px] font-mono text-emerald-700 whitespace-nowrap">
                                {formatDateID(req.completedDate)}
                              </span>
                            )}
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
                                  kind: 'request',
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Barang</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Tgl Masuk</th>
                  <th className="py-3 px-4 text-right">Total Masuk</th>
                  <th className="py-3 px-4">Sisa Stok</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStocks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Belum ada master stok barang permintaan. Tambahkan manual
                      atau import dari Template Excel (.xlsx).
                    </td>
                  </tr>
                ) : (
                  filteredStocks.map((stock) => (
                    <tr key={stock.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {stock.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {stock.itemType}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(stock.receivedDate)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {stock.totalReceived} {stock.unit}
                      </td>
                      <td className="py-3 px-4">
                        {stock.currentStock <= 0 ? (
                          <span className="inline-flex items-center rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 whitespace-nowrap">
                            Stok Habis (0 {stock.unit})
                          </span>
                        ) : (
                          <LowStockBadge
                            stock={stock.currentStock}
                            unit={stock.unit}
                          />
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {stock.notes || '-'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(stock);
                              setRestockQty('10');
                              setRestockDate(getTodayISO());
                              setRestockNotes('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#E0F2FE] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] transition-colors whitespace-nowrap"
                          >
                            <PackagePlus className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>+ Stok</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStock(stock)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#E0F2FE] hover:text-[#0F172A]"
                            aria-label="Edit stok barang"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                open: true,
                                kind: 'stock',
                                id: stock.id,
                                label: stock.name,
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Hapus stok barang"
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
        )}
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
                    Jenis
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
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Stock Modal */}
      {showAddStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">
                Tambah Master Stok Permintaan Barang
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStock(false)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddStockSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={newStockName}
                  onChange={(e) => setNewStockName(e.target.value)}
                  placeholder="Contoh: Spidol Whiteboard Snowman"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Barang
                  </label>
                  <select
                    value={newStockType}
                    onChange={(e) =>
                      setNewStockType(e.target.value as RequestItemType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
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
                    Satuan
                  </label>
                  <select
                    value={newStockUnit}
                    onChange={(e) => setNewStockUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Stok Masuk
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newStockQty}
                    onChange={(e) => setNewStockQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Masuk
                  </label>
                  <input
                    type="date"
                    required
                    value={newStockDate}
                    onChange={(e) => setNewStockDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan / Lokasi Penyimpanan
                </label>
                <input
                  type="text"
                  value={newStockNotes}
                  onChange={(e) => setNewStockNotes(e.target.value)}
                  placeholder="Contoh: Lemari ATK Ruang Sarpras"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStock(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Simpan Stok Barang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Tambah Stok Masuk</h3>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRestockSubmit} className="p-5 space-y-3.5">
              <div className="rounded-lg bg-[#F6F8FC] p-3 text-xs">
                <p className="font-bold text-[#0F172A]">{restockTarget.name}</p>
                <p className="text-slate-500 mt-0.5">
                  Sisa stok saat ini:{' '}
                  <strong className="font-mono text-[#2563EB]">
                    {restockTarget.currentStock} {restockTarget.unit}
                  </strong>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Tambah
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={restockQty}
                    onChange={(e) => setRestockQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Masuk
                  </label>
                  <input
                    type="date"
                    required
                    value={restockDate}
                    onChange={(e) => setRestockDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  placeholder="Contoh: Pengadaan rutin bulan ini"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Tambahkan Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Stock Modal */}
      {editingStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Edit Master Stok Barang</h3>
              <button
                type="button"
                onClick={() => setEditingStock(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditStockSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={editStockName}
                  onChange={(e) => setEditStockName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Barang
                  </label>
                  <select
                    value={editStockType}
                    onChange={(e) =>
                      setEditStockType(e.target.value as RequestItemType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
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
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={editStockUnit}
                    onChange={(e) => setEditStockUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Masuk
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editStockTotal}
                    onChange={(e) => setEditStockTotal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sisa Stok
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editStockCurrent}
                    onChange={(e) => setEditStockCurrent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tgl Masuk
                  </label>
                  <input
                    type="date"
                    required
                    value={editStockDate}
                    onChange={(e) => setEditStockDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={editStockNotes}
                  onChange={(e) => setEditStockNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStock(null)}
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

      {/* Delete Confirm */}
      <ConfirmModal
        open={deleteConfirm.open}
        title={
          deleteConfirm.kind === 'request'
            ? 'Hapus Permintaan Barang?'
            : 'Hapus Item Stok Permintaan?'
        }
        message={`Apakah Anda yakin ingin menghapus "${deleteConfirm.label}"?`}
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteConfirm.kind === 'request') {
            void onDeleteRequest(deleteConfirm.id);
          } else {
            void onDeleteRequestStock(deleteConfirm.id);
          }
          setDeleteConfirm({
            open: false,
            kind: 'request',
            id: '',
            label: '',
          });
        }}
        onCancel={() =>
          setDeleteConfirm({
            open: false,
            kind: 'request',
            id: '',
            label: '',
          })
        }
      />
    </div>
  );
}
