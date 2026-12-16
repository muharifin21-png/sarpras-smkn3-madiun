import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ShieldCheck,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  Zap,
  Droplets,
  FlaskConical,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import {
  auth,
  isEmailAllowedAdmin,
  isFirebaseConfigured,
  testFirestoreConnection,
} from './firebase';
import type {
  AdminSection,
  AdminUser,
  DamageStatus,
  InventoryCategory,
  InventoryItem,
  ItemRequest,
  PortalSection,
  PracticeMaterialCategory,
  RequestItemType,
  SarprasAsset,
  SarprasDatabase,
} from './types/sarpras';
import { EMPTY_DATABASE, sarprasService } from './services/sarprasService';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { LoginModal } from './components/ui/LoginModal';
import { VisitorHome } from './components/visitor/VisitorHome';
import { VisitorInventory } from './components/visitor/VisitorInventory';
import { VisitorLoans } from './components/visitor/VisitorLoans';
import { VisitorDamageReports } from './components/visitor/VisitorDamageReports';
import { VisitorRequests } from './components/visitor/VisitorRequests';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminInventoryTab } from './components/admin/AdminInventoryTab';
import { AdminLoansTab } from './components/admin/AdminLoansTab';
import { AdminDamageTab } from './components/admin/AdminDamageTab';
import { AdminRequestsTab } from './components/admin/AdminRequestsTab';

const VISITOR_NAV: Array<{ id: PortalSection; label: string }> = [
  { id: 'home', label: 'Beranda' },
  { id: 'inventaris', label: 'Inventaris' },
  { id: 'peminjaman', label: 'Peminjaman' },
  { id: 'kerusakan', label: 'Kerusakan' },
  { id: 'permintaan', label: 'Permintaan' },
];

const ADMIN_NAV: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'listrik', label: 'Instalasi Listrik', icon: Zap },
  { id: 'air', label: 'Instalasi Air', icon: Droplets },
  { id: 'bahan_praktik', label: 'Bahan Praktik', icon: FlaskConical },
  { id: 'peminjaman', label: 'Peminjaman Sarpras', icon: Handshake },
  { id: 'kerusakan', label: 'Laporan Kerusakan', icon: Wrench },
  { id: 'permintaan', label: 'Permintaan Barang', icon: ClipboardList },
];

