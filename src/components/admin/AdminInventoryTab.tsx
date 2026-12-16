import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  PackagePlus,
  Pencil,
  Trash2,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';
import type {
  InventoryCategory,
  InventoryItem,
  PracticeMaterialCategory,
  SarprasDatabase,
} from '../../types/sarpras';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID, getTodayISO } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExportButtons } from '../ui/ExportButtons';
import { LowStockBadge } from '../ui/StatusBadge';

interface AdminInventoryTabProps {
  category: InventoryCategory;
  db: SarprasDatabase;
  onRecordProcurement: (input: {
    itemId?: string;
    newItemName?: string;
    category: InventoryCategory;
    subCategory?: PracticeMaterialCategory;
    unit?: string;
    location?: string;
    receivedDate: string;
    quantity: number;
    supplier: string;
    notes?: string;
  }) => void;
  onAddItem: (input: {
    category: InventoryCategory;
    subCategory?: PracticeMaterialCategory;
    name: string;
    unit: string;
    initialStock: number;
    procurementDate: string;
    location: string;
  }) => void;
  onUpdateItem: (
    itemId: string,
    patch: Partial<
      Pick<
        InventoryItem,
        | 'name'
        | 'unit'
        | 'currentStock'
        | 'totalReceived'
        | 'location'
        | 'subCategory'
        | 'lastProcurementDate'
      >
    >
  ) => void;
  onDeleteItem: (itemId: string) => void;
  onDeleteUsage: (usageId: string) => void;
}

const UNITS = ['Pcs', 'Meter', 'Roll', 'Set', 'Batang', 'Tube', 'Liter', 'Kg', 'Pack', 'Botol'];

