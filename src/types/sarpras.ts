export type InventoryCategory = 'listrik' | 'air' | 'bahan_praktik';

export type PracticeMaterialCategory = 'Bahan Kimia' | 'Bahan Non-Kimia';

export type InventoryUnit =
  | 'Pcs'
  | 'Meter'
  | 'Roll'
  | 'Set'
  | 'Batang'
  | 'Tube'
  | 'Liter'
  | 'Kg'
  | 'Pack'
  | 'Botol';

export interface InventoryItem {
  id: string;
  category: InventoryCategory;
  subCategory?: PracticeMaterialCategory;
  name: string;
  unit: InventoryUnit | string;
  totalReceived: number;
  currentStock: number;
  lastProcurementDate: string;
  location: string;
  updatedAt: string;
}

export interface ProcurementRecord {
  id: string;
  itemId: string;
  itemName: string;
  category: InventoryCategory;
  subCategory?: PracticeMaterialCategory;
  unit: string;
  receivedDate: string;
  quantity: number;
  supplier: string;
  notes?: string;
  createdAt: string;
}

export interface UsageRecord {
  id: string;
  itemId: string;
  itemName: string;
  category: InventoryCategory;
  subCategory?: PracticeMaterialCategory;
  unit: string;
  pickupDate: string;
  picName: string;
  unitClass: string;
  quantity: number;
  notes?: string;
  createdAt: string;
}

export interface SarprasAsset {
  id: string;
  code: string;
  name: string;
  condition: 'Baik' | 'Perlu Perawatan';
  totalStock: number;
  availableStock: number;
  location: string;
  updatedAt: string;
}

export type LoanStatus = 'Proses Peminjaman' | 'Sudah Kembali';

export interface LoanRecord {
  id: string;
  assetId: string;
  assetName: string;
  loanDate: string;
  borrowerName: string;
  unitClass: string;
  quantity: number;
  phone: string;
  proofPhotoUrl: string;
  status: LoanStatus;
  returnDate?: string;
  releasedBy?: string;
  createdAt: string;
}

export type DamageStatus = 'Menunggu' | 'Sedang Diperbaiki' | 'Selesai';

export interface DamageReport {
  id: string;
  reportDate: string;
  reporterName: string;
  location: string;
  description: string;
  drivePhotoLink: string;
  status: DamageStatus;
  adminNotes?: string;
  createdAt: string;
}

export type RequestItemType =
  | 'Listrik'
  | 'Air'
  | 'Bahan Kimia'
  | 'Bahan Non-Kimia'
  | 'Sarpras Lainnya';

export type RequestStatus = 'Proses' | 'Selesai';

export interface RequestStockItem {
  id: string;
  name: string;
  itemType: RequestItemType;
  unit: string;
  totalReceived: number;
  currentStock: number;
  receivedDate: string;
  notes: string;
  updatedAt: string;
}

export interface ItemRequest {
  id: string;
  stockId?: string;
  requestDate: string;
  requesterName: string;
  unitClass: string;
  itemType: RequestItemType;
  itemName: string;
  quantity: number;
  unit: string;
  purpose: string;
  status: RequestStatus;
  completedDate?: string;
  completedAt?: string;
  createdAt: string;
}

export interface ActivityStatusDoc {
  actor: 'Pengunjung' | 'Admin';
  updatedAt: string;
  action?: string;
}

export interface SarprasDatabase {
  inventoryItems: InventoryItem[];
  procurementRecords: ProcurementRecord[];
  usageRecords: UsageRecord[];
  sarprasAssets: SarprasAsset[];
  loanRecords: LoanRecord[];
  damageReports: DamageReport[];
  itemRequests: ItemRequest[];
  requestStocks: RequestStockItem[];
  activityStatus: ActivityStatusDoc | null;
  lastUpdated: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  role: 'admin';
  displayName: string;
  photoURL?: string;
}

export type PortalSection =
  | 'home'
  | 'peminjaman'
  | 'kerusakan'
  | 'permintaan';

export type AdminSection =
  | 'dashboard'
  | 'listrik'
  | 'air'
  | 'bahan_kimia'
  | 'bahan_non_kimia'
  | 'peminjaman'
  | 'kerusakan'
  | 'permintaan';
