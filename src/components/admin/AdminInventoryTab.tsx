import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  PackagePlus,
  PackageMinus,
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
import type { ParsedExcelStockRow } from '../../utils/excelImportExport';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { formatDateID, getTodayISO } from '../../utils/formatters';
import { useSessionDraft } from '../../hooks/useSessionDraft';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ExcelTemplateControls } from '../ui/ExcelTemplateControls';
import { ExportButtons } from '../ui/ExportButtons';
import { SearchableSelect, type SearchableSelectOption } from '../ui/SearchableSelect';
import { LowStockBadge } from '../ui/StatusBadge';

export type InventorySectionMode =
  | 'listrik'
  | 'air'
  | 'bahan_kimia'
  | 'bahan_non_kimia';

interface AdminInventoryTabProps {
  sectionMode: InventorySectionMode;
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
  }) => Promise<void>;
  onRecordStockPickup: (input: {
    itemId: string;
    pickupDate: string;
    picName: string;
    unitClass: string;
    quantity: number;
    notes?: string;
  }) => Promise<void>;
  onBulkImport: (
    target: InventorySectionMode,
    rows: ParsedExcelStockRow[]
  ) => Promise<void>;
  onParseError: (message: string) => void;
  onAddItem: (input: {
    category: InventoryCategory;
    subCategory?: PracticeMaterialCategory;
    name: string;
    unit: string;
    initialStock: number;
    procurementDate: string;
    location: string;
  }) => Promise<void>;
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
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onDeleteUsage: (usageId: string) => Promise<void>;
}

const UNITS = [
  'Pcs',
  'Meter',
  'Roll',
  'Set',
  'Batang',
  'Tube',
  'Liter',
  'Kg',
  'Pack',
  'Botol',
];

const UNIT_OPTIONS: SearchableSelectOption[] = UNITS.map((u) => ({
  value: u,
  label: u,
}));

const PRACTICE_SUBCAT_OPTIONS: SearchableSelectOption[] = [
  { value: 'Bahan Kimia', label: 'Bahan Kimia' },
  { value: 'Bahan Non-Kimia', label: 'Bahan Non-Kimia' },
];

const STOCK_FILTER_OPTIONS: SearchableSelectOption[] = [
  { value: 'Semua', label: 'Semua Stok' },
  { value: 'Menipis', label: 'Stok Menipis (< 5)' },
];

