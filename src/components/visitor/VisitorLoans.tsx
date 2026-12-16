import { useMemo, useRef, useState } from 'react';
import {
  Handshake,
  Search,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Image as ImageIcon,
  X,
  Info,
  Loader2,
} from 'lucide-react';
import type { SarprasAsset, SarprasDatabase } from '../../types/sarpras';
import {
  compressImageToBase64,
  formatDateID,
  getTodayISO,
} from '../../utils/formatters';
import { LowStockBadge, StatusBadge } from '../ui/StatusBadge';
import { PhotoModal } from '../ui/PhotoModal';

interface VisitorLoansProps {
  db: SarprasDatabase;
  onCreateLoan: (input: {
    assetId: string;
    loanDate: string;
    borrowerName: string;
    unitClass: string;
    quantity: number;
    phone: string;
    proofPhotoUrl: string;
  }) => Promise<void>;
}

export function VisitorLoans({ db, onCreateLoan }: VisitorLoansProps) {
  const [assetSearch, setAssetSearch] = useState('');
  const [loanSearch, setLoanSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Proses Peminjaman' | 'Sudah Kembali'
  >('Semua');

  // Form states
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [loanDate, setLoanDate] = useState(getTodayISO());
  const [borrowerName, setBorrowerName] = useState('');
  const [unitClass, setUnitClass] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [phone, setPhone] = useState('');
  const [proofPhotoBase64, setProofPhotoBase64] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [previewModal, setPreviewModal] = useState<{
    open: boolean;
    url: string | null;
    title: string;
    subtitle: string;
  }>({ open: false, url: null, title: '', subtitle: '' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredAssets = useMemo(() => {
    if (!assetSearch.trim()) return db.sarprasAssets;
    const q = assetSearch.toLowerCase();
    return db.sarprasAssets.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }, [db.sarprasAssets, assetSearch]);

  const selectedAsset: SarprasAsset | undefined = useMemo(
    () => db.sarprasAssets.find((a) => a.id === selectedAssetId),
    [db.sarprasAssets, selectedAssetId]
  );

  const filteredLoans = useMemo(() => {
    return db.loanRecords.filter((loan) => {
      if (statusFilter !== 'Semua' && loan.status !== statusFilter) return false;
      if (loanSearch.trim()) {
        const q = loanSearch.toLowerCase();
        return (
          loan.borrowerName.toLowerCase().includes(q) ||
          loan.assetName.toLowerCase().includes(q) ||
          loan.unitClass.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.loanRecords, statusFilter, loanSearch]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setPhotoProcessing(true);
    try {
      const base64 = await compressImageToBase64(file, 800, 0.6);
      setProofPhotoBase64(base64);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses foto bukti.'
      );
    } finally {
      setPhotoProcessing(false);
    }
  }

  function handleSelectAsset(asset: SarprasAsset) {
    setSelectedAssetId(asset.id);
    setQuantity('1');
    setFormError('');
    document
      .getElementById('form-peminjaman-sarpras')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!selectedAssetId || !selectedAsset) {
      setFormError('Pilih barang sarpras yang akan dipinjam.');
      return;
    }

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Jumlah pinjam harus lebih dari 0.');
      return;
    }

    if (qtyNum > selectedAsset.availableStock) {
      setFormError(
        `Stok tersedia ${selectedAsset.name} hanya ${selectedAsset.availableStock} unit.`
      );
      return;
    }

    if (!borrowerName.trim() || !unitClass.trim() || !phone.trim()) {
      setFormError('Nama peminjam, Unit/Kelas, dan Nomor HP/WhatsApp wajib diisi.');
      return;
    }

    if (!proofPhotoBase64) {
      setFormError(
        'Upload foto bukti peminjam memegang barang wajib dilampirkan.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onCreateLoan({
        assetId: selectedAsset.id,
        loanDate,
        borrowerName: borrowerName.trim(),
        unitClass: unitClass.trim(),
        quantity: qtyNum,
        phone: phone.trim(),
        proofPhotoUrl: proofPhotoBase64,
      });

      setBorrowerName('');
      setUnitClass('');
      setQuantity('1');
      setPhone('');
      setProofPhotoBase64('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data peminjaman ke Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const approxKb = proofPhotoBase64
    ? Math.round((proofPhotoBase64.length * 3) / 4 / 1024)
    : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
          Peminjaman Sarana &amp; Prasarana
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Lihat ketersediaan aset sarpras sekolah, isi formulir peminjaman, dan lampirkan
          foto bukti saat memegang barang. Foto otomatis dikompresi ringan dan tersimpan
          langsung di Firestore.
        </p>
      </div>

      {/* Catalog + Loan Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Katalog Barang Sarpras
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan total aset dan sisa stok yang siap dipinjam secara real-time.
              </p>
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Cari aset sarpras..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Barang Sarpras</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Sisa Bisa Dipinjam</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Tidak ada barang sarpras yang tersedia.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => (
                    <tr
                      key={asset.id}
                      className={`transition-colors ${
                        asset.id === selectedAssetId
                          ? 'bg-[#E0F2FE]/60'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{asset.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {asset.code} · Kondisi: {asset.condition}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {asset.location}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {asset.totalStock} Unit
                      </td>
                      <td className="py-3 px-4 text-right">
                        <LowStockBadge stock={asset.availableStock} unit="Unit" />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={asset.availableStock <= 0}
                          onClick={() => handleSelectAsset(asset)}
                          className="rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#2563EB] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          {asset.availableStock > 0 ? 'Pinjam' : 'Kosong'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Loan Form */}
        <div
          id="form-peminjaman-sarpras"
          className="xl:col-span-5 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6"
        >
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0F172A]">
              <Handshake className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Formulir Peminjaman Sarpras
              </h2>
              <p className="text-xs text-slate-500">
                Status awal otomatis: Proses Peminjaman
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
                  htmlFor="loan-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tanggal Pinjam
                </label>
                <input
                  id="loan-date"
                  type="date"
                  required
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label
                  htmlFor="loan-unit"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Unit / Kelas
                </label>
                <input
                  id="loan-unit"
                  type="text"
                  required
                  value={unitClass}
                  onChange={(e) => setUnitClass(e.target.value)}
                  placeholder="Contoh: XII TKJ 1 / OSIS"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="loan-borrower"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Peminjam
                </label>
                <input
                  id="loan-borrower"
                  type="text"
                  required
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="Nama lengkap peminjam"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label
                  htmlFor="loan-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="loan-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="loan-asset"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Barang
                </label>
                <select
                  id="loan-asset"
                  required
                  value={selectedAssetId}
                  onChange={(e) => {
                    setSelectedAssetId(e.target.value);
                    setFormError('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                >
                  <option value="">— Pilih Barang Sarpras —</option>
                  {db.sarprasAssets.map((a) => (
                    <option
                      key={a.id}
                      value={a.id}
                      disabled={a.availableStock <= 0}
                    >
                      {a.name} (Sisa: {a.availableStock})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="loan-qty"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Jumlah Pinjam
                </label>
                <input
                  id="loan-qty"
                  type="number"
                  min={1}
                  max={selectedAsset ? selectedAsset.availableStock : undefined}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Upload Foto Bukti (Foto Peminjam Memegang Barang)
              </label>

              {!proofPhotoBase64 ? (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#BAE6FD] bg-[#E0F2FE]/30 px-4 py-5 text-center hover:bg-[#E0F2FE]/60 transition-colors">
                  <Upload className="h-6 w-6 text-[#0F172A]" />
                  <span className="mt-2 text-xs font-semibold text-[#0F172A]">
                    {photoProcessing
                      ? 'Mengompresi foto...'
                      : 'Klik untuk pilih / ambil foto bukti'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-500">
                    Otomatis dikompresi ringan (~100–200KB) &amp; tersimpan di Firestore
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="relative rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex items-center gap-3">
                  <img
                    src={proofPhotoBase64}
                    alt="Pratinjau foto bukti peminjaman"
                    className="h-20 w-24 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800">
                      Foto Terkompresi Siap Dikirim (~{approxKb} KB)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Disimpan langsung sebagai Base64 ringan di dokumen Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setProofPhotoBase64('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    aria-label="Hapus foto bukti"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={photoProcessing || submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>
                {submitting
                  ? 'Menyimpan Peminjaman...'
                  : 'Ajukan Peminjaman Sarpras'}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Loans Status List */}
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Daftar Status Peminjaman Sarpras
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 inline-flex items-center gap-1">
              <Info className="h-3.5 w-3.5 text-[#0F172A]" />
              Pengunjung hanya dapat melihat status; konfirmasi pengembalian dilakukan
              oleh Admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['Semua', 'Proses Peminjaman', 'Sudah Kembali'] as const).map((st) => (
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

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={loanSearch}
                onChange={(e) => setLoanSearch(e.target.value)}
                placeholder="Cari peminjam / barang..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Tanggal Pinjam</th>
                <th className="py-3 px-4">Peminjam &amp; Unit</th>
                <th className="py-3 px-4">Barang</th>
                <th className="py-3 px-4 text-right">Jumlah</th>
                <th className="py-3 px-4">Foto Bukti</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Tgl Kembali</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada data peminjaman yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateID(loan.loanDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {loan.borrowerName}
                      </div>
                      <div className="text-xs text-slate-500">{loan.unitClass}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">
                      {loan.assetName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {loan.quantity}
                    </td>
                    <td className="py-3 px-4">
                      {loan.proofPhotoUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewModal({
                              open: true,
                              url: loan.proofPhotoUrl,
                              title: `Bukti Peminjaman — ${loan.assetName}`,
                              subtitle: `${loan.borrowerName} (${loan.unitClass})`,
                            })
                          }
                          className="group relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 p-1 hover:border-[#1E3A8A] transition-colors"
                        >
                          <img
                            src={loan.proofPhotoUrl}
                            alt={`Bukti ${loan.borrowerName}`}
                            referrerPolicy="no-referrer"
                            className="h-9 w-12 rounded object-cover"
                          />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <ImageIcon className="h-3.5 w-3.5" />
                          Arsip
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateID(loan.returnDate)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PhotoModal
        open={previewModal.open}
        imageUrl={previewModal.url}
        title={previewModal.title}
        subtitle={previewModal.subtitle}
        onClose={() =>
          setPreviewModal({ open: false, url: null, title: '', subtitle: '' })
        }
      />
    </div>
  );
}