export default function App() {
  const [db, setDb] = useState<SarprasDatabase>(EMPTY_DATABASE);
  const [mode, setMode] = useState<'visitor' | 'admin'>('visitor');
  const [portalSection, setPortalSection] = useState<PortalSection>('home');
  const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Boot connection check + real-time Firebase Auth & Firestore subscriptions
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    void testFirestoreConnection();

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (!user.email || !isEmailAllowedAdmin(user.email)) {
          await signOut(auth!);
          setAdminUser(null);
          setMode('visitor');
          pushToast(
            'error',
            'Akses Ditolak',
            'Akun Gmail Anda tidak terdaftar sebagai Admin Sarpras SMKN 3 Madiun.'
          );
        } else {
          setAdminUser({
            uid: user.uid,
            email: user.email,
            role: 'admin',
            displayName: user.displayName || 'Admin Sarpras',
            photoURL: user.photoURL || undefined,
          });
        }
      } else {
        setAdminUser(null);
      }
      setAuthReady(true);
    });

    const unsubFirestore = sarprasService.subscribeAll(
      (partial) => {
        setDb((prev) => ({
          ...prev,
          ...partial,
        }));
      },
      (errorMsg) => {
        pushToast('error', 'Gangguan Sinkronisasi Firestore', errorMsg);
      }
    );

    return () => {
      unsubAuth();
      unsubFirestore();
    };
  }, [pushToast]);

  // Auth Handlers
  function handleLoginSuccess(user: AdminUser) {
    setAdminUser(user);
    setLoginModalOpen(false);
    setMode('admin');
    setAdminSection('dashboard');
    pushToast('success', 'Login Berhasil', `Selamat datang, ${user.email}.`);
  }

  async function handleLogout() {
    if (auth) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut error
      }
    }
    setAdminUser(null);
    setMode('visitor');
    setPortalSection('home');
    pushToast('success', 'Berhasil Keluar', 'Anda kembali ke mode Pengunjung.');
  }

  // Visitor Handlers (100% Online Firestore)
  async function handlePickupSubmit(input: {
    itemId: string;
    pickupDate: string;
    picName: string;
    unitClass: string;
    quantity: number;
    notes?: string;
  }) {
    try {
      const record = await sarprasService.recordStockPickup(input);
      pushToast(
        'success',
        'Pengambilan Stok Tercatat',
        `${record.quantity} ${record.unit} ${record.itemName} diambil oleh ${record.picName}.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mengambil Stok',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
      throw err;
    }
  }

  async function handleCreateLoan(input: {
    assetId: string;
    loanDate: string;
    borrowerName: string;
    unitClass: string;
    quantity: number;
    phone: string;
    proofPhotoUrl: string;
  }) {
    try {
      const loan = await sarprasService.createLoan(input);
      pushToast(
        'success',
        'Peminjaman Sarpras Diajukan',
        `${loan.assetName} (${loan.quantity} unit) berstatus Proses Peminjaman.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mengajukan Peminjaman',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
      throw err;
    }
  }

  async function handleCreateDamageReport(input: {
    reportDate: string;
    reporterName: string;
    location: string;
    description: string;
    drivePhotoLink?: string;
    fallbackPhotoUrl?: string;
  }) {
    try {
      const report = await sarprasService.createDamageReport(input);
      pushToast(
        'success',
        'Laporan Kerusakan Terkirim',
        `Laporan lokasi ${report.location} telah masuk ke antrean Sarpras.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mengirim Laporan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
      throw err;
    }
  }

  async function handleCreateItemRequest(input: {
    requestDate: string;
    requesterName: string;
    unitClass: string;
    itemType: RequestItemType;
    itemName: string;
    quantity: number;
    unit: string;
    purpose: string;
  }) {
    try {
      const request = await sarprasService.createItemRequest(input);
      pushToast(
        'success',
        'Permintaan Barang Terkirim',
        `${request.itemName} (${request.quantity} ${request.unit}) berstatus Proses.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mengirim Permintaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
      throw err;
    }
  }

  // Admin Handlers
  async function handleRecordProcurement(input: {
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
  }) {
    try {
      const record = await sarprasService.recordProcurement(input);
      pushToast(
        'success',
        'Pengadaan Barang Tersimpan',
        `+${record.quantity} ${record.unit} ${record.itemName} ditambahkan ke stok.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Input Pengadaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleAddInventoryItem(input: {
    category: InventoryCategory;
    subCategory?: PracticeMaterialCategory;
    name: string;
    unit: string;
    initialStock: number;
    procurementDate: string;
    location: string;
  }) {
    try {
      await sarprasService.addInventoryItem(input);
      pushToast('success', 'Item Baru Ditambahkan', `${input.name} berhasil disimpan.`);
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menambah Barang',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleUpdateInventoryItem(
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
  ) {
    try {
      await sarprasService.updateInventoryItem(itemId, patch);
      pushToast('success', 'Data Barang Diperbarui');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memperbarui Barang',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteInventoryItem(itemId: string) {
    try {
      await sarprasService.deleteInventoryItem(itemId);
      pushToast('warning', 'Item Dihapus', 'Data barang telah dihapus dari master.');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Barang',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteUsage(usageId: string) {
    try {
      await sarprasService.deleteUsageRecord(usageId);
      pushToast('warning', 'Riwayat Dihapus', 'Catatan pengambilan telah dihapus.');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Riwayat',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleReleaseLoan(loanId: string, returnDate: string) {
    try {
      await sarprasService.releaseLoan(
        loanId,
        returnDate,
        adminUser?.email || 'Admin Sarpras'
      );
      pushToast(
        'success',
        'Peminjaman Di-Release (Sudah Kembali)',
        'Status diperbarui dan stok barang otomatis bertambah kembali.'
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Release Peminjaman',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteLoan(loanId: string) {
    try {
      await sarprasService.deleteLoanRecord(loanId);
      pushToast('warning', 'Data Peminjaman Dihapus');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Peminjaman',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleAddAsset(input: {
    code: string;
    name: string;
    totalStock: number;
    condition: 'Baik' | 'Perlu Perawatan';
    location: string;
  }) {
    try {
      await sarprasService.addSarprasAsset(input);
      pushToast('success', 'Aset Sarpras Ditambahkan', `${input.name} siap dipinjam.`);
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menambah Aset',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleUpdateAsset(
    assetId: string,
    patch: Partial<
      Pick<
        SarprasAsset,
        'code' | 'name' | 'condition' | 'totalStock' | 'availableStock' | 'location'
      >
    >
  ) {
    try {
      await sarprasService.updateSarprasAsset(assetId, patch);
      pushToast('success', 'Data Aset Diperbarui');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memperbarui Aset',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteAsset(assetId: string) {
    try {
      await sarprasService.deleteSarprasAsset(assetId);
      pushToast('warning', 'Aset Sarpras Dihapus');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Aset',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleUpdateDamageReport(
    reportId: string,
    patch: { status?: DamageStatus; adminNotes?: string }
  ) {
    try {
      await sarprasService.updateDamageReport(reportId, patch);
      pushToast('success', 'Laporan Kerusakan Diperbarui');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memperbarui Laporan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteDamageReport(reportId: string) {
    try {
      await sarprasService.deleteDamageReport(reportId);
      pushToast('warning', 'Laporan Kerusakan Dihapus');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Laporan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleReleaseRequest(requestId: string) {
    try {
      await sarprasService.releaseItemRequest(requestId);
      pushToast(
        'success',
        'Permintaan Barang Selesai',
        'Status permintaan telah diubah menjadi Selesai.'
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Release Permintaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleUpdateRequest(
    requestId: string,
    patch: Partial<
      Pick<
        ItemRequest,
        'itemName' | 'itemType' | 'quantity' | 'unit' | 'purpose' | 'unitClass' | 'status'
      >
    >
  ) {
    try {
      await sarprasService.updateItemRequest(requestId, patch);
      pushToast('success', 'Data Permintaan Diperbarui');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memperbarui Permintaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteRequest(requestId: string) {
    try {
      await sarprasService.deleteItemRequest(requestId);
      pushToast('warning', 'Permintaan Barang Dihapus');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Permintaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleSeedInitialData() {
    try {
      const count = await sarprasService.seedInitialData();
      pushToast(
        'success',
        'Data Contoh Awal Berhasil Diisi',
        `${count} dokumen contoh SMKN 3 Madiun telah ditambahkan ke Firestore.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mengisi Data Contoh',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  const isAuthenticated = Boolean(authReady && adminUser);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#172554]/20 bg-[#1E3A8A] text-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 h-16">
          <button
            type="button"
            onClick={() => {
              setMode('visitor');
              setPortalSection('home');
              setMobileMenuOpen(false);
            }}
            className="text-left text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#BAE6FD] transition-colors"
          >
            SI-SARPRAS SMKN 3 MADIUN
          </button>

          {mode === 'visitor' ? (
            <nav
              aria-label="Navigasi Pengunjung"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-blue-100"
            >
              {VISITOR_NAV.map((item) => {
                const active = portalSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPortalSection(item.id)}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                      active
                        ? 'border-[#BAE6FD] text-white font-semibold'
                        : 'border-transparent hover:text-white hover:border-blue-300/60'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Navigasi Cepat"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-blue-100"
            >
              <button
                type="button"
                onClick={() => setMode('visitor')}
                className="inline-flex items-center gap-1.5 py-1 text-blue-100 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Portal Pengunjung</span>
              </button>
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              mode === 'admin' ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar Admin</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('admin')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#BAE6FD] px-3.5 py-2 text-xs font-bold text-[#1E3A8A] hover:bg-white transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Panel Admin</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#1E3A8A] hover:bg-[#E0F2FE] transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Login Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden rounded-lg p-2 text-blue-100 hover:bg-white/10 hover:text-white"
              aria-label="Buka menu navigasi"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/15 bg-[#172554] px-4 py-3 space-y-1">
            {mode === 'visitor'
              ? VISITOR_NAV.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPortalSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`block w-full text-left rounded-lg px-3 py-2 text-sm font-medium ${
                      portalSection === item.id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))
              : ADMIN_NAV.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAdminSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`block w-full text-left rounded-lg px-3 py-2 text-sm font-medium ${
                      adminSection === item.id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            {mode === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setMode('visitor');
                  setMobileMenuOpen(false);
                }}
                className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-[#BAE6FD] hover:bg-white/10"
              >
                Lihat Portal Pengunjung
              </button>
            )}
          </div>
        )}
      </header>

      {/* Firebase Env Notice Banner if not yet configured */}
      {!isFirebaseConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="mx-auto max-w-7xl flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <p>
              <strong>Konfigurasi Firebase Belum Terpasang:</strong> Lengkapi variabel{' '}
              <code className="font-mono font-semibold">VITE_FIREBASE_*</code> dan{' '}
              <code className="font-mono font-semibold">VITE_ADMIN_EMAILS</code> di file{' '}
              <code className="font-mono">.env</code> lokal atau Environment Variables
              Vercel untuk mengaktifkan sinkronisasi online.
            </p>
          </div>
        </div>
      )}

      {/* Main Content */}
      {mode === 'visitor' || !isAuthenticated ? (
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
          {portalSection === 'home' && (
            <VisitorHome db={db} onNavigate={setPortalSection} />
          )}
          {portalSection === 'inventaris' && (
            <VisitorInventory db={db} onPickupSubmit={handlePickupSubmit} />
          )}
          {portalSection === 'peminjaman' && (
            <VisitorLoans db={db} onCreateLoan={handleCreateLoan} />
          )}
          {portalSection === 'kerusakan' && (
            <VisitorDamageReports
              db={db}
              onCreateReport={handleCreateDamageReport}
            />
          )}
          {portalSection === 'permintaan' && (
            <VisitorRequests db={db} onCreateRequest={handleCreateItemRequest} />
          )}
        </main>
      ) : (
        <div className="flex-1 mx-auto w-full max-w-[1440px] flex flex-col lg:flex-row">
          <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white p-4">
            <div className="mb-4 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/50 px-3.5 py-3">
              <p className="text-xs font-bold text-[#1E3A8A] truncate">
                {adminUser?.displayName}
              </p>
              <p className="text-[11px] text-slate-600 font-mono truncate">
                {adminUser?.email}
              </p>
            </div>
            <nav aria-label="Menu Admin" className="space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = adminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminSection(item.id)}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-slate-700 hover:bg-[#E0F2FE] hover:text-[#1E3A8A]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="lg:hidden border-b border-slate-200 bg-white px-4 py-2.5 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {ADMIN_NAV.map((item) => {
                const active = adminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminSection(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-[#E0F2FE]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
            {adminSection === 'dashboard' && (
              <AdminDashboard
                db={db}
                onNavigateTab={setAdminSection}
                onSeedInitialData={handleSeedInitialData}
              />
            )}
            {adminSection === 'listrik' && (
              <AdminInventoryTab
                category="listrik"
                db={db}
                onRecordProcurement={handleRecordProcurement}
                onAddItem={handleAddInventoryItem}
                onUpdateItem={handleUpdateInventoryItem}
                onDeleteItem={handleDeleteInventoryItem}
                onDeleteUsage={handleDeleteUsage}
              />
            )}
            {adminSection === 'air' && (
              <AdminInventoryTab
                category="air"
                db={db}
                onRecordProcurement={handleRecordProcurement}
                onAddItem={handleAddInventoryItem}
                onUpdateItem={handleUpdateInventoryItem}
                onDeleteItem={handleDeleteInventoryItem}
                onDeleteUsage={handleDeleteUsage}
              />
            )}
            {adminSection === 'bahan_praktik' && (
              <AdminInventoryTab
                category="bahan_praktik"
                db={db}
                onRecordProcurement={handleRecordProcurement}
                onAddItem={handleAddInventoryItem}
                onUpdateItem={handleUpdateInventoryItem}
                onDeleteItem={handleDeleteInventoryItem}
                onDeleteUsage={handleDeleteUsage}
              />
            )}
            {adminSection === 'peminjaman' && (
              <AdminLoansTab
                db={db}
                onReleaseLoan={handleReleaseLoan}
                onDeleteLoan={handleDeleteLoan}
                onAddAsset={handleAddAsset}
                onUpdateAsset={handleUpdateAsset}
                onDeleteAsset={handleDeleteAsset}
              />
            )}
            {adminSection === 'kerusakan' && (
              <AdminDamageTab
                db={db}
                onUpdateReport={handleUpdateDamageReport}
                onDeleteReport={handleDeleteDamageReport}
              />
            )}
            {adminSection === 'permintaan' && (
              <AdminRequestsTab
                db={db}
                onReleaseRequest={handleReleaseRequest}
                onUpdateRequest={handleUpdateRequest}
                onDeleteRequest={handleDeleteRequest}
              />
            )}
          </main>
        </div>
      )}

      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6 text-center sm:text-left">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-medium text-slate-600">
            SI-SARPRAS SMKN 3 MADIUN — Sistem Manajemen Inventaris, Peminjaman &amp;
            Pemeliharaan Sarana Prasarana
          </p>
          <p>&copy; {new Date().getFullYear()} Unit Sarana &amp; Prasarana SMKN 3 Madiun</p>
        </div>
      </footer>

      <LoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
