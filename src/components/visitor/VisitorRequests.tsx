import { useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Search,
  Package,
  ArrowLeft,
  PlusCircle,
} from 'lucide-react';
import type {
  InventoryItem,
  RequestItemType,
  SarprasDatabase,
} from '../../types/sarpras';
import { getTodayISO } from '../../utils/formatters';
import { useSessionDraft } from '../../hooks/useSessionDraft';
import {
  SearchableSelect,
  type SearchableSelectOption,
} from '../ui/SearchableSelect';

interface VisitorRequestsProps {
  db: SarprasDatabase;
  onCreateRequest: (input: {
    itemId: string;
    requestDate: string;
    requesterName: string;
    unitClass: string;
    quantity: number;
    purpose: string;
  }) => Promise<void>;
  onBackHome: () => void;
}

const REQUEST_CATEGORIES: RequestItemType[] = [
  'Listrik',
  'Air',
  'Bahan Kimia',
  'Bahan Non-Kimia',
];

const FILTER_TABS: Array<'Semua' | RequestItemType> = [
  'Semua',
  ...REQUEST_CATEGORIES,
];

const CATEGORY_OPTIONS: SearchableSelectOption[] = [
  { value: 'Semua', label: 'Semua Kategori Inventaris' },
  ...REQUEST_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

function mapInventoryCategory(item: InventoryItem): RequestItemType {
  if (item.category === 'listrik') return 'Listrik';
  if (item.category === 'air') return 'Air';
  return item.subCategory === 'Bahan Kimia' ? 'Bahan Kimia' : 'Bahan Non-Kimia';
}

export function VisitorRequests({
  db,
  onCreateRequest,
  onBackHome,
}: VisitorRequestsProps) {
  const { draft, updateDraft, resetDraft } = useSessionDraft<{
    requestDate: string;
    requesterName: string;
    unitClass: string;
    formCategory: 'Semua' | RequestItemType;
    selectedItemId: string;
    quantity: string;
    purpose: string;
  }>('si_sarpras_draft_visitor_request', {
    requestDate: getTodayISO(),
    requesterName: '',
    unitClass: '',
    formCategory: 'Semua',
    selectedItemId: '',
    quantity: '1',
    purpose: '',
  });

  const {
    requestDate,
    requesterName,
    unitClass,
    formCategory,
    selectedItemId,
    quantity,
    purpose,
  } = draft;

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [typeFilter, setTypeFilter] = useState<'Semua' | RequestItemType>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  const [submittedInfo, setSubmittedInfo] = useState<{
    itemName: string;
    itemType: RequestItemType;
    quantity: number;
    unit: string;
    requesterName: string;
    unitClass: string;
    purpose: string;
  } | null>(null);

  const catalogItems = useMemo(
    () =>
      db.inventoryItems.map((item) => ({
        item,
        itemType: mapInventoryCategory(item),
      })),
    [db.inventoryItems]
  );

  const dropdownItems = useMemo(() => {
    if (formCategory === 'Semua') return catalogItems;
    return catalogItems.filter((entry) => entry.itemType === formCategory);
  }, [catalogItems, formCategory]);

  const itemSelectOptions: SearchableSelectOption[] = useMemo(
    () =>
      dropdownItems.map(({ item, itemType }) => ({
        value: item.id,
        label: item.name,
        description: `${itemType} · ${item.location}`,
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
        keywords: `${itemType} ${item.location} ${item.unit}`,
      })),
    [dropdownItems]
  );

  const selectedEntry = useMemo(
    () => catalogItems.find((entry) => entry.item.id === selectedItemId),
    [catalogItems, selectedItemId]
  );
  const selectedItem = selectedEntry?.item;

  const filteredCatalog = useMemo(() => {
    return catalogItems.filter(({ item, itemType }) => {
      if (typeFilter !== 'Semua' && itemType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          itemType.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalogItems, typeFilter, searchQuery]);

  const qtyNum = Number(quantity);
  const isQtyInvalid =
    !Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isInteger(qtyNum);
  const isSelectedEmpty = Boolean(selectedItem && selectedItem.currentStock <= 0);
  const isQtyExceedingStock = Boolean(
    selectedItem &&
      selectedItem.currentStock > 0 &&
      Number.isFinite(qtyNum) &&
      qtyNum > selectedItem.currentStock
  );

  const isSubmitDisabled =
    submitting ||
    !selectedItem ||
    isSelectedEmpty ||
    isQtyInvalid ||
    isQtyExceedingStock;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!selectedItem || !selectedEntry) {
      setFormError('Silakan pilih barang dari daftar stok inventaris.');
      return;
    }

    if (selectedItem.currentStock <= 0) {
      setFormError(
        `Stok "${selectedItem.name}" saat ini habis. Tidak dapat diajukan.`
      );
      return;
    }

    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isInteger(qtyNum)) {
      setFormError('Jumlah permintaan harus berupa bilangan bulat lebih dari 0.');
      return;
    }

    if (qtyNum > selectedItem.currentStock) {
      setFormError(
        `Jumlah melebihi sisa stok tersedia (${selectedItem.currentStock} ${selectedItem.unit}).`
      );
      return;
    }

    if (!requesterName.trim() || !unitClass.trim() || !purpose.trim()) {
      setFormError('Seluruh kolom formulir permintaan barang wajib diisi.');
      return;
    }

    const cleanQty = Math.round(qtyNum);
    const snapshotInfo = {
      itemName: selectedItem.name,
      itemType: selectedEntry.itemType,
      quantity: cleanQty,
      unit: selectedItem.unit,
      requesterName: requesterName.trim(),
      unitClass: unitClass.trim(),
      purpose: purpose.trim(),
    };

    setSubmitting(true);
    try {
      await onCreateRequest({
        itemId: selectedItem.id,
        requestDate,
        requesterName: snapshotInfo.requesterName,
        unitClass: snapshotInfo.unitClass,
        quantity: cleanQty,
        purpose: snapshotInfo.purpose,
      });

      setSubmittedInfo(snapshotInfo);
      resetDraft({
        requestDate: getTodayISO(),
        requesterName: '',
        unitClass: '',
        formCategory: 'Semua',
        selectedItemId: '',
        quantity: '1',
        purpose: '',
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim permintaan barang.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetForNewRequest() {
    setSubmittedInfo(null);
    setFormError('');
    resetDraft({
      requestDate: getTodayISO(),
      requesterName: '',
      unitClass: '',
      formCategory: 'Semua',
      selectedItemId: '',
      quantity: '1',
      purpose: '',
    });
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Card */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
          Permintaan Barang Sarpras
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pilih barang langsung dari stok Inventaris Sarpras SMKN 3 Madiun
          (Listrik, Air, Bahan Kimia, dan Bahan Non-Kimia). Pengajuan langsung
          tercatat &ldquo;Berhasil&rdquo; dan otomatis mengurangi stok.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form OR Confirmation Card */}
        <div className="xl:col-span-5 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          {submittedInfo ? (
            <div className="py-4 text-center space-y-5 animate-slide-up">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-9 w-9" />
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-[#0F172A]">
                  Permintaan Barang Berhasil!
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Berhasil mengajukan permintaan barang! Permintaan Anda telah
                  tersimpan dengan status <strong>Berhasil</strong> dan stok
                  inventaris otomatis terbarui.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] p-4 text-left space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Barang Diminta</span>
                  <span className="font-bold text-[#0F172A] text-right">
                    {submittedInfo.itemName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Kategori</span>
                  <span className="font-semibold text-slate-700">
                    {submittedInfo.itemType}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Jumlah</span>
                  <span className="font-mono font-bold text-[#2563EB]">
                    {submittedInfo.quantity} {submittedInfo.unit}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Pemohon / Unit</span>
                  <span className="font-semibold text-slate-800 text-right">
                    {submittedInfo.requesterName} ({submittedInfo.unitClass})
                  </span>
                </div>
                <div className="pt-1 border-t border-slate-200">
                  <span className="text-slate-500 block">Peruntukan:</span>
                  <p className="mt-0.5 font-medium text-slate-700">
                    {submittedInfo.purpose}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleResetForNewRequest}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Ajukan Permintaan Lagi</span>
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50 transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Kembali ke Home</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Formulir Permintaan Barang
                  </h2>
                  <p className="text-xs text-slate-500">
                    Terhubung real-time dengan stok Inventaris Admin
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
                      htmlFor="req-date"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Tanggal Permintaan
                    </label>
                    <input
                      id="req-date"
                      type="date"
                      required
                      value={requestDate}
                      onChange={(e) => updateDraft({ requestDate: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-unit-class"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Unit / Kelas
                    </label>
                    <input
                      id="req-unit-class"
                      type="text"
                      required
                      value={unitClass}
                      onChange={(e) => updateDraft({ unitClass: e.target.value })}
                      placeholder="Contoh: Lab Kimia / XII TKR 2"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="req-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Pemohon
                  </label>
                  <input
                    id="req-name"
                    type="text"
                    required
                    value={requesterName}
                    onChange={(e) => updateDraft({ requesterName: e.target.value })}
                    placeholder="Nama lengkap guru / staf / penanggung jawab"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="req-category"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Kategori Inventaris
                  </label>
                  <SearchableSelect
                    id="req-category"
                    value={formCategory}
                    onChange={(val) => {
                      const nextCat = val as 'Semua' | RequestItemType;
                      const shouldClearItem =
                        nextCat !== 'Semua' &&
                        selectedEntry &&
                        selectedEntry.itemType !== nextCat;
                      updateDraft({
                        formCategory: nextCat,
                        ...(shouldClearItem ? { selectedItemId: '' } : {}),
                      });
                      setFormError('');
                    }}
                    options={CATEGORY_OPTIONS}
                    placeholder="Semua Kategori Inventaris"
                    searchPlaceholder="Cari kategori inventaris..."
                    emptyMessage="Data tidak ditemukan"
                  />
                </div>

                <div>
                  <label
                    htmlFor="req-stock-select"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Pilih Barang dari Stok Inventaris
                  </label>
                  <SearchableSelect
                    id="req-stock-select"
                    required
                    value={selectedItemId}
                    onChange={(val) => {
                      updateDraft({ selectedItemId: val });
                      setFormError('');
                    }}
                    options={itemSelectOptions}
                    placeholder="-- Pilih Barang Tersedia --"
                    searchPlaceholder="Ketik nama barang atau kategori..."
                    emptyMessage="Data tidak ditemukan"
                  />

                  {selectedItem && selectedEntry && (
                    <div
                      className={`mt-2 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${
                        selectedItem.currentStock <= 0
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-[#E0F2FE] text-[#0F172A] border border-[#BAE6FD]'
                      }`}
                    >
                      <span className="truncate">
                        {selectedEntry.itemType} · {selectedItem.location}
                      </span>
                      <span className="font-mono font-bold shrink-0">
                        {selectedItem.currentStock <= 0
                          ? 'Stok Habis (0)'
                          : `Sisa Stok: ${selectedItem.currentStock} ${selectedItem.unit}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="req-qty"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Jumlah Diminta
                    </label>
                    <input
                      id="req-qty"
                      type="number"
                      min={1}
                      max={selectedItem?.currentStock || undefined}
                      required
                      value={quantity}
                      onChange={(e) => updateDraft({ quantity: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-unit"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Satuan
                    </label>
                    <input
                      id="req-unit"
                      type="text"
                      readOnly
                      value={selectedItem?.unit || '-'}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    />
                  </div>
                </div>

                {isSelectedEmpty && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>
                      Stok barang yang dipilih sedang habis dan tidak dapat
                      diajukan.
                    </span>
                  </div>
                )}

                {isQtyExceedingStock && selectedItem && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs font-medium text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Jumlah permintaan ({qtyNum}) melebihi sisa stok tersedia (
                      {selectedItem.currentStock} {selectedItem.unit}).
                    </span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="req-purpose"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Peruntukan
                  </label>
                  <textarea
                    id="req-purpose"
                    rows={3}
                    required
                    value={purpose}
                    onChange={(e) => updateDraft({ purpose: e.target.value })}
                    placeholder="Jelaskan peruntukan dan alasan kebutuhan barang..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitDisabled}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Mengirim Permintaan...'
                      : 'Kirim Permintaan Barang'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>

        {/* Right: Real-Time Unified Inventory Catalog (No Visitor History Table) */}
        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#2563EB]">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Daftar Stok Inventaris Tersedia
                </h2>
                <p className="text-xs text-slate-500">
                  Klik barang dengan stok tersedia untuk mengisi formulir otomatis
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari barang inventaris..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto px-5 py-3 border-b border-slate-100 bg-slate-50/60">
            {FILTER_TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  typeFilter === t
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-[#0F172A]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="p-5">
            {filteredCatalog.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Belum ada data stok inventaris yang cocok dengan filter pencarian.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredCatalog.map(({ item, itemType }) => {
                  const outOfStock = item.currentStock <= 0;
                  const lowStock = item.currentStock > 0 && item.currentStock < 5;
                  const isSelected = selectedItemId === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={outOfStock || Boolean(submittedInfo)}
                      onClick={() => {
                        updateDraft({
                          formCategory: itemType,
                          selectedItemId: item.id,
                        });
                        setFormError('');
                      }}
                      className={`text-left rounded-xl border p-4 transition-all ${
                        outOfStock
                          ? 'border-slate-200 bg-slate-50/80 opacity-65 cursor-not-allowed'
                          : isSelected
                            ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                            : 'border-slate-200 bg-white hover:border-[#BAE6FD] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {itemType}
                          </span>
                          <h3 className="mt-1.5 text-sm font-bold text-[#0F172A] leading-snug">
                            {item.name}
                          </h3>
                        </div>

                        <span
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold font-mono tabular-nums ${
                            outOfStock
                              ? 'bg-rose-100 text-rose-700'
                              : lowStock
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#DCFCE7] text-[#15803D]'
                          }`}
                        >
                          {outOfStock
                            ? 'Stok Habis'
                            : `${item.currentStock} ${item.unit}`}
                        </span>
                      </div>

                      {item.location && (
                        <p className="mt-2 text-xs text-slate-500 truncate">
                          Lokasi: {item.location}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
