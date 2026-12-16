import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { INITIAL_SARPRAS_DATA } from '../data/seedData';
import {
  firestore,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import type {
  DamageReport,
  DamageStatus,
  InventoryCategory,
  InventoryItem,
  ItemRequest,
  LoanRecord,
  PracticeMaterialCategory,
  ProcurementRecord,
  RequestItemType,
  SarprasAsset,
  SarprasDatabase,
  UsageRecord,
} from '../types/sarpras';
import { getTodayISO } from '../utils/formatters';

export const COLLECTIONS = {
  inventoryItems: 'inventoryItems',
  procurementRecords: 'procurementRecords',
  usageRecords: 'usageRecords',
  sarprasAssets: 'sarprasAssets',
  loanRecords: 'loanRecords',
  damageReports: 'damageReports',
  itemRequests: 'itemRequests',
} as const;

export const EMPTY_DATABASE: SarprasDatabase = {
  inventoryItems: [],
  procurementRecords: [],
  usageRecords: [],
  sarprasAssets: [],
  loanRecords: [],
  damageReports: [],
  itemRequests: [],
  lastUpdated: new Date().toISOString(),
};

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function requireFirestore() {
  if (!isFirebaseConfigured || !firestore) {
    throw new Error(
      'Firebase belum dikonfigurasi. Lengkapi Environment Variables VITE_FIREBASE_* terlebih dahulu.'
    );
  }
  return firestore;
}

function stripUndefined<T extends object>(obj: T): T {
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
  return Object.fromEntries(entries) as T;
}

export const sarprasService = {
  /**
   * Real-time Firestore subscriptions for all Sarpras collections.
   * Visitors & Admin receive instant live updates across devices.
   */
  subscribeAll(
    onUpdate: (partial: Partial<SarprasDatabase>) => void,
    onError?: (message: string) => void
  ): () => void {
    if (!isFirebaseConfigured || !firestore) {
      return () => {};
    }

    const db = firestore;
    const unsubscribes: Unsubscribe[] = [];

    const subscribeCollection = <T>(
      colName: string,
      key: keyof SarprasDatabase,
      orderField: string
    ) => {
      const q = query(
        collection(db, colName),
        orderBy(orderField, 'desc'),
        limit(300)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data() as Record<string, unknown>),
            id: d.id,
          })) as T[];
          onUpdate({
            [key]: items,
            lastUpdated: new Date().toISOString(),
          } as Partial<SarprasDatabase>);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, colName);
          } catch (wrapped) {
            onError?.(
              wrapped instanceof Error
                ? wrapped.message
                : `Gagal memuat ${colName} dari Firestore.`
            );
          }
        }
      );
      unsubscribes.push(unsub);
    };

    subscribeCollection<InventoryItem>(
      COLLECTIONS.inventoryItems,
      'inventoryItems',
      'updatedAt'
    );
    subscribeCollection<ProcurementRecord>(
      COLLECTIONS.procurementRecords,
      'procurementRecords',
      'createdAt'
    );
    subscribeCollection<UsageRecord>(
      COLLECTIONS.usageRecords,
      'usageRecords',
      'createdAt'
    );
    subscribeCollection<SarprasAsset>(
      COLLECTIONS.sarprasAssets,
      'sarprasAssets',
      'updatedAt'
    );
    subscribeCollection<LoanRecord>(
      COLLECTIONS.loanRecords,
      'loanRecords',
      'createdAt'
    );
    subscribeCollection<DamageReport>(
      COLLECTIONS.damageReports,
      'damageReports',
      'createdAt'
    );
    subscribeCollection<ItemRequest>(
      COLLECTIONS.itemRequests,
      'itemRequests',
      'createdAt'
    );

    return () => {
      for (const unsub of unsubscribes) {
        unsub();
      }
    };
  },

  /**
   * Seed initial realistic SMKN 3 Madiun sample data into Firestore (Admin only).
   * Guarded to prevent overwriting existing data.
   */
  async seedInitialData(): Promise<number> {
    const db = requireFirestore();

    const existingInv = await getDocs(
      query(collection(db, COLLECTIONS.inventoryItems), limit(1))
    );
    const existingAst = await getDocs(
      query(collection(db, COLLECTIONS.sarprasAssets), limit(1))
    );

    if (!existingInv.empty || !existingAst.empty) {
      throw new Error(
        'Database Firestore sudah berisi data. Seed data hanya berjalan saat database masih kosong.'
      );
    }

    const batch = writeBatch(db);
    let totalOps = 0;

    for (const item of INITIAL_SARPRAS_DATA.inventoryItems) {
      batch.set(
        doc(db, COLLECTIONS.inventoryItems, item.id),
        stripUndefined({ ...item })
      );
      totalOps++;
    }

    for (const proc of INITIAL_SARPRAS_DATA.procurementRecords) {
      batch.set(
        doc(db, COLLECTIONS.procurementRecords, proc.id),
        stripUndefined({ ...proc })
      );
      totalOps++;
    }

    for (const usage of INITIAL_SARPRAS_DATA.usageRecords) {
      batch.set(
        doc(db, COLLECTIONS.usageRecords, usage.id),
        stripUndefined({ ...usage })
      );
      totalOps++;
    }

    for (const asset of INITIAL_SARPRAS_DATA.sarprasAssets) {
      batch.set(
        doc(db, COLLECTIONS.sarprasAssets, asset.id),
        stripUndefined({ ...asset })
      );
      totalOps++;
    }

    for (const loan of INITIAL_SARPRAS_DATA.loanRecords) {
      batch.set(
        doc(db, COLLECTIONS.loanRecords, loan.id),
        stripUndefined({ ...loan })
      );
      totalOps++;
    }

    for (const dmg of INITIAL_SARPRAS_DATA.damageReports) {
      batch.set(
        doc(db, COLLECTIONS.damageReports, dmg.id),
        stripUndefined({ ...dmg })
      );
      totalOps++;
    }

    for (const req of INITIAL_SARPRAS_DATA.itemRequests) {
      batch.set(
        doc(db, COLLECTIONS.itemRequests, req.id),
        stripUndefined({ ...req })
      );
      totalOps++;
    }

    try {
      await batch.commit();
      return totalOps;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
    }
  },

  // 1. Visitor: Pengambilan Stok (Atomic runTransaction)
  async recordStockPickup(input: {
    itemId: string;
    pickupDate: string;
    picName: string;
    unitClass: string;
    quantity: number;
    notes?: string;
  }): Promise<UsageRecord> {
    const db = requireFirestore();
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah ambil harus lebih dari 0.');
    }

    const itemRef = doc(db, COLLECTIONS.inventoryItems, input.itemId);
    const usageId = createId('use');
    const usageRef = doc(db, COLLECTIONS.usageRecords, usageId);

    try {
      return await runTransaction(db, async (tx) => {
        const itemSnap = await tx.get(itemRef);
        if (!itemSnap.exists()) {
          throw new Error('Barang tidak ditemukan di database.');
        }

        const item = itemSnap.data() as InventoryItem;
        if (input.quantity > item.currentStock) {
          throw new Error(
            `Stok tidak mencukupi. Sisa stok ${item.name} hanya ${item.currentStock} ${item.unit}.`
          );
        }

        const now = new Date().toISOString();
        const record: UsageRecord = stripUndefined({
          id: usageId,
          itemId: itemSnap.id,
          itemName: item.name,
          category: item.category,
          subCategory: item.subCategory,
          unit: item.unit,
          pickupDate: input.pickupDate,
          picName: input.picName.trim(),
          unitClass: input.unitClass.trim(),
          quantity: input.quantity,
          notes: input.notes?.trim() || undefined,
          createdAt: now,
        });

        tx.update(itemRef, {
          currentStock: item.currentStock - input.quantity,
          updatedAt: now,
        });
        tx.set(usageRef, record);

        return record;
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `${COLLECTIONS.inventoryItems}/${input.itemId}`
      );
    }
  },

  // 2. Admin: Pengadaan Barang Masuk (Atomic runTransaction)
  async recordProcurement(input: {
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
  }): Promise<ProcurementRecord> {
    const db = requireFirestore();
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah terima harus lebih dari 0.');
    }

    const now = new Date().toISOString();
    const procId = createId('proc');
    const procRef = doc(db, COLLECTIONS.procurementRecords, procId);

    try {
      return await runTransaction(db, async (tx) => {
        if (input.itemId) {
          const itemRef = doc(db, COLLECTIONS.inventoryItems, input.itemId);
          const snap = await tx.get(itemRef);
          if (!snap.exists()) {
            throw new Error('Barang tujuan pengadaan tidak ditemukan.');
          }
          const item = snap.data() as InventoryItem;
          tx.update(itemRef, {
            totalReceived: item.totalReceived + input.quantity,
            currentStock: item.currentStock + input.quantity,
            lastProcurementDate: input.receivedDate,
            updatedAt: now,
          });

          const record: ProcurementRecord = stripUndefined({
            id: procId,
            itemId: snap.id,
            itemName: item.name,
            category: item.category,
            subCategory: item.subCategory,
            unit: item.unit,
            receivedDate: input.receivedDate,
            quantity: input.quantity,
            supplier: input.supplier.trim() || 'Pengadaan Sekolah',
            notes: input.notes?.trim() || undefined,
            createdAt: now,
          });
          tx.set(procRef, record);
          return record;
        }

        const cleanName = input.newItemName?.trim();
        if (!cleanName) {
          throw new Error('Pilih barang atau masukkan nama barang baru.');
        }

        const newItemId = createId('inv');
        const newItemRef = doc(db, COLLECTIONS.inventoryItems, newItemId);
        const newItem: InventoryItem = stripUndefined({
          id: newItemId,
          category: input.category,
          subCategory:
            input.category === 'bahan_praktik'
              ? input.subCategory || 'Bahan Non-Kimia'
              : undefined,
          name: cleanName,
          unit: input.unit?.trim() || 'Pcs',
          totalReceived: input.quantity,
          currentStock: input.quantity,
          lastProcurementDate: input.receivedDate,
          location: input.location?.trim() || 'Gudang Sarpras',
          updatedAt: now,
        });

        const record: ProcurementRecord = stripUndefined({
          id: procId,
          itemId: newItemId,
          itemName: newItem.name,
          category: newItem.category,
          subCategory: newItem.subCategory,
          unit: newItem.unit,
          receivedDate: input.receivedDate,
          quantity: input.quantity,
          supplier: input.supplier.trim() || 'Pengadaan Sekolah',
          notes: input.notes?.trim() || undefined,
          createdAt: now,
        });

        tx.set(newItemRef, newItem);
        tx.set(procRef, record);
        return record;
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        COLLECTIONS.procurementRecords
      );
    }
  },

  async addInventoryItem(input: {
    category: InventoryCategory;
    subCategory?: PracticeMaterialCategory;
    name: string;
    unit: string;
    initialStock: number;
    procurementDate: string;
    location: string;
  }): Promise<void> {
    const db = requireFirestore();
    const now = new Date().toISOString();
    const qty = Math.max(0, Number(input.initialStock) || 0);
    const itemId = createId('inv');

    const newItem: InventoryItem = stripUndefined({
      id: itemId,
      category: input.category,
      subCategory:
        input.category === 'bahan_praktik'
          ? input.subCategory || 'Bahan Non-Kimia'
          : undefined,
      name: input.name.trim(),
      unit: input.unit.trim() || 'Pcs',
      totalReceived: qty,
      currentStock: qty,
      lastProcurementDate: input.procurementDate || getTodayISO(),
      location: input.location.trim() || 'Gudang Sarpras',
      updatedAt: now,
    });

    const batch = writeBatch(db);
    batch.set(doc(db, COLLECTIONS.inventoryItems, itemId), newItem);

    if (qty > 0) {
      const procId = createId('proc');
      const proc: ProcurementRecord = stripUndefined({
        id: procId,
        itemId,
        itemName: newItem.name,
        category: newItem.category,
        subCategory: newItem.subCategory,
        unit: newItem.unit,
        receivedDate: newItem.lastProcurementDate,
        quantity: qty,
        supplier: 'Stok Awal / Input Admin',
        createdAt: now,
      });
      batch.set(doc(db, COLLECTIONS.procurementRecords, procId), proc);
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.inventoryItems);
    }
  },

  async updateInventoryItem(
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
  ): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(
        doc(db, COLLECTIONS.inventoryItems, itemId),
        stripUndefined({
          ...patch,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.inventoryItems}/${itemId}`
      );
    }
  },

  async deleteInventoryItem(itemId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.inventoryItems, itemId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.inventoryItems}/${itemId}`
      );
    }
  },

  async deleteUsageRecord(usageId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.usageRecords, usageId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.usageRecords}/${usageId}`
      );
    }
  },

  // 3. Peminjaman Sarpras (Atomic runTransaction)
  async createLoan(input: {
    assetId: string;
    loanDate: string;
    borrowerName: string;
    unitClass: string;
    quantity: number;
    phone: string;
    proofPhotoUrl: string;
  }): Promise<LoanRecord> {
    const db = requireFirestore();
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah pinjam harus lebih dari 0.');
    }

    const assetRef = doc(db, COLLECTIONS.sarprasAssets, input.assetId);
    const loanId = createId('loan');
    const loanRef = doc(db, COLLECTIONS.loanRecords, loanId);

    try {
      return await runTransaction(db, async (tx) => {
        const assetSnap = await tx.get(assetRef);
        if (!assetSnap.exists()) {
          throw new Error('Barang sarpras tidak ditemukan.');
        }

        const asset = assetSnap.data() as SarprasAsset;
        if (input.quantity > asset.availableStock) {
          throw new Error(
            `Stok tersedia tidak cukup. Sisa stok ${asset.name} hanya ${asset.availableStock} unit.`
          );
        }

        const now = new Date().toISOString();
        const loan: LoanRecord = {
          id: loanId,
          assetId: assetSnap.id,
          assetName: asset.name,
          loanDate: input.loanDate,
          borrowerName: input.borrowerName.trim(),
          unitClass: input.unitClass.trim(),
          quantity: input.quantity,
          phone: input.phone.trim(),
          proofPhotoUrl: input.proofPhotoUrl,
          status: 'Proses Peminjaman',
          createdAt: now,
        };

        tx.update(assetRef, {
          availableStock: asset.availableStock - input.quantity,
          updatedAt: now,
        });
        tx.set(loanRef, loan);

        return loan;
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `${COLLECTIONS.loanRecords}/${loanId}`
      );
    }
  },

  async releaseLoan(
    loanId: string,
    returnDate: string,
    adminName = 'Admin Sarpras'
  ): Promise<void> {
    const db = requireFirestore();
    const loanRef = doc(db, COLLECTIONS.loanRecords, loanId);

    try {
      await runTransaction(db, async (tx) => {
        const loanSnap = await tx.get(loanRef);
        if (!loanSnap.exists()) {
          throw new Error('Data peminjaman tidak ditemukan.');
        }

        const loan = loanSnap.data() as LoanRecord;
        if (loan.status === 'Sudah Kembali') return;

        const assetRef = doc(db, COLLECTIONS.sarprasAssets, loan.assetId);
        const assetSnap = await tx.get(assetRef);
        const now = new Date().toISOString();

        tx.update(loanRef, {
          status: 'Sudah Kembali',
          returnDate: returnDate || getTodayISO(),
          releasedBy: adminName,
        });

        if (assetSnap.exists()) {
          const asset = assetSnap.data() as SarprasAsset;
          tx.update(assetRef, {
            availableStock: Math.min(
              asset.totalStock,
              asset.availableStock + loan.quantity
            ),
            updatedAt: now,
          });
        }
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.loanRecords}/${loanId}`
      );
    }
  },

  async deleteLoanRecord(loanId: string): Promise<void> {
    const db = requireFirestore();
    const loanRef = doc(db, COLLECTIONS.loanRecords, loanId);

    try {
      await runTransaction(db, async (tx) => {
        const loanSnap = await tx.get(loanRef);
        if (!loanSnap.exists()) return;
        const loan = loanSnap.data() as LoanRecord;

        if (loan.status === 'Proses Peminjaman') {
          const assetRef = doc(db, COLLECTIONS.sarprasAssets, loan.assetId);
          const assetSnap = await tx.get(assetRef);
          if (assetSnap.exists()) {
            const asset = assetSnap.data() as SarprasAsset;
            tx.update(assetRef, {
              availableStock: Math.min(
                asset.totalStock,
                asset.availableStock + loan.quantity
              ),
              updatedAt: new Date().toISOString(),
            });
          }
        }
        tx.delete(loanRef);
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.loanRecords}/${loanId}`
      );
    }
  },

  async addSarprasAsset(input: {
    code: string;
    name: string;
    totalStock: number;
    condition: 'Baik' | 'Perlu Perawatan';
    location: string;
  }): Promise<void> {
    const db = requireFirestore();
    const now = new Date().toISOString();
    const qty = Math.max(0, Number(input.totalStock) || 0);
    const assetId = createId('ast');
    const asset: SarprasAsset = {
      id: assetId,
      code: input.code.trim() || `SPR-${Math.floor(100 + Math.random() * 900)}`,
      name: input.name.trim(),
      condition: input.condition,
      totalStock: qty,
      availableStock: qty,
      location: input.location.trim() || 'Ruang Sarpras Utama',
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, COLLECTIONS.sarprasAssets, assetId), asset);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.sarprasAssets);
    }
  },

  async updateSarprasAsset(
    assetId: string,
    patch: Partial<
      Pick<
        SarprasAsset,
        'code' | 'name' | 'condition' | 'totalStock' | 'availableStock' | 'location'
      >
    >
  ): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(
        doc(db, COLLECTIONS.sarprasAssets, assetId),
        stripUndefined({
          ...patch,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.sarprasAssets}/${assetId}`
      );
    }
  },

  async deleteSarprasAsset(assetId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.sarprasAssets, assetId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.sarprasAssets}/${assetId}`
      );
    }
  },

  // 4. Laporan Kerusakan
  async createDamageReport(input: {
    reportDate: string;
    reporterName: string;
    location: string;
    description: string;
    drivePhotoLink?: string;
    fallbackPhotoUrl?: string;
  }): Promise<DamageReport> {
    const db = requireFirestore();
    const now = new Date().toISOString();
    const id = createId('dmg');
    const report: DamageReport = stripUndefined<DamageReport>({
      id,
      reportDate: input.reportDate,
      reporterName: input.reporterName.trim(),
      location: input.location.trim(),
      description: input.description.trim(),
      drivePhotoLink: input.drivePhotoLink?.trim() || undefined,
      fallbackPhotoUrl: input.fallbackPhotoUrl || undefined,
      status: 'Menunggu',
      createdAt: now,
    });

    try {
      await setDoc(doc(db, COLLECTIONS.damageReports, id), report);
      return report;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.damageReports);
    }
  },

  async updateDamageReport(
    reportId: string,
    patch: { status?: DamageStatus; adminNotes?: string }
  ): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(
        doc(db, COLLECTIONS.damageReports, reportId),
        stripUndefined({ ...patch })
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.damageReports}/${reportId}`
      );
    }
  },

  async deleteDamageReport(reportId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.damageReports, reportId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.damageReports}/${reportId}`
      );
    }
  },

  // 5. Permintaan Barang
  async createItemRequest(input: {
    requestDate: string;
    requesterName: string;
    unitClass: string;
    itemType: RequestItemType;
    itemName: string;
    quantity: number;
    unit: string;
    purpose: string;
  }): Promise<ItemRequest> {
    const db = requireFirestore();
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah permintaan harus lebih dari 0.');
    }

    const now = new Date().toISOString();
    const id = createId('req');
    const request: ItemRequest = {
      id,
      requestDate: input.requestDate,
      requesterName: input.requesterName.trim(),
      unitClass: input.unitClass.trim(),
      itemType: input.itemType,
      itemName: input.itemName.trim(),
      quantity: input.quantity,
      unit: input.unit.trim() || 'Pcs',
      purpose: input.purpose.trim(),
      status: 'Proses',
      createdAt: now,
    };

    try {
      await setDoc(doc(db, COLLECTIONS.itemRequests, id), request);
      return request;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.itemRequests);
    }
  },

  async releaseItemRequest(requestId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(doc(db, COLLECTIONS.itemRequests, requestId), {
        status: 'Selesai',
        completedDate: getTodayISO(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.itemRequests}/${requestId}`
      );
    }
  },

  async updateItemRequest(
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
  ): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(
        doc(db, COLLECTIONS.itemRequests, requestId),
        stripUndefined({ ...patch })
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.itemRequests}/${requestId}`
      );
    }
  },

  async deleteItemRequest(requestId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.itemRequests, requestId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.itemRequests}/${requestId}`
      );
    }
  },
};
