import { useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Search,
} from 'lucide-react';
import type {
  RequestItemType,
  RequestStatus,
  SarprasDatabase,
} from '../../types/sarpras';
import { formatDateID, getTodayISO } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

interface VisitorRequestsProps {
  db: SarprasDatabase;
  onCreateRequest: (input: {
    requestDate: string;
    requesterName: string;
    unitClass: string;
    itemType: RequestItemType;
    itemName: string;
    quantity: number;
    unit: string;
    purpose: string;
  }) => Promise<void>;
}

const ITEM_TYPES: RequestItemType[] = [
  'Listrik',
  'Air',
  'Bahan Kimia',
  'Bahan Non-Kimia',
  'Sarpras Lainnya',
];

export function VisitorRequests({ db, onCreateRequest }: VisitorRequestsProps) {
  const [requestDate, setRequestDate] = useState(getTodayISO());
  const [requesterName, setRequesterName] = useState('');
  const [unitClass, setUnitClass] = useState('');
  const [itemType, setItemType] = useState<RequestItemType>('Listrik');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('Pcs');
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | RequestStatus>('Semua');

  const filteredRequests = useMemo(() => {
    return db.itemRequests.filter((req) => {
      if (statusFilter !== 'Semua' && req.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          req.itemName.toLowerCase().includes(q) ||
          req.requesterName.toLowerCase().includes(q) ||
          req.unitClass.toLowerCase().includes(q) ||
          req.itemType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.itemRequests, statusFilter, searchQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Jumlah permintaan harus lebih dari 0.');
      return;
    }

    if (
      !requesterName.trim() ||
      !unitClass.trim() ||
      !itemName.trim() ||
      !purpose.trim()
    ) {
      setFormError('Seluruh kolom formulir permintaan barang wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateRequest({
        requestDate,
        requesterName: requesterName.trim(),
        unitClass: unitClass.trim(),
        itemType,
        itemName: itemName.trim(),
        quantity: qtyNum,
        unit: unit.trim() || 'Pcs',
        purpose: purpose.trim(),
      });

      setItemName('');
      setQuantity('1');
      setPurpose('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim permintaan barang.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
          Permintaan Pengadaan Barang
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ajukan kebutuhan barang atau bahan praktik untuk unit, bengkel, laboratorium,
          maupun ruang kelas. Pengajuan baru otomatis berstatus <strong>Proses</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <div className="xl:col-span-5 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Formulir Permintaan Barang
              </h2>
              <p className="text-xs text-slate-500">
                Status awal: Proses (Badge Kuning)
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
                  onChange={(e) => setRequestDate(e.target.value)}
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
                  onChange={(e) => setUnitClass(e.target.value)}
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
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Nama lengkap guru / staf / penanggung jawab"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div>
              <label
                htmlFor="req-type"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Jenis Barang
              </label>
              <select
                id="req-type"
                value={itemType}
                onChange={(e) => setItemType(e.target.value as RequestItemType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              >
                {ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-item-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Barang
              </label>
              <input
                id="req-item-name"
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Nama spesifik barang / bahan yang diajukan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="req-qty"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Jumlah
                </label>
                <input
                  id="req-qty"
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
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
                <select
                  id="req-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                >
                  {['Pcs', 'Unit', 'Roll', 'Meter', 'Liter', 'Kg', 'Pack', 'Botol', 'Set'].map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="req-purpose"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Fungsi / Kegunaan
              </label>
              <textarea
                id="req-purpose"
                rows={3}
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Jelaskan fungsi dan alasan kebutuhan barang..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {submitting ? 'Mengirim Permintaan...' : 'Kirim Permintaan Barang'}
              </span>
            </button>
          </form>
        </div>

        {/* List */}
        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-[#0F172A]">
              Daftar Pengajuan Permintaan Barang
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['Semua', 'Proses', 'Selesai'] as const).map((st) => (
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
                ))}
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari pengajuan..."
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
                  <th className="py-3 px-4">Pemohon &amp; Unit</th>
                  <th className="py-3 px-4">Barang &amp; Jenis</th>
                  <th className="py-3 px-4 text-right">Jumlah</th>
                  <th className="py-3 px-4">Fungsi</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada pengajuan permintaan barang.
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
                        <div className="text-xs text-slate-500">{req.unitClass}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{req.itemName}</div>
                        <div className="text-xs text-[#0F172A] font-medium">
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
                        <StatusBadge status={req.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