export function AdminInventoryTab({
  sectionMode,
  db,
  onRecordProcurement,
  onRecordStockPickup,
  onBulkImport,
  onParseError,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onDeleteUsage,
}: AdminInventoryTabProps) {
  const category: InventoryCategory =
    sectionMode === 'listrik'
      ? 'listrik'
      : sectionMode === 'air'
        ? 'air'
        : 'bahan_praktik';

  const fixedSubCategory: PracticeMaterialCategory | undefined =
    sectionMode === 'bahan_kimia'
      ? 'Bahan Kimia'
      : sectionMode === 'bahan_non_kimia'
        ? 'Bahan Non-Kimia'
        : undefined;

  const isPractice = category === 'bahan_praktik';

  const title =
    sectionMode === 'listrik'
      ? 'Kelola Instalasi Listrik'
      : sectionMode === 'air'
        ? 'Kelola Instalasi Air'
        : sectionMode === 'bahan_kimia'
          ? 'Kelola Bahan Praktik — Bahan Kimia'
          : 'Kelola Bahan Praktik — Bahan Non-Kimia';

  const defaultLocation =
    sectionMode === 'bahan_kimia'
      ? 'Lab Kimia Analis'
      : sectionMode === 'bahan_non_kimia'
        ? 'Bengkel TKR & TSM'
        : sectionMode === 'air'
          ? 'Gudang Sanitasi'
          : 'Gudang Sarpras Utara';

  const { draft: formDraft, updateDraft: updateFormDraft } = useSessionDraft<{
    actionMode: 'procurement' | 'pickup';
    procItemId: string;
    procNewItemName: string;
    procNewUnit: string;
    procNewLocation: string;
    procDate: string;
    procQty: string;
    procSupplier: string;
    pickupItemId: string;
    pickupDate: string;
    pickupPic: string;
    pickupUnitClass: string;
    pickupQty: string;
  }>(`si_sarpras_draft_admin_inv_${sectionMode}`, {
    actionMode: 'procurement',
    procItemId: '',
    procNewItemName: '',
    procNewUnit: isPractice ? 'Liter' : 'Pcs',
    procNewLocation: defaultLocation,
    procDate: getTodayISO(),
    procQty: '5',
    procSupplier: '',
    pickupItemId: '',
    pickupDate: getTodayISO(),
    pickupPic: '',
    pickupUnitClass: '',
    pickupQty: '1',
  });

  const {
    actionMode,
    procItemId,
    procNewItemName,
    procNewUnit,
    procNewLocation,
    procDate,
    procQty,
    procSupplier,
    pickupItemId,
    pickupDate,
    pickupPic,
    pickupUnitClass,
    pickupQty,
  } = formDraft;

  const [stockFilter, setStockFilter] = useState<'Semua' | 'Menipis'>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [procSubmitting, setProcSubmitting] = useState(false);
  const [pickupError, setPickupError] = useState('');
  const [pickupSubmitting, setPickupSubmitting] = useState(false);

  // Add new item modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState(isPractice ? 'Liter' : 'Pcs');
  const [newStock, setNewStock] = useState('10');
  const [newProcDate, setNewProcDate] = useState(getTodayISO());
  const [newLocation, setNewLocation] = useState(defaultLocation);

  // Edit item modal
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editSubCat, setEditSubCat] = useState<PracticeMaterialCategory>(
    fixedSubCategory || 'Bahan Non-Kimia'
  );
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

  const allItemsInSection = useMemo(() => {
    return db.inventoryItems.filter((item) => {
      if (item.category !== category) return false;
      if (fixedSubCategory && item.subCategory !== fixedSubCategory) return false;
      return true;
    });
  }, [db.inventoryItems, category, fixedSubCategory]);

  const filteredItems = useMemo(() => {
    return allItemsInSection.filter((item) => {
      if (stockFilter === 'Menipis' && item.currentStock >= 5) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allItemsInSection, stockFilter, searchQuery]);

  // Latest usage lookup per item
  const latestUsageByItem = useMemo(() => {
    const map = new Map<
      string,
      { pickupDate: string; picName: string; unitClass: string; quantity: number }
    >();
    for (const u of db.usageRecords) {
      if (u.category !== category) continue;
      if (fixedSubCategory && u.subCategory !== fixedSubCategory) continue;
      if (!map.has(u.itemId)) {
        map.set(u.itemId, {
          pickupDate: u.pickupDate,
          picName: u.picName,
          unitClass: u.unitClass,
          quantity: u.quantity,
        });
      }
    }
    return map;
  }, [db.usageRecords, category, fixedSubCategory]);

  const sectionUsageHistory = useMemo(() => {
    return db.usageRecords.filter((u) => {
      if (u.category !== category) return false;
      if (fixedSubCategory && u.subCategory !== fixedSubCategory) return false;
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
  }, [db.usageRecords, category, fixedSubCategory, searchQuery]);

  const procurementOptions: SearchableSelectOption[] = useMemo(
    () =>
      allItemsInSection.map((item) => ({
        value: item.id,
        label: item.name,
        description: `Lokasi: ${item.location}`,
        badge: `Sisa: ${item.currentStock} ${item.unit}`,
        badgeTone:
          item.currentStock <= 0
            ? 'danger'
            : item.currentStock < 5
              ? 'warning'
              : 'success',
        keywords: `${item.location} ${item.unit}`,
      })),
    [allItemsInSection]
  );

  const pickupOptions: SearchableSelectOption[] = useMemo(
    () =>
      allItemsInSection.map((item) => ({
        value: item.id,
        label: item.name,
        description: `Lokasi: ${item.location}`,
        badge:
          item.currentStock <= 0
            ? 'Stok Habis'
            : `Sisa: ${item.currentStock} ${item.unit}`,
        badgeTone:
          item.currentStock <= 0
            ? 'danger'
            : item.currentStock < 5
              ? 'warning'
              : 'success',
        disabled: item.currentStock <= 0,
        keywords: `${item.location} ${item.unit}`,
      })),
    [allItemsInSection]
  );

  const selectedPickupItem = useMemo(
    () => allItemsInSection.find((i) => i.id === pickupItemId),
    [allItemsInSection, pickupItemId]
  );

  async function handleProcurementSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qtyNum = Number(procQty);
    if ((!procItemId && !procNewItemName.trim()) || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      return;
    }

    setProcSubmitting(true);
    try {
      await onRecordProcurement({
        itemId: procItemId || undefined,
        newItemName: !procItemId ? procNewItemName.trim() : undefined,
        category,
        subCategory: fixedSubCategory,
        unit: !procItemId ? procNewUnit : undefined,
        location: !procItemId ? procNewLocation.trim() || defaultLocation : undefined,
        receivedDate: procDate,
        quantity: qtyNum,
        supplier: procSupplier.trim() || 'Pengadaan Sekolah',
      });
      updateFormDraft({
        procItemId: '',
        procNewItemName: '',
        procQty: '5',
        procSupplier: '',
      });
    } finally {
      setProcSubmitting(false);
    }
  }

  async function handlePickupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPickupError('');

    if (!pickupItemId || !selectedPickupItem) {
      setPickupError('Pilih barang yang diambil.');
      return;
    }

    const qtyNum = Number(pickupQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setPickupError('Jumlah ambil harus lebih dari 0.');
      return;
    }

    if (qtyNum > selectedPickupItem.currentStock) {
      setPickupError(
        `Stok tidak mencukupi. Sisa stok ${selectedPickupItem.name} hanya ${selectedPickupItem.currentStock} ${selectedPickupItem.unit}.`
      );
      return;
    }

    if (!pickupPic.trim() || !pickupUnitClass.trim()) {
      setPickupError('Nama Penanggung Jawab dan Unit / Kelas wajib diisi.');
      return;
    }

    setPickupSubmitting(true);
    try {
      await onRecordStockPickup({
        itemId: selectedPickupItem.id,
        pickupDate,
        picName: pickupPic.trim(),
        unitClass: pickupUnitClass.trim(),
        quantity: qtyNum,
      });
      updateFormDraft({
        pickupPic: '',
        pickupUnitClass: '',
        pickupQty: '1',
      });
    } catch (err) {
      setPickupError(
        err instanceof Error ? err.message : 'Gagal mencatat pengambilan stok.'
      );
    } finally {
      setPickupSubmitting(false);
    }
  }

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await onAddItem({
      category,
      subCategory: fixedSubCategory,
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
    setEditSubCat(item.subCategory || fixedSubCategory || 'Bahan Non-Kimia');
    setEditUnit(item.unit);
    setEditTotalReceived(String(item.totalReceived));
    setEditCurrentStock(String(item.currentStock));
    setEditLocation(item.location);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem || !editName.trim()) return;
    await onUpdateItem(editingItem.id, {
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
    const headers = [
      'Nama Barang',
      'Satuan',
      'Tgl Terima Pengadaan',
      'Jumlah Terima',
      'Tgl Ambil Terakhir',
      'Penanggung Jawab Terakhir',
      'Sisa Barang',
    ];

    const rows = filteredItems.map((item) => {
      const lastUse = latestUsageByItem.get(item.id);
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

    exportToExcel(`Laporan_${sectionMode}_SMKN3_Madiun`, title, headers, rows);
  }

  function handleExportPDF() {
    const headers = [
      'Nama Barang',
      'Satuan',
      'Tgl Pengadaan',
      'Jml Terima',
      'Tgl Ambil',
      'Penanggung Jawab',
      'Sisa',
    ];

    const rows = filteredItems.map((item) => {
      const lastUse = latestUsageByItem.get(item.id);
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
      `Laporan_${sectionMode}_SMKN3_Madiun`,
      title,
      'Monitoring Pengadaan, Pengambilan & Sisa Stok Barang',
      headers,
      rows
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Excel Tools */}
      <div className="flex flex-col gap-4 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">
              100% Khusus Admin — input pengadaan masuk, catat pengambilan/pemakaian
              stok, dan import massal melalui template Excel (.xlsx).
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
              disabled={filteredItems.length === 0}
            />
          </div>
        </div>

        {/* Excel Template & Bulk Import Bar */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Ingin mengisi atau menambah stok banyak item sekaligus? Unduh template Excel
            khusus modul ini lalu unggah kembali.
          </p>
          <ExcelTemplateControls
            target={sectionMode}
            label={title}
            onImportRows={(rows) => onBulkImport(sectionMode, rows)}
            onParseError={onParseError}
          />
        </div>
      </div>

      {/* Dual Transaction Card: Pengadaan Masuk OR Catat Pengambilan Stok */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                actionMode === 'procurement'
                  ? 'bg-[#E0F2FE] text-[#2563EB]'
                  : 'bg-[#FEF3C7] text-[#B45309]'
              }`}
            >
              {actionMode === 'procurement' ? (
                <PackagePlus className="h-5 w-5" />
              ) : (
                <PackageMinus className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {actionMode === 'procurement'
                  ? 'Input Pengadaan Barang Masuk (+ Stok)'
                  : 'Catat Pengambilan / Pemakaian Stok (- Stok)'}
              </h3>
              <p className="text-xs text-slate-500">
                {actionMode === 'procurement'
                  ? 'Menambah stok master otomatis dan mencatat tanggal terima pengadaan'
                  : 'Mengurangi sisa stok secara atomik (runTransaction) dan mencatat penanggung jawab'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => updateFormDraft({ actionMode: 'procurement' })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                actionMode === 'procurement'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              + Pengadaan Masuk
            </button>
            <button
              type="button"
              onClick={() => updateFormDraft({ actionMode: 'pickup' })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                actionMode === 'pickup'
                  ? 'bg-[#080D1E] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              - Catat Pengambilan
            </button>
          </div>
        </div>

        {actionMode === 'procurement' ? (
          <form onSubmit={handleProcurementSubmit} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div className="lg:col-span-2">
                <label
                  htmlFor={`proc-date-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tanggal Terima
                </label>
                <input
                  id={`proc-date-${sectionMode}`}
                  type="date"
                  required
                  value={procDate}
                  onChange={(e) => updateFormDraft({ procDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-4">
                <label
                  htmlFor={`proc-item-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Barang (Pilih / Ketik Baru)
                </label>
                <SearchableSelect
                  id={`proc-item-${sectionMode}`}
                  required
                  value={procItemId}
                  onChange={(val) =>
                    updateFormDraft({ procItemId: val, procNewItemName: '' })
                  }
                  onSelectCustom={(newLabel) =>
                    updateFormDraft({ procItemId: '', procNewItemName: newLabel })
                  }
                  customOptionPrefix="Tambah barang baru:"
                  customSelectedLabel={
                    !procItemId && procNewItemName
                      ? `${procNewItemName} (Barang Baru)`
                      : undefined
                  }
                  options={procurementOptions}
                  placeholder="— Pilih atau ketik barang baru —"
                  searchPlaceholder="Ketik nama barang atau buat baru..."
                  emptyMessage="Ketik nama barang untuk menambah baru"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`proc-qty-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Jumlah Terima
                </label>
                <input
                  id={`proc-qty-${sectionMode}`}
                  type="number"
                  min={1}
                  required
                  value={procQty}
                  onChange={(e) => updateFormDraft({ procQty: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`proc-supplier-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Sumber / Toko
                </label>
                <input
                  id={`proc-supplier-${sectionMode}`}
                  type="text"
                  value={procSupplier}
                  onChange={(e) => updateFormDraft({ procSupplier: e.target.value })}
                  placeholder="Dana BOS / CV ..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={procSubmitting}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Check className="h-4 w-4" />
                  <span>{procSubmitting ? 'Menyimpan...' : 'Tambah Stok'}</span>
                </button>
              </div>
            </div>

            {!procItemId && procNewItemName && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/45 p-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan Barang Baru
                  </label>
                  <SearchableSelect
                    value={procNewUnit}
                    onChange={(val) => updateFormDraft({ procNewUnit: val })}
                    options={UNIT_OPTIONS}
                    ariaLabel="Satuan barang baru"
                    searchPlaceholder="Cari satuan..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi Penyimpanan
                  </label>
                  <input
                    type="text"
                    value={procNewLocation}
                    onChange={(e) =>
                      updateFormDraft({ procNewLocation: e.target.value })
                    }
                    placeholder={defaultLocation}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handlePickupSubmit} className="mt-4 space-y-3">
            {pickupError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{pickupError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div className="lg:col-span-2">
                <label
                  htmlFor={`pick-date-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tanggal Ambil
                </label>
                <input
                  id={`pick-date-${sectionMode}`}
                  type="date"
                  required
                  value={pickupDate}
                  onChange={(e) => updateFormDraft({ pickupDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor={`pick-item-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Barang
                </label>
                <SearchableSelect
                  id={`pick-item-${sectionMode}`}
                  required
                  value={pickupItemId}
                  onChange={(val) => {
                    updateFormDraft({ pickupItemId: val });
                    setPickupError('');
                  }}
                  options={pickupOptions}
                  placeholder="— Pilih Barang —"
                  searchPlaceholder="Ketik nama barang..."
                  emptyMessage="Data tidak ditemukan"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`pick-pic-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Penanggung Jawab
                </label>
                <input
                  id={`pick-pic-${sectionMode}`}
                  type="text"
                  required
                  value={pickupPic}
                  onChange={(e) => updateFormDraft({ pickupPic: e.target.value })}
                  placeholder="Guru / Teknisi / Siswa"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor={`pick-unit-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Unit / Kelas
                </label>
                <input
                  id={`pick-unit-${sectionMode}`}
                  type="text"
                  required
                  value={pickupUnitClass}
                  onChange={(e) =>
                    updateFormDraft({ pickupUnitClass: e.target.value })
                  }
                  placeholder="XII TKR 1 / Lab Kimia"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-1">
                <label
                  htmlFor={`pick-qty-${sectionMode}`}
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Jumlah
                </label>
                <input
                  id={`pick-qty-${sectionMode}`}
                  type="number"
                  min={1}
                  max={selectedPickupItem ? selectedPickupItem.currentStock : undefined}
                  required
                  value={pickupQty}
                  onChange={(e) => updateFormDraft({ pickupQty: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={pickupSubmitting}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#080D1E] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Check className="h-4 w-4" />
                  <span>{pickupSubmitting ? 'Mencatat...' : 'Catat Ambil'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Monitoring Table */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="w-full md:w-52">
            <SearchableSelect
              compact
              value={stockFilter}
              onChange={(val) => setStockFilter(val as 'Semua' | 'Menipis')}
              options={STOCK_FILTER_OPTIONS}
              ariaLabel="Filter status stok barang"
              searchPlaceholder="Filter stok..."
            />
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
                <th className="py-3 px-4">Satuan</th>
                <th className="py-3 px-4">Tgl Terima Pengadaan</th>
                <th className="py-3 px-4 text-right">Jumlah Terima</th>
                <th className="py-3 px-4">Tgl Ambil Terakhir</th>
                <th className="py-3 px-4">Penanggung Jawab</th>
                <th className="py-3 px-4 text-right">Sisa Barang</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Tidak ada data barang yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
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
                        <div className="text-xs text-slate-500">{item.location}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">
                        {item.unit}
                      </td>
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
            Riwayat Pengambilan / Pemakaian Stok ({sectionUsageHistory.length})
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
              {sectionUsageHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Belum ada catatan pengambilan pada kategori ini.
                  </td>
                </tr>
              ) : (
                sectionUsageHistory.map((u) => (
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <SearchableSelect
                    value={newUnit}
                    onChange={setNewUnit}
                    options={UNIT_OPTIONS}
                    ariaLabel="Satuan barang baru"
                    searchPlaceholder="Cari satuan..."
                  />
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
                  <SearchableSelect
                    value={editSubCat}
                    onChange={(val) =>
                      setEditSubCat(val as PracticeMaterialCategory)
                    }
                    options={PRACTICE_SUBCAT_OPTIONS}
                    ariaLabel="Kategori bahan praktik"
                    searchPlaceholder="Cari kategori..."
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <SearchableSelect
                    value={editUnit}
                    onChange={setEditUnit}
                    options={UNIT_OPTIONS}
                    ariaLabel="Edit satuan barang"
                    searchPlaceholder="Cari satuan..."
                  />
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
            void onDeleteItem(deleteConfirm.id);
          } else {
            void onDeleteUsage(deleteConfirm.id);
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
