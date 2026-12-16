import { useMemo, useState } from 'react';
import {
  Zap,
  Droplets,
  FlaskConical,
  Search,
  PackageMinus,
  CheckCircle2,
  AlertTriangle,
  History,
} from 'lucide-react';
import type {
  InventoryCategory,
  InventoryItem,
  PracticeMaterialCategory,
  SarprasDatabase,
} from '../../types/sarpras';
import { formatDateID, getTodayISO } from '../../utils/formatters';
import { LowStockBadge } from '../ui/StatusBadge';

interface VisitorInventoryProps {
  db: SarprasDatabase;
  onPickupSubmit: (input: {
    itemId: string;
    pickupDate: string;
    picName: string;
    unitClass: string;
    quantity: number;
    notes?: string;
  }) => Promise<void>;
}

export function VisitorInventory({ db, onPickupSubmit }: VisitorInventoryProps) {
  const [activeCategory, setActiveCategory] = useState<InventoryCategory>('listrik');
  const [practiceFilter, setPracticeFilter] = useState<'Semua' | PracticeMaterialCategory>(
    'Semua'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Form states
  const [selectedItemId, setSelectedItemId] = useState('');
  const [pickupDate, setPickupDate] = useState(getTodayISO());
  const [picName, setPicName] = useState('');
  const [unitClass, setUnitClass] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const categoryItems = useMemo(() => {
    return db.inventoryItems.filter((item) => {
      if (item.category !== activeCategory) return false;
      if (
        activeCategory === 'bahan_praktik' &&
        practiceFilter !== 'Semua' &&
        item.subCategory !== practiceFilter
      ) {
        return false;
      }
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
  }, [db.inventoryItems, activeCategory, practiceFilter, searchQuery]);

  const selectableItems = useMemo(() => {
    return db.inventoryItems.filter((item) => {
      if (item.category !== activeCategory) return false;
      if (
        activeCategory === 'bahan_praktik' &&
        practiceFilter !== 'Semua' &&
        item.subCategory !== practiceFilter
      ) {
        return false;
      }
      return true;
    });
  }, [db.inventoryItems, activeCategory, practiceFilter]);

  const selectedItem: InventoryItem | undefined = useMemo(
    () => db.inventoryItems.find((i) => i.id === selectedItemId),
    [db.inventoryItems, selectedItemId]
  );

  const recentUsage = useMemo(() => {
    return db.usageRecords
      .filter((u) => {
        if (u.category !== activeCategory) return false;
        if (
          activeCategory === 'bahan_praktik' &&
          practiceFilter !== 'Semua' &&
          u.subCategory !== practiceFilter
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 10);
  }, [db.usageRecords, activeCategory, practiceFilter]);

  function handleCategoryChange(cat: InventoryCategory) {
    setActiveCategory(cat);
    setSelectedItemId('');
    setFormError('');
  }

  function handleSelectFromTable(item: InventoryItem) {
    setSelectedItemId(item.id);
    setQuantity('1');
    setFormError('');
    const formEl = document.getElementById('form-pengambilan-stok');
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!selectedItemId || !selectedItem) {
      setFormError('Silakan pilih nama barang yang akan diambil.');
      return;
    }

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Jumlah ambil harus berupa angka lebih dari 0.');
      return;
    }

    if (qtyNum > selectedItem.currentStock) {
      setFormError(
        `Jumlah ambil (${qtyNum}) melebihi sisa stok tersedia (${selectedItem.currentStock} ${selectedItem.unit}).`
      );
      return;
    }

    if (!picName.trim() || !unitClass.trim()) {
      setFormError('Nama penanggung jawab dan Unit/Kelas wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onPickupSubmit({
        itemId: selectedItem.id,
        pickupDate,
        picName: picName.trim(),
        unitClass: unitClass.trim(),
        quantity: qtyNum,
        notes: notes.trim() || undefined,
      });

      setQuantity('1');
      setNotes('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mencatat pengambilan stok.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const categoryTitle =
    activeCategory === 'listrik'
      ? 'Instalasi Listrik'
      : activeCategory === 'air'
        ? 'Instalasi Air'
        : 'Bahan Praktik';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Category Tabs */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              Inventaris Barang &amp; Pengambilan Stok
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Cek stok tersedia secara real-time dan isi formulir pengambilan barang. Stok
              otomatis berkurang setelah formulir dikirim.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => handleCategoryChange('listrik')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                activeCategory === 'listrik'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-[#E0F2FE] hover:text-[#0F172A]'
              }`}
            >
              <Zap className="h-4 w-4 shrink-0" />
              <span>Instalasi Listrik</span>
            </button>
            <button
              type="button"
              onClick={() => handleCategoryChange('air')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                activeCategory === 'air'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-[#E0F2FE] hover:text-[#0F172A]'
              }`}
            >
              <Droplets className="h-4 w-4 shrink-0" />
              <span>Instalasi Air</span>
            </button>
            <button
              type="button"
              onClick={() => handleCategoryChange('bahan_praktik')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                activeCategory === 'bahan_praktik'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-[#E0F2FE] hover:text-[#0F172A]'
              }`}
            >
              <FlaskConical className="h-4 w-4 shrink-0" />
              <span>Bahan Praktik</span>
            </button>
          </div>
        </div>

        {/* Sub-filter khusus Bahan Praktik: Bahan Kimia vs Bahan Non-Kimia */}
        {activeCategory === 'bahan_praktik' && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600">
              Klasifikasi Bahan Praktik:
            </p>
            <div className="flex items-center gap-1.5 rounded-lg bg-[#E0F2FE]/60 p-1">
              {(['Semua', 'Bahan Kimia', 'Bahan Non-Kimia'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setPracticeFilter(sub);
                    setSelectedItemId('');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    practiceFilter === sub
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#0F172A] hover:bg-[#BAE6FD]/60'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Stock Table + Pickup Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Real-time Stock Table */}
        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Daftar Stok {categoryTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik tombol &ldquo;Pilih Ambil&rdquo; untuk langsung mengisi formulir.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari barang atau lokasi..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Barang</th>
                  {activeCategory === 'bahan_praktik' && (
                    <th className="py-3 px-4">Kategori</th>
                  )}
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-right">Sisa Stok</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {categoryItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeCategory === 'bahan_praktik' ? 5 : 4}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      Tidak ada data barang yang sesuai pencarian.
                    </td>
                  </tr>
                ) : (
                  categoryItems.map((item) => {
                    const isLow = item.currentStock < 5;
                    const isSelected = item.id === selectedItemId;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#E0F2FE]/60'
                            : isLow
                              ? 'bg-rose-50/40 hover:bg-rose-50/70'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div>{item.name}</div>
                          <div className="text-xs text-slate-500">Satuan: {item.unit}</div>
                        </td>
                        {activeCategory === 'bahan_praktik' && (
                          <td className="py-3 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                            {item.subCategory === 'Bahan Kimia' ? (
                              <span className="inline-flex items-center rounded-md border border-[#BAE6FD] bg-[#E0F2FE] px-2 py-0.5 text-[#0F172A]">
                                Bahan Kimia
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-700">
                                Bahan Non-Kimia
                              </span>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {item.location}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <LowStockBadge stock={item.currentStock} unit={item.unit} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={item.currentStock <= 0}
                            onClick={() => handleSelectFromTable(item)}
                            className="rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#1E3A8A] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                          >
                            {item.currentStock > 0 ? 'Pilih Ambil' : 'Habis'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Pickup Form */}
        <div
          id="form-pengambilan-stok"
          className="xl:col-span-5 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6"
        >
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
              <PackageMinus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Formulir Pengambilan Barang
              </h2>
              <p className="text-xs text-slate-500">Kategori: {categoryTitle}</p>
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
                  htmlFor="pickup-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tanggal Ambil
                </label>
                <input
                  id="pickup-date"
                  type="date"
                  required
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label
                  htmlFor="pickup-unit-class"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Unit / Kelas
                </label>
                <input
                  id="pickup-unit-class"
                  type="text"
                  required
                  value={unitClass}
                  onChange={(e) => setUnitClass(e.target.value)}
                  placeholder="Contoh: XI Kimia 1 / Bengkel TKR"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pickup-pic"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Penanggung Jawab
              </label>
              <input
                id="pickup-pic"
                type="text"
                required
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Nama lengkap guru, teknisi, atau siswa"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <label
                htmlFor="pickup-item"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Barang
              </label>
              <select
                id="pickup-item"
                required
                value={selectedItemId}
                onChange={(e) => {
                  setSelectedItemId(e.target.value);
                  setFormError('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              >
                <option value="">— Pilih Barang —</option>
                {selectableItems.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.currentStock <= 0}
                  >
                    {item.name}
                    {item.subCategory ? ` [${item.subCategory}]` : ''} — Sisa:{' '}
                    {item.currentStock} {item.unit}
                  </option>
                ))}
              </select>
            </div>

            {selectedItem && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between ${
                  selectedItem.currentStock < 5
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-[#BAE6FD] bg-[#E0F2FE]/50 text-[#0F172A]'
                }`}
              >
                <span>
                  Stok tersedia: <strong>{selectedItem.currentStock}</strong>{' '}
                  {selectedItem.unit}
                </span>
                {selectedItem.subCategory && (
                  <span className="font-semibold">{selectedItem.subCategory}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="pickup-qty"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Jumlah Ambil {selectedItem ? `(${selectedItem.unit})` : ''}
                </label>
                <input
                  id="pickup-qty"
                  type="number"
                  min={1}
                  max={selectedItem ? selectedItem.currentStock : undefined}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label
                  htmlFor="pickup-notes"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Keperluan (Opsional)
                </label>
                <input
                  id="pickup-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Praktikum / Perbaikan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Menyimpan Transaksi...'
                  : 'Simpan Pengambilan & Kurangi Stok'}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Recent Usage History */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <History className="h-4 w-4 text-[#0F172A]" />
          <h3 className="text-sm font-bold text-[#0F172A]">
            Riwayat Pengambilan Terbaru ({categoryTitle})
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
                <th className="py-2.5 px-4">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {recentUsage.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Belum ada riwayat pengambilan untuk kategori ini.
                  </td>
                </tr>
              ) : (
                recentUsage.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateID(row.pickupDate)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {row.itemName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{row.picName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{row.unitClass}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                      {row.quantity} {row.unit}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{row.notes || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
