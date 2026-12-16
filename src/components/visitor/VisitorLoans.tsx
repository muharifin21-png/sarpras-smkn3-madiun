import { useMemo, useState } from 'react';
import {
  Handshake,
  Search,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  FolderUp,
  Link2,
} from 'lucide-react';
import { SCHOOL_DRIVE_LOAN_FOLDER_URL } from '../../data/seedData';
import type { SarprasAsset, SarprasDatabase } from '../../types/sarpras';
import {
  formatDateID,
  getTodayISO,
  sanitizeExternalUrl,
} from '../../utils/formatters';
import { useSessionDraft } from '../../hooks/useSessionDraft';
import { SearchableSelect, type SearchableSelectOption } from '../ui/SearchableSelect';
import { LowStockBadge, StatusBadge } from '../ui/StatusBadge';

interface VisitorLoansProps {
  db: SarprasDatabase;
  onCreateLoan: (input: {
    assetId: string;
    loanDate: string;
    borrowerName: string;
    unitClass: string;
    quantity: number;
    phone: string;
    proofPhotoUrl?: string;
  }) => Promise<void>;
}

export function VisitorLoans({ db, onCreateLoan }: VisitorLoansProps) {
  const [assetSearch, setAssetSearch] = useState('');
  const [loanSearch, setLoanSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Proses Peminjaman' | 'Sudah Kembali'
  >('Semua');

  // Form states (persisted in sessionStorage to guarantee zero data loss on auto-update reload)
  const {
    draft,
    updateDraft,
    resetDraft,
  } = useSessionDraft('si_sarpras_draft_visitor_loan', {
    selectedAssetId: '',
    loanDate: getTodayISO(),
    borrowerName: '',
    unitClass: '',
    quantity: '1',
    phone: '',
    proofDriveUrl: '',
  });
  const {
    selectedAssetId,
    loanDate,
    borrowerName,
    unitClass,
    quantity,
    phone,
    proofDriveUrl,
  } = draft;
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const assetOptions: SearchableSelectOption[] = useMemo(
    () =>
      db.sarprasAssets.map((a) => ({
        value: a.id,
        label: a.name,
        description: `${a.code} · ${a.location}`,
        badge: a.availableStock <= 0 ? 'Stok Habis' : `Sisa: ${a.availableStock} Unit`,
        badgeTone:
          a.availableStock <= 0
            ? 'danger'
            : a.availableStock < 5
              ? 'warning'
              : 'success',
        disabled: a.availableStock <= 0,
        keywords: `${a.code} ${a.location} ${a.condition}`,
      })),
    [db.sarprasAssets]
  );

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

  function handleSelectAsset(asset: SarprasAsset) {
    updateDraft({ selectedAssetId: asset.id, quantity: '1' });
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

    const rawDriveUrl = proofDriveUrl.trim();
    let validDriveUrl = '';
    if (rawDriveUrl) {
      const sanitized = sanitizeExternalUrl(rawDriveUrl);
      if (!sanitized) {
        setFormError(
          'Format Link Google Drive tidak valid. Gunakan link https://... atau kosongkan jika tidak melampirkan foto.'
        );
        return;
      }
      validDriveUrl = sanitized;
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
        proofPhotoUrl: validDriveUrl,
      });

      resetDraft({
        selectedAssetId: '',
        loanDate: getTodayISO(),
        borrowerName: '',
        unitClass: '',
        quantity: '1',
        phone: '',
        proofDriveUrl: '',
      });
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">
          Layanan Peminjaman Sarana &amp; Prasarana
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Lihat ketersediaan aset sarpras sekolah secara real-time, lalu isi formulir
          peminjaman. Lampiran foto bukti Google Drive bersifat opsional.
        </p>
      </div>

      {/* Catalog + Loan Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-[20px] bg-white shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Katalog Barang Sarpras
              </h3>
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
              <h3 className="text-base font-bold text-[#0F172A]">
                Formulir Peminjaman Sarpras
              </h3>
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
                  onChange={(e) => updateDraft({ loanDate: e.target.value })}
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
                  onChange={(e) => updateDraft({ unitClass: e.target.value })}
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
                  onChange={(e) => updateDraft({ borrowerName: e.target.value })}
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
                  onChange={(e) => updateDraft({ phone: e.target.value })}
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
                <SearchableSelect
                  id="loan-asset"
                  required
                  value={selectedAssetId}
                  onChange={(val) => {
                    updateDraft({ selectedAssetId: val });
                    setFormError('');
                  }}
                  options={assetOptions}
                  placeholder="— Pilih Barang Sarpras —"
                  searchPlaceholder="Ketik nama atau kode barang sarpras..."
                  emptyMessage="Data tidak ditemukan"
                />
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
                  onChange={(e) => updateDraft({ quantity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>
            </div>

            {/* Google Drive Proof Upload Guide + Optional Link Input */}
            <div className="rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/45 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                  <FolderUp className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">
                    Bukti Foto Peminjaman (Opsional via Google Drive)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Jika ingin melampirkan foto bukti memegang barang, unggah ke folder
                    Drive Sarpras lalu tempel link-nya di bawah ini (boleh dikosongkan).
                  </p>
                </div>
              </div>

              <a
                href={SCHOOL_DRIVE_LOAN_FOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#080D1E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E293B] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Buka Folder Google Drive (Opsional)</span>
              </a>

              <div>
                <label
                  htmlFor="loan-drive-url"
                  className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                >
                  Link Foto Bukti Peminjaman Google Drive{' '}
                  <span className="font-normal text-slate-500">(Opsional)</span>
                </label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="loan-drive-url"
                    type="url"
                    value={proofDriveUrl}
                    onChange={(e) => {
                      updateDraft({ proofDriveUrl: e.target.value });
                      if (formError) setFormError('');
                    }}
                    placeholder="https://drive.google.com/file/d/... (boleh dikosongkan)"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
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
            <h3 className="text-base font-bold text-[#0F172A]">
              Daftar Status Peminjaman Sarpras
            </h3>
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
                filteredLoans.map((loan) => {
                  const safeDrive = sanitizeExternalUrl(loan.proofPhotoUrl);
                  return (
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
                        {safeDrive ? (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD] whitespace-nowrap transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Lihat Foto</span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">Tidak ada foto</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={loan.status} />
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(loan.returnDate)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