export function AdminInventoryTab({
  category,
  db,
  onRecordProcurement,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onDeleteUsage,
}: AdminInventoryTabProps) {
  const isPractice = category === 'bahan_praktik';
  const title =
    category === 'listrik'
      ? 'Kelola Instalasi Listrik'
      : category === 'air'
        ? 'Kelola Instalasi Air'
        : 'Kelola Bahan Praktik (Kimia & Non-Kimia)';

  const [practiceTab, setPracticeTab] = useState<'Semua' | PracticeMaterialCategory>('Semua');
  const [stockFilter, setStockFilter] = useState<'Semua' | 'Menipis'>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Procurement form
  const [procItemId, setProcItemId] = useState('');
  const [procDate, setProcDate] = useState(getTodayISO());
  const [procQty, setProcQty] = useState('5');
  const [procSupplier, setProcSupplier] = useState('');
  const [procNotes, setProcNotes] = useState('');

  // Add new item modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubCat, setNewSubCat] = useState<PracticeMaterialCategory>('Bahan Kimia');
  const [newUnit, setNewUnit] = useState(isPractice ? 'Liter' : 'Pcs');
  const [newStock, setNewStock] = useState('10');
  const [newProcDate, setNewProcDate] = useState(getTodayISO());
  const [newLocation, setNewLocation] = useState(
    isPractice ? 'Lab Kimia Analis' : 'Gudang Sarpras'
  );

  // Edit item modal
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editSubCat, setEditSubCat] = useState<PracticeMaterialCategory>('Bahan Kimia');
  const [editUnit, setEditUnit] = useState('Pcs');
  const [editTotalReceived, setEditTotalReceived] = useState('0');
  const [editCurrentStock, setEditCurrentStock] = useState('0');
  const [editLocation, setEditLocation] = useState('');

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    type: 'item' | 'usage';
    id: string;
    label: string;
  }>({ open: false, type: 'item', id: '', label: '' });

  const categoryItems = useMemo(() => {
    return db.inventoryItems.filter((item) => {
      if (item.category !== category) return false;
      if (isPractice && practiceTab !== 'Semua' && item.subCategory !== practiceTab) {
        return false;
      }
      if (stockFilter === 'Menipis' && item.currentStock >= 5) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          (item.subCategory?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [db.inventoryItems, category, isPractice, practiceTab, stockFilter, searchQuery]);

  // Latest usage lookup per item
  const latestUsageByItem = useMemo(() => {
    const map = new Map<
      string,
      { pickupDate: string; picName: string; unitClass: string; quantity: number }
    >();
    for (const u of db.usageRecords) {
      if (u.category === category && !map.has(u.itemId)) {
        map.set(u.itemId, {
          pickupDate: u.pickupDate,
          picName: u.picName,
          unitClass: u.unitClass,
          quantity: u.quantity,
        });
      }
    }
    return map;
  }, [db.usageRecords, category]);

  const categoryUsageHistory = useMemo(() => {
    return db.usageRecords.filter((u) => {
      if (u.category !== category) return false;
      if (isPractice && practiceTab !== 'Semua' && u.subCategory !== practiceTab) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.itemName.toLowerCase().includes(q) ||
          u.picName.toLowerCase().includes(q) ||
          u.unitClass.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.usageRecords, category, isPractice, practiceTab, searchQuery]);

  const allItemsInCat = useMemo(
    () => db.inventoryItems.filter((i) => i.category === category),
    [db.inventoryItems, category]
  );

  function handleProcurementSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qtyNum = Number(procQty);
    if (!procItemId || !Number.isFinite(qtyNum) || qtyNum <= 0) return;

    onRecordProcurement({
      itemId: procItemId,
      category,
      receivedDate: procDate,
      quantity: qtyNum,
      supplier: procSupplier.trim() || 'Pengadaan Sekolah',
      notes: procNotes.trim() || undefined,
    });

    setProcQty('5');
    setProcSupplier('');
    setProcNotes('');
  }

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddItem({
      category,
      subCategory: isPractice ? newSubCat : undefined,
      name: newName.trim(),
      unit: newUnit,
      initialStock: Math.max(0, Number(newStock) || 0),
      procurementDate: newProcDate,
      location: newLocation.trim() || 'Gudang Sarpras',
    });
    setNewName('');
    setNewStock('10');
    setShowAddModal(false);
  }

  function openEditModal(item: InventoryItem) {
    setEditingItem(item);
    setEditName(item.name);
    setEditSubCat(item.subCategory || 'Bahan Non-Kimia');
    setEditUnit(item.unit);
    setEditTotalReceived(String(item.totalReceived));
    setEditCurrentStock(String(item.currentStock));
    setEditLocation(item.location);
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem || !editName.trim()) return;
    onUpdateItem(editingItem.id, {
      name: editName.trim(),
      subCategory: isPractice ? editSubCat : undefined,
      unit: editUnit,
      totalReceived: Math.max(0, Number(editTotalReceived) || 0),
      currentStock: Math.max(0, Number(editCurrentStock) || 0),
      location: editLocation.trim() || 'Gudang Sarpras',
    });
    setEditingItem(null);
  }

  function handleExportExcel() {
    const headers = isPractice
      ? [
          'Nama Bahan',
          'Kategori',
          'Satuan',
          'Tgl Terima Pengadaan',
          'Jumlah Terima',
          'Tgl Ambil Terakhir',
          'Penanggung Jawab Terakhir',
          'Sisa Barang',
        ]
      : [
          'Nama Barang',
          'Satuan',
          'Tgl Terima Pengadaan',
          'Jumlah Terima',
          'Tgl Ambil Terakhir',
          'Penanggung Jawab Terakhir',
          'Sisa Barang',
        ];

    const rows = categoryItems.map((item) => {
      const lastUse = latestUsageByItem.get(item.id);
      if (isPractice) {
        return [
          item.name,
          item.subCategory || 'Bahan Non-Kimia',
          item.unit,
          formatDateID(item.lastProcurementDate),
          item.totalReceived,
          lastUse ? formatDateID(lastUse.pickupDate) : '—',
          lastUse ? `${lastUse.picName} (${lastUse.unitClass})` : '—',
          item.currentStock,
        ];
      }
      return [
        item.name,
        item.unit,
        formatDateID(item.lastProcurementDate),
        item.totalReceived,
        lastUse ? formatDateID(lastUse.pickupDate) : '—',
        lastUse ? `${lastUse.picName} (${lastUse.unitClass})` : '—',
        item.currentStock,
      ];
    });

    exportToExcel(`Laporan_${category}_SMKN3_Madiun`, title, headers, rows);
  }

  function handleExportPDF() {
    const headers = isPractice
      ? [
          'Nama Bahan',
          'Kategori',
          'Satuan',
          'Tgl Pengadaan',
          'Jml Terima',
          'Tgl Ambil',
          'Penanggung Jawab',
          'Sisa',
        ]
      : [
          'Nama Barang',
          'Satuan',
          'Tgl Pengadaan',
          'Jml Terima',
          'Tgl Ambil',
          'Penanggung Jawab',
          'Sisa',
        ];

    const rows = categoryItems.map((item) => {
      const lastUse = latestUsageByItem.get(item.id);
      if (isPractice) {
        return [
          item.name,
          item.subCategory || 'Non-Kimia',
          item.unit,
          formatDateID(item.lastProcurementDate),
          item.totalReceived,
          lastUse ? formatDateID(lastUse.pickupDate) : '—',
          lastUse ? lastUse.picName : '—',
          `${item.currentStock} ${item.unit}`,
        ];
      }
      return [
        item.name,
        item.unit,
        formatDateID(item.lastProcurementDate),
        item.totalReceived,
        lastUse ? formatDateID(lastUse.pickupDate) : '—',
        lastUse ? lastUse.picName : '—',
        `${item.currentStock} ${item.unit}`,
      ];
    });

    exportToPDF(
      `Laporan_${category}_SMKN3_Madiun`,
      title,
      'Monitoring Pengadaan, Pengambilan & Sisa Stok Barang',
      headers,
      rows
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Input pengadaan barang masuk, pantau riwayat pengambilan pengunjung, dan
            kelola sisa stok barang secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Item Baru</span>
          </button>
          <ExportButtons
            onExportExcel={handleExportExcel}
            onExportPDF={handleExportPDF}
            disabled={categoryItems.length === 0}
          />
        </div>
      </div>

      {/* Input Pengadaan Barang Masuk */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
            <PackagePlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Input Pengadaan Barang Masuk
            </h2>
            <p className="text-xs text-slate-500">
              Menambah stok master otomatis dan mencatat tanggal terima pengadaan
            </p>
          </div>
        </div>

        <form
          onSubmit={handleProcurementSubmit}
          className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor={`proc-date-${category}`}
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Tanggal Terima
            </label>
            <input
              id={`proc-date-${category}`}
              type="date"
              required
              value={procDate}
              onChange={(e) => setProcDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor={`proc-item-${category}`}
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Nama Barang
            </label>
            <select
              id={`proc-item-${category}`}
              required
              value={procItemId}
              onChange={(e) => setProcItemId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
            >
              <option value="">— Pilih Barang —</option>
              {allItemsInCat.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.subCategory ? ` (${item.subCategory})` : ''} — Sisa:{' '}
                  {item.currentStock} {item.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor={`proc-qty-${category}`}
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Jumlah Terima
            </label>
            <input
              id={`proc-qty-${category}`}
              type="number"
              min={1}
              required
              value={procQty}
              onChange={(e) => setProcQty(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor={`proc-supplier-${category}`}
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Sumber / Toko
            </label>
            <input
              id={`proc-supplier-${category}`}
              type="text"
              value={procSupplier}
              onChange={(e) => setProcSupplier(e.target.value)}
              placeholder="Dana BOS / CV ..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              <span>Tambah Stok</span>
            </button>
          </div>
        </form>
      </div>

      {/* Monitoring Table */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {isPractice && (
              <div className="flex items-center gap-1 rounded-lg bg-[#E0F2FE]/60 p-1">
                {(['Semua', 'Bahan Kimia', 'Bahan Non-Kimia'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPracticeTab(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      practiceTab === tab
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-[#0F172A] hover:bg-[#BAE6FD]/60'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setStockFilter('Semua')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  stockFilter === 'Semua'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Semua Stok
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('Menipis')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  stockFilter === 'Menipis'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Stok &lt; 5</span>
              </button>
            </div>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama barang / lokasi..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Barang</th>
                {isPractice && <th className="py-3 px-4">Kategori</th>}
                {isPractice && <th className="py-3 px-4">Satuan</th>}
                <th className="py-3 px-4">Tgl Terima Pengadaan</th>
                <th className="py-3 px-4 text-right">Jumlah Terima</th>
                <th className="py-3 px-4">Tgl Ambil Pengunjung</th>
                <th className="py-3 px-4">Penanggung Jawab</th>
                <th className="py-3 px-4 text-right">Sisa Barang</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {categoryItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={isPractice ? 9 : 7}
                    className="py-8 text-center text-slate-500"
                  >
                    Tidak ada data barang yang sesuai filter.
                  </td>
                </tr>
              ) : (
                categoryItems.map((item) => {
                  const lastUse = latestUsageByItem.get(item.id);
                  const isLow = item.currentStock < 5;
                  return (
                    <tr
                      key={item.id}
                      className={
                        isLow
                          ? 'bg-rose-50/45 hover:bg-rose-50/75'
                          : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          {item.location} {!isPractice ? `· ${item.unit}` : ''}
                        </div>
                      </td>
                      {isPractice && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                              item.subCategory === 'Bahan Kimia'
                                ? 'border-[#BAE6FD] bg-[#E0F2FE] text-[#0F172A]'
                                : 'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.subCategory || 'Bahan Non-Kimia'}
                          </span>
                        </td>
                      )}
                      {isPractice && (
                        <td className="py-3 px-4 text-xs font-medium text-slate-700">
                          {item.unit}
                        </td>
                      )}
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(item.lastProcurementDate)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {item.totalReceived} {item.unit}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {lastUse ? formatDateID(lastUse.pickupDate) : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {lastUse ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              {lastUse.picName}
                            </div>
                            <div className="text-slate-500">
                              {lastUse.unitClass} ({lastUse.quantity} {item.unit})
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum ada pengambilan</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <LowStockBadge stock={item.currentStock} unit={item.unit} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-[#E0F2FE] hover:text-[#0F172A] transition-colors"
                            aria-label={`Edit ${item.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                open: true,
                                type: 'item',
                                id: item.id,
                                label: item.name,
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            aria-label={`Hapus ${item.name}`}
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

      {/* Full Usage History for Audit */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#0F172A]">
            Log Lengkap Pengambilan Pengunjung ({categoryUsageHistory.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Tanggal Ambil</th>
                <th className="py-2.5 px-4">Nama Barang</th>
                <th className="py-2.5 px-4">Penanggung Jawab</th>
                <th className="py-2.5 px-4">Unit / Kelas</th>
                <th className="py-2.5 px-4 text-right">Jumlah</th>
                <th className="py-2.5 px-4 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {categoryUsageHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Belum ada log pengambilan pada kategori ini.
                  </td>
                </tr>
              ) : (
                categoryUsageHistory.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateID(u.pickupDate)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {u.itemName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{u.picName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{u.unitClass}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                      {u.quantity} {u.unit}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({
                            open: true,
                            type: 'usage',
                            id: u.id,
                            label: `riwayat pengambilan ${u.itemName} oleh ${u.picName}`,
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        aria-label="Hapus riwayat pengambilan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Item Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Tambah Item Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Kabel NYM 2x2.5mm"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              {isPractice && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Bahan Praktik
                  </label>
                  <select
                    value={newSubCat}
                    onChange={(e) =>
                      setNewSubCat(e.target.value as PracticeMaterialCategory)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  >
                    <option value="Bahan Kimia">Bahan Kimia</option>
                    <option value="Bahan Non-Kimia">Bahan Non-Kimia</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stok Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tgl Pengadaan
                  </label>
                  <input
                    type="date"
                    required
                    value={newProcDate}
                    onChange={(e) => setNewProcDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi Simpan
                  </label>
                  <input
                    type="text"
                    required
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Simpan Barang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between bg-[#080D1E] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Edit Data Barang</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              {isPractice && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={editSubCat}
                    onChange={(e) =>
                      setEditSubCat(e.target.value as PracticeMaterialCategory)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  >
                    <option value="Bahan Kimia">Bahan Kimia</option>
                    <option value="Bahan Non-Kimia">Bahan Non-Kimia</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jml Terima
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editTotalReceived}
                    onChange={(e) => setEditTotalReceived(e.target.value)}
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
                    value={editCurrentStock}
                    onChange={(e) => setEditCurrentStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lokasi Penyimpanan
                </label>
                <input
                  type="text"
                  required
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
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

      <ConfirmModal
        open={deleteConfirm.open}
        title="Konfirmasi Hapus Data"
        message={`Apakah Anda yakin ingin menghapus "${deleteConfirm.label}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteConfirm.type === 'item') {
            onDeleteItem(deleteConfirm.id);
          } else {
            onDeleteUsage(deleteConfirm.id);
          }
          setDeleteConfirm({ open: false, type: 'item', id: '', label: '' });
        }}
        onCancel={() =>
          setDeleteConfirm({ open: false, type: 'item', id: '', label: '' })
        }
      />
    </div>
  );
}
