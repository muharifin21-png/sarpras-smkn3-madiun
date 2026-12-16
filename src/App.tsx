import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ShieldCheck,
  LogOut,
  LayoutDashboard,
  Zap,
  Droplets,
  FlaskConical,
  Atom,
  Handshake,
  Wrench,
  ClipboardList,
  ArrowLeft,
  AlertTriangle,
  Search,
  Bell,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import {
  auth,
  googleProvider,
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
  RequestStockItem,
  SarprasAsset,
  SarprasDatabase,
} from './types/sarpras';
import type { ParsedExcelStockRow } from './utils/excelImportExport';
import { EMPTY_DATABASE, sarprasService } from './services/sarprasService';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { LoginModal } from './components/ui/LoginModal';
import { ActivityStatusBadge } from './components/ui/ActivityStatusBadge';
import { VisitorHome } from './components/visitor/VisitorHome';
import { VisitorLoans } from './components/visitor/VisitorLoans';
import { VisitorDamageReports } from './components/visitor/VisitorDamageReports';
import { VisitorRequests } from './components/visitor/VisitorRequests';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  AdminInventoryTab,
  type InventorySectionMode,
} from './components/admin/AdminInventoryTab';
import { AdminLoansTab } from './components/admin/AdminLoansTab';
import { AdminDamageTab } from './components/admin/AdminDamageTab';
import { AdminRequestsTab } from './components/admin/AdminRequestsTab';

interface AdminNavItem {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'overview' | 'inventory' | 'services';
}

const ADMIN_NAV: AdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard Ringkasan',
    icon: LayoutDashboard,
    group: 'overview',
  },
  {
    id: 'listrik',
    label: 'Instalasi Listrik',
    icon: Zap,
    group: 'inventory',
  },
  {
    id: 'air',
    label: 'Instalasi Air',
    icon: Droplets,
    group: 'inventory',
  },
  {
    id: 'bahan_kimia',
    label: 'Bahan Kimia',
    icon: FlaskConical,
    group: 'inventory',
  },
  {
    id: 'bahan_non_kimia',
    label: 'Bahan Non-Kimia',
    icon: Atom,
    group: 'inventory',
  },
  {
    id: 'peminjaman',
    label: 'Peminjaman Sarpras',
    icon: Handshake,
    group: 'services',
  },
  {
    id: 'kerusakan',
    label: 'Laporan Kerusakan',
    icon: Wrench,
    group: 'services',
  },
  {
    id: 'permintaan',
    label: 'Permintaan Barang',
    icon: ClipboardList,
    group: 'services',
  },
];

const VISITOR_TITLES: Record<Exclude<PortalSection, 'home'>, string> = {
  peminjaman: 'Peminjaman Sarpras',
  kerusakan: 'Laporan Kerusakan',
  permintaan: 'Permintaan Barang',
};

