import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ShieldCheck,
  LogOut,
  LayoutDashboard,
  Zap,
  Droplets,
  FlaskConical,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowLeft,
  AlertTriangle,
  Package,
  Search,
  Bell,
  Home,
  History,
  Plus,
  X,
  UserCheck,
  Sparkles,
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
import { RecentActivityCard } from './components/charts/RecentActivityList';

const VISITOR_NAV: Array<{
  id: PortalSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventaris', label: 'Inventaris Barang', icon: Package },
  { id: 'peminjaman', label: 'Peminjaman Sarpras', icon: Handshake },
  { id: 'kerusakan', label: 'Laporan Kerusakan', icon: Wrench },
  { id: 'permintaan', label: 'Permintaan Barang', icon: ClipboardList },
];

const ADMIN_NAV: Array<{
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard Admin', icon: LayoutDashboard },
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
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [mobileQuickSheetOpen, setMobileQuickSheetOpen] = useState(false);
  const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);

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

  // Close header popovers on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        notifWrapRef.current &&
        !notifWrapRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
    setMobileHistoryOpen(false);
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
    setMobileHistoryOpen(false);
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
  const inAdminView = mode === 'admin' && isAuthenticated;

  // Dynamic Page Title
  const pageTitle = useMemo(() => {
    if (inAdminView) {
      const found = ADMIN_NAV.find((n) => n.id === adminSection);
      return found ? found.label : 'Dashboard Admin';
    }
    if (mobileHistoryOpen) return 'Riwayat Aktivitas';
    const found = VISITOR_NAV.find((n) => n.id === portalSection);
    return found ? found.label : 'Dashboard';
  }, [inAdminView, adminSection, portalSection, mobileHistoryOpen]);

  // Global Header Search Results
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];

    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      targetVisitor: PortalSection;
      targetAdmin: AdminSection;
    }> = [];

    for (const item of db.inventoryItems) {
      if (
        item.name.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      ) {
        results.push({
          id: `inv-${item.id}`,
          title: item.name,
          subtitle: `Stok: ${item.currentStock} ${item.unit} · ${item.location}`,
          tag: 'Inventaris',
          targetVisitor: 'inventaris',
          targetAdmin: item.category,
        });
      }
    }

    for (const loan of db.loanRecords) {
      if (
        loan.borrowerName.toLowerCase().includes(q) ||
        loan.assetName.toLowerCase().includes(q) ||
        loan.unitClass.toLowerCase().includes(q)
      ) {
        results.push({
          id: `loan-${loan.id}`,
          title: `${loan.assetName} — ${loan.borrowerName}`,
          subtitle: `${loan.unitClass} · ${loan.status}`,
          tag: 'Peminjaman',
          targetVisitor: 'peminjaman',
          targetAdmin: 'peminjaman',
        });
      }
    }

    for (const rep of db.damageReports) {
      if (
        rep.location.toLowerCase().includes(q) ||
        rep.description.toLowerCase().includes(q) ||
        rep.reporterName.toLowerCase().includes(q)
      ) {
        results.push({
          id: `dmg-${rep.id}`,
          title: `Kerusakan ${rep.location}`,
          subtitle: `${rep.reporterName} · ${rep.status}`,
          tag: 'Kerusakan',
          targetVisitor: 'kerusakan',
          targetAdmin: 'kerusakan',
        });
      }
    }

    return results.slice(0, 6);
  }, [globalSearch, db.inventoryItems, db.loanRecords, db.damageReports]);

  // Notification Bell Items
  const alertNotifications = useMemo(() => {
    const lowItems = db.inventoryItems.filter((i) => i.currentStock < 5);
    const pendingDmg = db.damageReports.filter((d) => d.status === 'Menunggu');
    const activeLoans = db.loanRecords.filter(
      (l) => l.status === 'Proses Peminjaman'
    );

    const list: Array<{
      id: string;
      title: string;
      desc: string;
      targetVisitor: PortalSection;
      targetAdmin: AdminSection;
    }> = [];

    if (lowItems.length > 0) {
      list.push({
        id: 'alert-low',
        title: `${lowItems.length} Barang Stok Menipis (< 5)`,
        desc: lowItems.slice(0, 2).map((i) => i.name).join(', '),
        targetVisitor: 'inventaris',
        targetAdmin: lowItems[0].category,
      });
    }
    if (pendingDmg.length > 0) {
      list.push({
        id: 'alert-dmg',
        title: `${pendingDmg.length} Laporan Kerusakan Menunggu`,
        desc: pendingDmg[0].location,
        targetVisitor: 'kerusakan',
        targetAdmin: 'kerusakan',
      });
    }
    if (activeLoans.length > 0) {
      list.push({
        id: 'alert-loan',
        title: `${activeLoans.length} Peminjaman Sedang Berlangsung`,
        desc: `${activeLoans[0].assetName} (${activeLoans[0].borrowerName})`,
        targetVisitor: 'peminjaman',
        targetAdmin: 'peminjaman',
      });
    }
    return list;
  }, [db.inventoryItems, db.damageReports, db.loanRecords]);

  function navigateToVisitorSection(section: PortalSection) {
    setMode('visitor');
    setMobileHistoryOpen(false);
    setPortalSection(section);
    setMobileQuickSheetOpen(false);
  }

  function navigateToAdminSection(section: AdminSection) {
    setMode('admin');
    setMobileHistoryOpen(false);
    setAdminSection(section);
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8FC] text-[#0F172A]">
      {/* ================= DESKTOP LEFT SIDEBAR (#080D1E) ================= */}
      <aside className="hidden md:flex w-[260px] shrink-0 flex-col justify-between bg-[#080D1E] text-white p-5 sticky top-0 h-screen overflow-y-auto">
        <div>
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => navigateToVisitorSection('home')}
            className="flex items-center gap-3 w-full text-left mb-8 group"
          >
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_rgba(59,130,246,0.4)]"
              style={{
                background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
              }}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                SI-SARPRAS
              </p>
              <p className="text-[11px] font-medium text-[#94A3B8] truncate">
                SMKN 3 Madiun
              </p>
            </div>
          </button>

          {/* Navigation Menu */}
          <p className="px-3 mb-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            {inAdminView ? 'Panel Admin' : 'Menu Layanan'}
          </p>

          <nav
            aria-label={inAdminView ? 'Navigasi Admin' : 'Navigasi Portal'}
            className="space-y-1.5"
          >
            {inAdminView ? (
              <>
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = adminSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToAdminSection(item.id)}
                      style={
                        active
                          ? {
                              background:
                                'linear-gradient(90deg, #3B82F6 0%, #2563EB 100%)',
                            }
                          : undefined
                      }
                      className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all whitespace-nowrap ${
                        active
                          ? 'text-white font-semibold shadow-[0_6px_18px_-2px_rgba(37,99,235,0.45)]'
                          : 'text-[#94A3B8] font-medium hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                <div className="pt-3 mt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => navigateToVisitorSection('home')}
                    className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                    <span>Portal Pengunjung</span>
                  </button>
                </div>
              </>
            ) : (
              VISITOR_NAV.map((item) => {
                const Icon = item.icon;
                const active = portalSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToVisitorSection(item.id)}
                    style={
                      active
                        ? {
                            background:
                              'linear-gradient(90deg, #3B82F6 0%, #2563EB 100%)',
                          }
                        : undefined
                    }
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all whitespace-nowrap ${
                      active
                        ? 'text-white font-semibold shadow-[0_6px_18px_-2px_rgba(37,99,235,0.45)]'
                        : 'text-[#94A3B8] font-medium hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })
            )}
          </nav>
        </div>

        {/* Bottom Dark Status Card (#131B31) */}
        <div className="mt-6 rounded-2xl bg-[#131B31] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300">
              {isAuthenticated ? (
                <UserCheck className="h-4 w-4 text-emerald-400" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-blue-300" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {isAuthenticated ? 'Admin Terverifikasi' : 'Mode Pengunjung'}
              </p>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {isAuthenticated
                  ? adminUser?.email
                  : 'Akses langsung tanpa login'}
              </p>
            </div>
          </div>

          {isAuthenticated ? (
            inAdminView ? (
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  background:
                    'linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)',
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateToAdminSection('dashboard')}
                style={{
                  background:
                    'linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)',
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Buka Panel Admin</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              style={{
                background: 'linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)',
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Login Admin (Gmail)</span>
            </button>
          )}
        </div>
      </aside>

      {/* ================= MAIN WORKSPACE ================= */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Header */}
        <header className="hidden md:flex items-center justify-between gap-6 px-6 lg:px-8 pt-6 pb-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {pageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Selamat datang di SI-SARPRAS SMKN 3 Madiun 👋
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Pill Search Box */}
            <div ref={searchWrapRef} className="relative w-72 lg:w-80">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Cari barang, peminjam, atau laporan..."
                className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-xs text-[#0F172A] placeholder:text-slate-400 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
              />

              {searchOpen && globalSearch.trim() && (
                <div className="absolute right-0 mt-2 w-full rounded-2xl bg-white p-2 shadow-xl border border-slate-100 z-50 animate-slide-up">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-slate-400 text-center">
                      Tidak ada hasil untuk &ldquo;{globalSearch}&rdquo;.
                    </p>
                  ) : (
                    searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          if (inAdminView) {
                            navigateToAdminSection(res.targetAdmin);
                          } else {
                            navigateToVisitorSection(res.targetVisitor);
                          }
                          setSearchOpen(false);
                          setGlobalSearch('');
                        }}
                        className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F6F8FC] transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A] truncate">
                            {res.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {res.subtitle}
                          </p>
                        </div>
                        <span className="rounded-lg bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] shrink-0">
                          {res.tag}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div ref={notifWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifikasi Sarpras"
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:text-[#2563EB] transition-colors"
              >
                <Bell className="h-4.5 w-4.5" />
                {alertNotifications.length > 0 && (
                  <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#3B66F5] ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white p-4 shadow-xl border border-slate-100 z-50 animate-slide-up">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold text-[#0F172A]">
                      Notifikasi Sistem
                    </h3>
                    <span className="text-[11px] font-semibold text-[#2563EB]">
                      {alertNotifications.length} Info
                    </span>
                  </div>
                  {alertNotifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-3 text-center">
                      Semua stok dan layanan dalam kondisi aman.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {alertNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (inAdminView) {
                              navigateToAdminSection(n.targetAdmin);
                            } else {
                              navigateToVisitorSection(n.targetVisitor);
                            }
                            setNotifOpen(false);
                          }}
                          className="w-full text-left rounded-xl bg-[#F6F8FC] p-3 hover:bg-[#DBEAFE]/50 transition-colors"
                        >
                          <p className="text-xs font-bold text-[#0F172A]">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {n.desc}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Admin Profile / Login Chip */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() =>
                  inAdminView
                    ? navigateToVisitorSection('home')
                    : navigateToAdminSection('dashboard')
                }
                className="flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:bg-slate-50 transition-colors"
              >
                {adminUser?.photoURL ? (
                  <img
                    src={adminUser.photoURL}
                    alt={adminUser.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white">
                    A
                  </span>
                )}
                <span className="text-xs font-bold text-[#0F172A] max-w-[130px] truncate">
                  {inAdminView ? 'Portal Pengunjung' : adminUser?.displayName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:text-[#2563EB] transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                <span>Login Admin</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Top Header (< 768px) */}
        <header className="md:hidden sticky top-0 z-30 bg-[#F6F8FC]/90 backdrop-blur-md px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-bold text-[#0F172A] truncate">
                {inAdminView
                  ? `Admin · ${adminUser?.displayName || 'Sarpras'}`
                  : 'Hai, Warga SMKN 3 👋'}
              </p>
              <p className="text-xs text-slate-500">
                {inAdminView
                  ? 'Mode Kelola Sarpras Online'
                  : 'Selamat datang di SI-SARPRAS!'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileHistoryOpen(true);
                  setMode('visitor');
                }}
                aria-label="Notifikasi dan Riwayat"
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.06)]"
              >
                <Bell className="h-4.5 w-4.5" />
                {alertNotifications.length > 0 && (
                  <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#3B66F5]" />
                )}
              </button>

              {isAuthenticated ? (
                inAdminView ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-full bg-[#080D1E] px-3 py-2 text-xs font-semibold text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigateToAdminSection('dashboard')}
                    className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0F172A] shadow-[0_4px_16px_-2px_rgba(15,23,42,0.06)]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Admin Sub-Navigation Strip */}
          {inAdminView && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {ADMIN_NAV.map((item) => {
                const active = adminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminSection(item.id)}
                    style={
                      active
                        ? {
                            background:
                              'linear-gradient(90deg, #3B82F6 0%, #2563EB 100%)',
                          }
                        : undefined
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-white shadow-xs'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Firebase Env Notice Banner if not yet configured */}
        {!isFirebaseConfigured && (
          <div className="mx-4 md:mx-6 lg:mx-8 mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-xs">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <p>
                <strong>Konfigurasi Firebase Belum Terpasang:</strong> Lengkapi variabel{' '}
                <code className="font-mono font-semibold">VITE_FIREBASE_*</code> dan{' '}
                <code className="font-mono font-semibold">VITE_ADMIN_EMAILS</code> di
                file <code className="font-mono">.env</code> lokal atau Environment
                Variables Vercel untuk mengaktifkan sinkronisasi online.
              </p>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 px-4 md:px-6 lg:px-8 pt-2 pb-28 md:pb-8 max-w-[1440px] w-full mx-auto">
          {!inAdminView ? (
            mobileHistoryOpen ? (
              <div className="space-y-5 animate-fade-in">
                <RecentActivityCard
                  db={db}
                  limit={25}
                  title="Riwayat Lengkap Aktivitas Sarpras"
                  onRowClick={(kind) => {
                    if (kind === 'pickup') navigateToVisitorSection('inventaris');
                    else if (kind === 'loan') navigateToVisitorSection('peminjaman');
                    else if (kind === 'damage') navigateToVisitorSection('kerusakan');
                    else navigateToVisitorSection('permintaan');
                  }}
                />
              </div>
            ) : (
              <>
                {portalSection === 'home' && (
                  <VisitorHome db={db} onNavigate={navigateToVisitorSection} />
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
                  <VisitorRequests
                    db={db}
                    onCreateRequest={handleCreateItemRequest}
                  />
                )}
              </>
            )
          ) : (
            <>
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
            </>
          )}
        </main>
      </div>

      {/* ================= MOBILE QUICK FORM SHEET (+) ================= */}
      {mobileQuickSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setMobileQuickSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-[24px] bg-white p-5 pb-8 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Buat Layanan Cepat
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih formulir yang ingin langsung diisi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileQuickSheetOpen(false)}
                className="rounded-full bg-slate-100 p-2 text-slate-500"
                aria-label="Tutup menu cepat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => navigateToVisitorSection('inventaris')}
                className="flex items-center gap-3 rounded-2xl bg-[#F6F8FC] p-3.5 text-left active:scale-95 transition-transform"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                  <Package className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Ambil Stok</p>
                  <p className="text-[11px] text-slate-500">Listrik, Air, Bahan</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigateToVisitorSection('peminjaman')}
                className="flex items-center gap-3 rounded-2xl bg-[#F6F8FC] p-3.5 text-left active:scale-95 transition-transform"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0D9488]">
                  <Handshake className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Pinjam Aset</p>
                  <p className="text-[11px] text-slate-500">LCD, Audio, dll</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigateToVisitorSection('kerusakan')}
                className="flex items-center gap-3 rounded-2xl bg-[#F6F8FC] p-3.5 text-left active:scale-95 transition-transform"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
                  <Wrench className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Lapor Rusak</p>
                  <p className="text-[11px] text-slate-500">Foto &amp; Lokasi</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigateToVisitorSection('permintaan')}
                className="flex items-center gap-3 rounded-2xl bg-[#F6F8FC] p-3.5 text-left active:scale-95 transition-transform"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#4F46E5]">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Minta Barang</p>
                  <p className="text-[11px] text-slate-500">Pengadaan Baru</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MOBILE BOTTOM NAVIGATION (< 768px) ================= */}
      <nav
        aria-label="Navigasi Bawah"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-100 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] px-3 pb-2 pt-1.5"
      >
        <div className="grid grid-cols-5 items-center">
          <button
            type="button"
            onClick={() => navigateToVisitorSection('home')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition-colors ${
              !inAdminView && !mobileHistoryOpen && portalSection === 'home'
                ? 'text-[#2563EB]'
                : 'text-slate-400'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToVisitorSection('inventaris')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition-colors ${
              !inAdminView &&
              !mobileHistoryOpen &&
              portalSection === 'inventaris'
                ? 'text-[#2563EB]'
                : 'text-slate-400'
            }`}
          >
            <Package className="h-5 w-5" />
            <span>Inventaris</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setMobileQuickSheetOpen((prev) => !prev)}
              aria-label="Aksi cepat form sarpras"
              className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-[#3B66F5] text-white shadow-[0_8px_20px_rgba(59,102,245,0.45)] active:scale-95 transition-transform"
            >
              <Plus
                className={`h-6 w-6 transition-transform ${
                  mobileQuickSheetOpen ? 'rotate-45' : ''
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMode('visitor');
              setMobileHistoryOpen(true);
            }}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition-colors ${
              !inAdminView && mobileHistoryOpen
                ? 'text-[#2563EB]'
                : 'text-slate-400'
            }`}
          >
            <History className="h-5 w-5" />
            <span>Riwayat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isAuthenticated) {
                navigateToAdminSection('dashboard');
              } else {
                setLoginModalOpen(true);
              }
            }}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition-colors ${
              inAdminView ? 'text-[#2563EB]' : 'text-slate-400'
            }`}
          >
            <ShieldCheck className="h-5 w-5" />
            <span>Admin</span>
          </button>
        </div>
      </nav>

      <LoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