export default function App() {
  const [db, setDb] = useState<SarprasDatabase>(EMPTY_DATABASE);
  const [mode, setMode] = useState<'visitor' | 'admin'>('visitor');
  const [portalSection, setPortalSection] = useState<PortalSection>('home');
  const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [directLoginLoading, setDirectLoginLoading] = useState(false);

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const lastAccessPingRef = useRef<number>(0);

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

  const pingAccessStatus = useCallback(
    (actor: 'Pengunjung' | 'Admin', action: string, force = false) => {
      const now = Date.now();
      if (!force && now - lastAccessPingRef.current < 15_000) return;
      lastAccessPingRef.current = now;
      void sarprasService.recordActivityStatus(actor, action);
    },
    []
  );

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

  // Boot connection check, Auth listener, and Public Firestore real-time subscriptions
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
          setPortalSection('home');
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
        setMode('visitor');
      }
      setAuthReady(true);
    });

    const unsubPublic = sarprasService.subscribePublicCollections(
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

    pingAccessStatus('Pengunjung', 'Membuka Portal SI-SARPRAS', true);

    return () => {
      unsubAuth();
      unsubPublic();
    };
  }, [pushToast, pingAccessStatus]);

  const isAuthenticated = Boolean(authReady && adminUser);
  const inAdminView = mode === 'admin' && isAuthenticated;

  // Admin-only Inventory Firestore Subscription (never exposed to visitors)
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated) {
      setDb((prev) => ({
        ...prev,
        inventoryItems: [],
        procurementRecords: [],
        usageRecords: [],
      }));
      return;
    }

    const unsubAdmin = sarprasService.subscribeAdminInventory(
      (partial) => {
        setDb((prev) => ({
          ...prev,
          ...partial,
        }));
      },
      (errorMsg) => {
        pushToast('error', 'Gagal Memuat Data Inventaris Admin', errorMsg);
      }
    );

    return () => unsubAdmin();
  }, [isAuthenticated, pushToast]);

  // Auth Handlers
  function handleLoginSuccess(user: AdminUser) {
    setAdminUser(user);
    setLoginModalOpen(false);
    setMode('admin');
    setAdminSection('dashboard');
    pingAccessStatus('Admin', `Admin masuk (${user.email})`, true);
    pushToast('success', 'Login Admin Berhasil', `Selamat datang, ${user.email}.`);
  }

  async function handleSelectAdminInventoryCard() {
    if (isAuthenticated) {
      setMode('admin');
      setAdminSection('dashboard');
      pingAccessStatus('Admin', 'Membuka Dashboard Admin');
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setLoginModalOpen(true);
      return;
    }

    setDirectLoginLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;

      if (!user.email || !isEmailAllowedAdmin(user.email)) {
        await signOut(auth);
        pushToast(
          'error',
          'Akses Ditolak',
          'Akun Gmail Anda tidak terdaftar sebagai Admin Sarpras SMKN 3 Madiun.'
        );
        return;
      }

      handleLoginSuccess({
        uid: user.uid,
        email: user.email,
        role: 'admin',
        displayName: user.displayName || 'Admin Sarpras',
        photoURL: user.photoURL || undefined,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setLoginModalOpen(true);
      } else if (code === 'auth/popup-closed-by-user') {
        pushToast(
          'warning',
          'Login Dibatalkan',
          'Jendela login Google ditutup sebelum selesai.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        pushToast(
          'error',
          'Domain Belum Terdaftar',
          'Tambahkan domain ini ke Authorized Domains di Firebase Authentication.'
        );
      } else {
        setLoginModalOpen(true);
      }
    } finally {
      setDirectLoginLoading(false);
    }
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
    setGlobalSearch('');
    setSearchOpen(false);
    setNotifOpen(false);
    pingAccessStatus('Pengunjung', 'Admin keluar ke Halaman Awal Portal', true);
    pushToast(
      'success',
      'Berhasil Keluar',
      'Anda telah kembali ke Halaman Awal Portal.'
    );
  }

  function navigateToVisitorSection(section: PortalSection) {
    setMode('visitor');
    setPortalSection(section);
    pingAccessStatus(
      'Pengunjung',
      section === 'home'
        ? 'Kembali ke Halaman Awal Portal'
        : `Mengakses ${VISITOR_TITLES[section]}`
    );
  }

  function navigateToAdminSection(section: AdminSection) {
    setMode('admin');
    setAdminSection(section);
    pingAccessStatus('Admin', `Membuka modul ${section}`);
  }

  // Visitor Handlers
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
    drivePhotoLink: string;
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
    stockId: string;
    requestDate: string;
    requesterName: string;
    unitClass: string;
    quantity: number;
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

  async function handleRecordStockPickup(input: {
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
        `${record.quantity} ${record.unit} ${record.itemName} dicatat atas nama ${record.picName}.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Mencatat Pengambilan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
      throw err;
    }
  }

  async function handleBulkImportInventory(
    target: InventorySectionMode,
    rows: ParsedExcelStockRow[]
  ) {
    try {
      const result = await sarprasService.bulkImportInventory(
        target,
        rows,
        db.inventoryItems
      );
      pushToast(
        'success',
        'Import Excel Berhasil',
        `Berhasil mengimpor ${rows.length} data barang dari Excel (${result.createdCount} baru, ${result.updatedCount} stok diperbarui).`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Import Excel',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleBulkImportAssets(rows: ParsedExcelStockRow[]) {
    try {
      const result = await sarprasService.bulkImportAssets(
        rows,
        db.sarprasAssets
      );
      pushToast(
        'success',
        'Import Aset Sarpras Berhasil',
        `Berhasil mengimpor ${rows.length} data aset dari Excel (${result.createdCount} baru, ${result.updatedCount} stok diperbarui).`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Import Excel Aset',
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
      pushToast(
        'success',
        'Item Baru Ditambahkan',
        `${input.name} berhasil disimpan.`
      );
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
      pushToast(
        'warning',
        'Item Dihapus',
        'Data barang telah dihapus dari master.'
      );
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
      pushToast(
        'warning',
        'Riwayat Dihapus',
        'Catatan pengambilan telah dihapus.'
      );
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
      pushToast(
        'success',
        'Aset Sarpras Ditambahkan',
        `${input.name} siap dipinjam.`
      );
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
        | 'code'
        | 'name'
        | 'condition'
        | 'totalStock'
        | 'availableStock'
        | 'location'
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
        | 'itemName'
        | 'itemType'
        | 'quantity'
        | 'unit'
        | 'purpose'
        | 'unitClass'
        | 'status'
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

  async function handleAddRequestStock(input: {
    name: string;
    itemType: RequestItemType;
    unit: string;
    initialStock: number;
    receivedDate: string;
    notes: string;
  }) {
    try {
      await sarprasService.addRequestStock(input);
      pushToast(
        'success',
        'Stok Permintaan Ditambahkan',
        `${input.name} berhasil ditambahkan ke Master Stok Permintaan Barang.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menambah Stok Permintaan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleRestockRequestStock(input: {
    stockId: string;
    quantity: number;
    receivedDate: string;
    notes?: string;
  }) {
    try {
      await sarprasService.restockRequestStock(input);
      pushToast(
        'success',
        'Stok Berhasil Ditambahkan',
        `+${input.quantity} unit berhasil ditambahkan ke stok.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menambah Stok',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleUpdateRequestStock(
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
  ) {
    try {
      await sarprasService.updateRequestStock(stockId, patch);
      pushToast('success', 'Master Stok Permintaan Diperbarui');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Memperbarui Stok',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleDeleteRequestStock(stockId: string) {
    try {
      await sarprasService.deleteRequestStock(stockId);
      pushToast('warning', 'Item Master Stok Dihapus');
    } catch (err) {
      pushToast(
        'error',
        'Gagal Menghapus Stok',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleBulkImportRequestStocks(rows: ParsedExcelStockRow[]) {
    try {
      const result = await sarprasService.bulkImportRequestStocks(
        rows,
        db.requestStocks
      );
      pushToast(
        'success',
        'Import Excel Berhasil',
        `Berhasil mengimpor ${rows.length} data barang dari Excel (${result.createdCount} baru, ${result.updatedCount} stok diperbarui).`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal Import Excel Stok Permintaan',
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

  const adminPageTitle = useMemo(() => {
    const found = ADMIN_NAV.find((n) => n.id === adminSection);
    return found ? found.label : 'Dashboard Ringkasan';
  }, [adminSection]);

  // Admin Global Header Search Results
  const searchResults = useMemo(() => {
    if (!inAdminView) return [];
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];

    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      targetAdmin: AdminSection;
    }> = [];

    for (const item of db.inventoryItems) {
      if (
        item.name.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      ) {
        const targetAdmin: AdminSection =
          item.category === 'listrik'
            ? 'listrik'
            : item.category === 'air'
              ? 'air'
              : item.subCategory === 'Bahan Kimia'
                ? 'bahan_kimia'
                : 'bahan_non_kimia';

        results.push({
          id: `inv-${item.id}`,
          title: item.name,
          subtitle: `Stok: ${item.currentStock} ${item.unit} · ${item.location}`,
          tag: 'Inventaris',
          targetAdmin,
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
          targetAdmin: 'kerusakan',
        });
      }
    }

    return results.slice(0, 6);
  }, [
    inAdminView,
    globalSearch,
    db.inventoryItems,
    db.loanRecords,
    db.damageReports,
  ]);

  // Admin Notification Bell Items
  const alertNotifications = useMemo(() => {
    if (!inAdminView) return [];
    const lowItems = db.inventoryItems.filter((i) => i.currentStock < 5);
    const pendingDmg = db.damageReports.filter((d) => d.status === 'Menunggu');
    const activeLoans = db.loanRecords.filter(
      (l) => l.status === 'Proses Peminjaman'
    );

    const list: Array<{
      id: string;
      title: string;
      desc: string;
      targetAdmin: AdminSection;
    }> = [];

    if (lowItems.length > 0) {
      const first = lowItems[0];
      list.push({
        id: 'alert-low',
        title: `${lowItems.length} Barang Stok Menipis (< 5)`,
        desc: lowItems.slice(0, 2).map((i) => i.name).join(', '),
        targetAdmin:
          first.category === 'listrik'
            ? 'listrik'
            : first.category === 'air'
              ? 'air'
              : first.subCategory === 'Bahan Kimia'
                ? 'bahan_kimia'
                : 'bahan_non_kimia',
      });
    }
    if (pendingDmg.length > 0) {
      list.push({
        id: 'alert-dmg',
        title: `${pendingDmg.length} Laporan Kerusakan Menunggu`,
        desc: pendingDmg[0].location,
        targetAdmin: 'kerusakan',
      });
    }
    if (activeLoans.length > 0) {
      list.push({
        id: 'alert-loan',
        title: `${activeLoans.length} Peminjaman Sedang Berlangsung`,
        desc: `${activeLoans[0].assetName} (${activeLoans[0].borrowerName})`,
        targetAdmin: 'peminjaman',
      });
    }
    return list;
  }, [inAdminView, db.inventoryItems, db.damageReports, db.loanRecords]);

  // =========================================================================
  // VIEW 1 & 2: PORTAL AWAL (4 KOTAK) & HALAMAN PENGUNJUNG (TANPA SIDEBAR)
  // =========================================================================
  if (!inAdminView) {
    const isHome = portalSection === 'home';

    return (
      <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0F172A]">
        {/* Top Portal / Visitor Header */}
        <header className="sticky top-0 z-30 bg-[#F6F8FC]/90 backdrop-blur-md border-b border-slate-200/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Left Area: Brand on Home OR Back Button + Menu Title on Visitor Sub-Pages */}
            {isHome ? (
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_rgba(59,130,246,0.35)]"
                  style={{
                    background:
                      'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                  }}
                >
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-extrabold tracking-tight text-[#0F172A] truncate">
                    SI-SARPRAS SMKN 3 MADIUN
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    Inventaris, Peminjaman &amp; Pemeliharaan Sarpras
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigateToVisitorSection('home')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0F172A] shadow-[0_4px_16px_-2px_rgba(15,23,42,0.06)] border border-slate-200/80 hover:bg-[#E0F2FE] hover:border-[#BAE6FD] hover:text-[#1D4ED8] transition-colors shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Kembali ke Home</span>
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] truncate">
                    {VISITOR_TITLES[portalSection]}
                  </h1>
                </div>
              </div>
            )}

            {/* Right Area: Real-Time Activity Status Badge + Login Admin / Panel Admin */}
            <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
              <ActivityStatusBadge
                status={db.activityStatus}
                fallbackIso={db.lastUpdated}
              />

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigateToAdminSection('dashboard')}
                  className="inline-flex items-center gap-2 rounded-full bg-[#080D1E] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Buka Panel Admin</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0F172A] shadow-[0_4px_20px_-2px_rgba(15,23,42,0.05)] border border-slate-200/80 hover:text-[#2563EB] hover:border-[#BAE6FD] transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                  <span>Login Admin</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Firebase Env Notice Banner if not yet configured */}
        {!isFirebaseConfigured && (
          <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 mt-4">
            <div className="rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-xs border border-amber-200/80">
              <div className="flex items-start sm:items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
                <p>
                  <strong>Konfigurasi Firebase Belum Terpasang:</strong> Lengkapi
                  variabel{' '}
                  <code className="font-mono font-semibold">VITE_FIREBASE_*</code> dan{' '}
                  <code className="font-mono font-semibold">VITE_ADMIN_EMAILS</code> di
                  file <code className="font-mono">.env</code> lokal atau Environment
                  Variables Vercel untuk mengaktifkan sinkronisasi online.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main Full-Width Content (No Sidebar, No Cross-Menu Links) */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {portalSection === 'home' && (
            <VisitorHome
              isAuthenticated={isAuthenticated}
              adminLoginLoading={directLoginLoading}
              onSelectAdminInventory={handleSelectAdminInventoryCard}
              onNavigate={navigateToVisitorSection}
            />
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
              onBackHome={() => navigateToVisitorSection('home')}
            />
          )}
        </main>

        <LoginModal
          open={loginModalOpen}
          onClose={() => setLoginModalOpen(false)}
          onSuccess={handleLoginSuccess}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: DASHBOARD ADMIN (DEEP MIDNIGHT NAVY SIDEBAR #080D1E)
  // =========================================================================
  const overviewNav = ADMIN_NAV.filter((n) => n.group === 'overview');
  const inventoryNav = ADMIN_NAV.filter((n) => n.group === 'inventory');
  const servicesNav = ADMIN_NAV.filter((n) => n.group === 'services');

  const renderSidebarNavButton = (item: AdminNavItem) => {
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
                background: 'linear-gradient(90deg, #3B82F6 0%, #2563EB 100%)',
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
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8FC] text-[#0F172A]">
      {/* ================= ADMIN DESKTOP SIDEBAR (#080D1E) ================= */}
      <aside className="hidden md:flex w-[268px] shrink-0 flex-col justify-between bg-[#080D1E] text-white p-5 sticky top-0 h-screen overflow-y-auto">
        <div>
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => navigateToAdminSection('dashboard')}
            className="flex items-center gap-3 w-full text-left mb-7"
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
                Admin SMKN 3 Madiun
              </p>
            </div>
          </button>

          <nav aria-label="Navigasi Admin" className="space-y-5">
            <div className="space-y-1.5">
              {overviewNav.map(renderSidebarNavButton)}
            </div>

            <div>
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Inventaris Barang
              </p>
              <div className="space-y-1.5">
                {inventoryNav.map(renderSidebarNavButton)}
              </div>
            </div>

            <div>
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Layanan &amp; Monitoring
              </p>
              <div className="space-y-1.5">
                {servicesNav.map(renderSidebarNavButton)}
              </div>
            </div>
          </nav>
        </div>

        {/* Bottom Dark Status Card (#131B31) with Logout */}
        <div className="mt-6 rounded-2xl bg-[#131B31] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <UserCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                Admin Terverifikasi
              </p>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {adminUser?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            style={{
              background: 'linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)',
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout / Keluar</span>
          </button>
        </div>
      </aside>

      {/* ================= ADMIN MAIN WORKSPACE ================= */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Admin Top Header */}
        <header className="hidden md:flex flex-wrap items-center justify-between gap-4 px-6 lg:px-8 pt-6 pb-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {adminPageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Panel Kontrol Inventaris &amp; Sarpras SMKN 3 Madiun
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {/* Real-Time Status Indicator */}
            <ActivityStatusBadge
              status={db.activityStatus}
              fallbackIso={db.lastUpdated}
            />

            {/* Pill Search Box */}
            <div ref={searchWrapRef} className="relative w-60 lg:w-72">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Cari barang, peminjam, laporan..."
                className="w-full rounded-full bg-white py-2 pl-10 pr-4 text-xs text-[#0F172A] placeholder:text-slate-400 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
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
                          navigateToAdminSection(res.targetAdmin);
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
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:text-[#2563EB] transition-colors"
              >
                <Bell className="h-4 w-4" />
                {alertNotifications.length > 0 && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#3B66F5] ring-2 ring-white" />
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
                            navigateToAdminSection(n.targetAdmin);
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

            {/* Admin Profile + Logout */}
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar dan kembali ke Halaman Awal Portal"
              className="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.04)] hover:bg-rose-50 hover:text-rose-700 transition-colors"
            >
              {adminUser?.photoURL ? (
                <img
                  src={adminUser.photoURL}
                  alt={adminUser.displayName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
                  A
                </span>
              )}
              <span className="text-xs font-bold max-w-[110px] truncate">
                {adminUser?.displayName}
              </span>
              <LogOut className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        </header>

        {/* Mobile Admin Top Header (< 768px) */}
        <header className="md:hidden sticky top-0 z-30 bg-[#F6F8FC]/95 backdrop-blur-md px-4 pt-4 pb-3 border-b border-slate-200/70 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-bold text-[#0F172A] truncate">
                {adminPageTitle}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                Admin · {adminUser?.email}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#080D1E] px-3.5 py-2 text-xs font-bold text-white shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>

          <ActivityStatusBadge
            status={db.activityStatus}
            fallbackIso={db.lastUpdated}
          />

          {/* Mobile Admin Sub-Navigation Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {ADMIN_NAV.map((item) => {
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
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active ? 'text-white shadow-xs' : 'bg-white text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main Admin Content */}
        <main className="flex-1 px-4 md:px-6 lg:px-8 py-4 md:py-5 max-w-[1440px] w-full mx-auto">
          {adminSection === 'dashboard' && (
            <AdminDashboard
              db={db}
              onNavigateTab={navigateToAdminSection}
              onSeedInitialData={handleSeedInitialData}
            />
          )}
          {(adminSection === 'listrik' ||
            adminSection === 'air' ||
            adminSection === 'bahan_kimia' ||
            adminSection === 'bahan_non_kimia') && (
            <AdminInventoryTab
              key={adminSection}
              sectionMode={adminSection}
              db={db}
              onRecordProcurement={handleRecordProcurement}
              onRecordStockPickup={handleRecordStockPickup}
              onBulkImport={handleBulkImportInventory}
              onParseError={(msg) => pushToast('error', 'Format Excel Tidak Valid', msg)}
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
              onBulkImportAssets={handleBulkImportAssets}
              onParseError={(msg) => pushToast('error', 'Format Excel Tidak Valid', msg)}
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
              onAddRequestStock={handleAddRequestStock}
              onRestockRequestStock={handleRestockRequestStock}
              onUpdateRequestStock={handleUpdateRequestStock}
              onDeleteRequestStock={handleDeleteRequestStock}
              onBulkImportRequestStocks={handleBulkImportRequestStocks}
              onParseError={(msg) => pushToast('error', 'Format Excel Tidak Valid', msg)}
            />
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
