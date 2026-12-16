import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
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
  ActivityStatusDoc,
  DamageReport,
  DamageStatus,
  InventoryCategory,
  InventoryItem,
  ItemRequest,
  LoanRecord,
  PracticeMaterialCategory,
  ProcurementRecord,
  RequestItemType,
  RequestStockItem,
  SarprasAsset,
  SarprasDatabase,
  UsageRecord,
} from '../types/sarpras';
import type { ParsedExcelStockRow } from '../utils/excelImportExport';
import { getTodayISO, sanitizeExternalUrl } from '../utils/formatters';

export const COLLECTIONS = {
  inventoryItems: 'inventoryItems',
  procurementRecords: 'procurementRecords',
  usageRecords: 'usageRecords',
  sarprasAssets: 'sarprasAssets',
  loanRecords: 'loanRecords',
  damageReports: 'damageReports',
  itemRequests: 'itemRequests',
  requestStocks: 'requestStocks',
  metadata: 'metadata',
} as const;

export const EMPTY_DATABASE: SarprasDatabase = {
  inventoryItems: [],
  procurementRecords: [],
  usageRecords: [],
  sarprasAssets: [],
  loanRecords: [],
  damageReports: [],
  itemRequests: [],
  requestStocks: [],
  activityStatus: null,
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

function sortDescByField<T extends object>(items: T[], field: string): T[] {
  return [...items].sort((a, b) => {
    const valA = String((a as Record<string, unknown>)[field] ?? '');
    const valB = String((b as Record<string, unknown>)[field] ?? '');
    return valB.localeCompare(valA);
  });
}

async function commitOperationsInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  const db = requireFirestore();
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const apply of slice) {
      apply(batch);
    }
    await batch.commit();
  }
}

export const sarprasService = {
  /**
   * Record latest access or mutation timestamp to metadata/activity_status in Firestore.
   */
  async recordActivityStatus(
    actor: 'Pengunjung' | 'Admin',
    action?: string
  ): Promise<void> {
    if (!isFirebaseConfigured || !firestore) return;
    try {
      const payload: ActivityStatusDoc = stripUndefined({
        actor,
        updatedAt: new Date().toISOString(),
        action: action ? action.slice(0, 130) : undefined,
      });
      await setDoc(doc(firestore, COLLECTIONS.metadata, 'activity_status'), payload, {
        merge: true,
      });
    } catch (err) {
      console.warn('Gagal memperbarui status aktivitas real-time:', err);
    }
  },

  /**
   * Public real-time Firestore subscriptions (accessible without login):
   * - sarprasAssets, loanRecords, damageReports, itemRequests, requestStocks, metadata/activity_status
   */
  subscribePublicCollections(
    onUpdate: (partial: Partial<SarprasDatabase>) => void,
    onError?: (message: string) => void
  ): () => void {
    if (!isFirebaseConfigured || !firestore) {
      return () => {};
    }

    const db = firestore;
    const unsubscribes: Unsubscribe[] = [];

    const subscribeCollection = <T extends object>(
      colName: string,
      key: keyof SarprasDatabase,
      sortField: string
    ) => {
      const q = query(collection(db, colName), limit(500));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rawItems = snap.docs.map((d) => ({
            ...(d.data() as Record<string, unknown>),
            id: d.id,
          })) as T[];
          const items = sortDescByField(rawItems, sortField);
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
    subscribeCollection<RequestStockItem>(
      COLLECTIONS.requestStocks,
      'requestStocks',
      'updatedAt'
    );

    const statusUnsub = onSnapshot(
      doc(db, COLLECTIONS.metadata, 'activity_status'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as ActivityStatusDoc;
          onUpdate({
            activityStatus: data,
          });
        }
      },
      (err) => {
        console.warn('Gagal memantau metadata/activity_status:', err);
      }
    );
    unsubscribes.push(statusUnsub);

    return () => {
      for (const unsub of unsubscribes) {
        unsub();
      }
    };
  },

  /**
   * Admin-only real-time subscriptions for Inventory (Listrik, Air, Bahan Praktik),
   * procurement history, and stock pickup history.
   */
  subscribeAdminInventory(
    onUpdate: (partial: Partial<SarprasDatabase>) => void,
    onError?: (message: string) => void
  ): () => void {
    if (!isFirebaseConfigured || !firestore) {
      return () => {};
    }

    const db = firestore;
    const unsubscribes: Unsubscribe[] = [];

    const subscribeCollection = <T extends object>(
      colName: string,
      key: keyof SarprasDatabase,
      sortField: string
    ) => {
      const q = query(collection(db, colName), limit(500));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rawItems = snap.docs.map((d) => ({
            ...(d.data() as Record<string, unknown>),
            id: d.id,
          })) as T[];
          const items = sortDescByField(rawItems, sortField);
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

    return () => {
      for (const unsub of unsubscribes) {
        unsub();
      }
    };
  },

  /**
   * Seed initial realistic SMKN 3 Madiun sample data into Firestore (Admin only).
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

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const item of INITIAL_SARPRAS_DATA.inventoryItems) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.inventoryItems, item.id),
          stripUndefined({ ...item })
        )
      );
    }

    for (const proc of INITIAL_SARPRAS_DATA.procurementRecords) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.procurementRecords, proc.id),
          stripUndefined({ ...proc })
        )
      );
    }

    for (const usage of INITIAL_SARPRAS_DATA.usageRecords) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.usageRecords, usage.id),
          stripUndefined({ ...usage })
        )
      );
    }

    for (const asset of INITIAL_SARPRAS_DATA.sarprasAssets) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.sarprasAssets, asset.id),
          stripUndefined({ ...asset })
        )
      );
    }

    for (const loan of INITIAL_SARPRAS_DATA.loanRecords) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.loanRecords, loan.id),
          stripUndefined({ ...loan })
        )
      );
    }

    for (const dmg of INITIAL_SARPRAS_DATA.damageReports) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.damageReports, dmg.id),
          stripUndefined({ ...dmg })
        )
      );
    }

    for (const req of INITIAL_SARPRAS_DATA.itemRequests) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.itemRequests, req.id),
          stripUndefined({ ...req })
        )
      );
    }

    for (const rStock of INITIAL_SARPRAS_DATA.requestStocks) {
      ops.push((batch) =>
        batch.set(
          doc(db, COLLECTIONS.requestStocks, rStock.id),
          stripUndefined({ ...rStock })
        )
      );
    }

    try {
      await commitOperationsInChunks(ops);
      await sarprasService.recordActivityStatus('Admin', 'Mengisi data contoh awal');
      return ops.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
    }
  },

  // 1. Admin: Catat Pengambilan / Pemakaian Stok (Atomic runTransaction)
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
      const record = await runTransaction(db, async (tx) => {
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
        const created: UsageRecord = stripUndefined({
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
        tx.set(usageRef, created);

        return created;
      });
      await sarprasService.recordActivityStatus(
        'Admin',
        `Catat pengambilan ${record.itemName}`
      );
      return record;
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
      const record = await runTransaction(db, async (tx) => {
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

          const created: ProcurementRecord = stripUndefined({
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
          tx.set(procRef, created);
          return created;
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

        const created: ProcurementRecord = stripUndefined({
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
        tx.set(procRef, created);
        return created;
      });
      await sarprasService.recordActivityStatus(
        'Admin',
        `Input pengadaan ${record.itemName}`
      );
      return record;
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
      await sarprasService.recordActivityStatus(
        'Admin',
        `Tambah barang ${newItem.name}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.inventoryItems);
    }
  },

  /**
   * Bulk Import Excel (.xlsx) into Inventory (Listrik, Air, Bahan Kimia, Bahan Non-Kimia)
   */
  async bulkImportInventory(
    target: 'listrik' | 'air' | 'bahan_kimia' | 'bahan_non_kimia',
    rows: ParsedExcelStockRow[],
    existingItemsSnapshot?: InventoryItem[]
  ): Promise<{ createdCount: number; updatedCount: number }> {
    const db = requireFirestore();
    const category: InventoryCategory =
      target === 'listrik'
        ? 'listrik'
        : target === 'air'
          ? 'air'
          : 'bahan_praktik';
    const subCategory: PracticeMaterialCategory | undefined =
      target === 'bahan_kimia'
        ? 'Bahan Kimia'
        : target === 'bahan_non_kimia'
          ? 'Bahan Non-Kimia'
          : undefined;

    const defaultLocation =
      target === 'listrik'
        ? 'Gudang Sarpras Utara'
        : target === 'air'
          ? 'Gudang Sanitasi'
          : target === 'bahan_kimia'
            ? 'Lab Kimia Analis'
            : 'Bengkel Praktik';

    let existingItems = existingItemsSnapshot;
    if (!existingItems) {
      const snap = await getDocs(collection(db, COLLECTIONS.inventoryItems));
      existingItems = snap.docs.map((d) => ({
        ...(d.data() as InventoryItem),
        id: d.id,
      }));
    }

    const lookup = new Map<string, InventoryItem>();
    for (const item of existingItems) {
      if (item.category !== category) continue;
      if (subCategory && item.subCategory !== subCategory) continue;
      lookup.set(item.name.trim().toLowerCase(), { ...item });
    }

    const now = new Date().toISOString();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
      const cleanName = (row.name || '').trim();
      const qty = Math.max(0, Number(row.quantity) || 0);
      if (!cleanName || qty <= 0) continue;

      const key = cleanName.toLowerCase();
      const matched = lookup.get(key);
      const procId = createId('proc');
      const cleanNotes = (row.notes || '').trim();
      const cleanUnit = (row.unit || '').trim() || 'Pcs';
      const cleanDate = (row.receivedDate || '').trim() || getTodayISO();

      if (matched) {
        const nextTotal = (Number(matched.totalReceived) || 0) + qty;
        const nextCurrent = (Number(matched.currentStock) || 0) + qty;
        matched.totalReceived = nextTotal;
        matched.currentStock = nextCurrent;
        matched.lastProcurementDate = cleanDate;

        const targetRef = doc(db, COLLECTIONS.inventoryItems, matched.id);
        ops.push((batch) =>
          batch.update(targetRef, {
            totalReceived: nextTotal,
            currentStock: nextCurrent,
            lastProcurementDate: cleanDate,
            updatedAt: now,
          })
        );

        const proc: ProcurementRecord = stripUndefined({
          id: procId,
          itemId: matched.id,
          itemName: matched.name,
          category,
          subCategory,
          unit: matched.unit || cleanUnit,
          receivedDate: cleanDate,
          quantity: qty,
          supplier: cleanNotes || 'Import Excel (.xlsx)',
          notes: cleanNotes || '',
          createdAt: now,
        });
        ops.push((batch) =>
          batch.set(doc(db, COLLECTIONS.procurementRecords, procId), proc)
        );
        updatedCount++;
      } else {
        const newId = createId('inv');
        const newItem: InventoryItem = stripUndefined({
          id: newId,
          category,
          subCategory,
          name: cleanName,
          unit: cleanUnit,
          totalReceived: qty,
          currentStock: qty,
          lastProcurementDate: cleanDate,
          location: cleanNotes || defaultLocation,
          updatedAt: now,
        });
        lookup.set(key, newItem);

        ops.push((batch) =>
          batch.set(doc(db, COLLECTIONS.inventoryItems, newId), newItem)
        );

        const proc: ProcurementRecord = stripUndefined({
          id: procId,
          itemId: newId,
          itemName: newItem.name,
          category,
          subCategory,
          unit: newItem.unit,
          receivedDate: cleanDate,
          quantity: qty,
          supplier: cleanNotes || 'Import Excel (.xlsx)',
          notes: cleanNotes || '',
          createdAt: now,
        });
        ops.push((batch) =>
          batch.set(doc(db, COLLECTIONS.procurementRecords, procId), proc)
        );
        createdCount++;
      }
    }

    try {
      await commitOperationsInChunks(ops);
      await sarprasService.recordActivityStatus(
        'Admin',
        `Import Excel (${createdCount + updatedCount} data stok)`
      );
      return { createdCount, updatedCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.inventoryItems);
    }
  },

  /**
   * Bulk Import Excel (.xlsx) into Master Aset Sarpras
   */
  async bulkImportAssets(
    rows: ParsedExcelStockRow[],
    existingAssetsSnapshot?: SarprasAsset[]
  ): Promise<{ createdCount: number; updatedCount: number }> {
    const db = requireFirestore();

    let existingAssets = existingAssetsSnapshot;
    if (!existingAssets) {
      const snap = await getDocs(collection(db, COLLECTIONS.sarprasAssets));
      existingAssets = snap.docs.map((d) => ({
        ...(d.data() as SarprasAsset),
        id: d.id,
      }));
    }

    const lookup = new Map<string, SarprasAsset>();
    for (const asset of existingAssets) {
      lookup.set(asset.name.trim().toLowerCase(), { ...asset });
    }

    const now = new Date().toISOString();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
      const cleanName = (row.name || '').trim();
      const qty = Math.max(0, Number(row.quantity) || 0);
      if (!cleanName || qty <= 0) continue;

      const key = cleanName.toLowerCase();
      const matched = lookup.get(key);
      const cleanNotes = (row.notes || '').trim();

      if (matched) {
        const nextTotal = (Number(matched.totalStock) || 0) + qty;
        const nextAvail = (Number(matched.availableStock) || 0) + qty;
        matched.totalStock = nextTotal;
        matched.availableStock = nextAvail;

        const assetRef = doc(db, COLLECTIONS.sarprasAssets, matched.id);
        ops.push((batch) =>
          batch.update(assetRef, {
            totalStock: nextTotal,
            availableStock: nextAvail,
            updatedAt: now,
          })
        );
        updatedCount++;
      } else {
        const assetId = createId('ast');
        const newAsset: SarprasAsset = {
          id: assetId,
          code: `SPR-${Math.floor(100 + Math.random() * 900)}`,
          name: cleanName,
          condition: 'Baik',
          totalStock: qty,
          availableStock: qty,
          location: cleanNotes || 'Ruang Sarpras Utama',
          updatedAt: now,
        };
        lookup.set(key, newAsset);

        ops.push((batch) =>
          batch.set(doc(db, COLLECTIONS.sarprasAssets, assetId), newAsset)
        );
        createdCount++;
      }
    }

    try {
      await commitOperationsInChunks(ops);
      await sarprasService.recordActivityStatus(
        'Admin',
        `Import Excel (${createdCount + updatedCount} aset sarpras)`
      );
      return { createdCount, updatedCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.sarprasAssets);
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
      await sarprasService.recordActivityStatus('Admin', 'Perbarui data inventaris');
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus item inventaris');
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus riwayat pengambilan');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.usageRecords}/${usageId}`
      );
    }
  },

  // 3. Visitor: Peminjaman Sarpras (Atomic runTransaction + Wajib Link Google Drive)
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

    const safeDriveUrl = sanitizeExternalUrl(input.proofPhotoUrl);
    if (!safeDriveUrl) {
      throw new Error(
        'Link Foto Bukti Peminjaman dari Google Drive wajib diisi dengan URL yang valid (https://...).'
      );
    }

    const assetRef = doc(db, COLLECTIONS.sarprasAssets, input.assetId);
    const loanId = createId('loan');
    const loanRef = doc(db, COLLECTIONS.loanRecords, loanId);

    try {
      const loan = await runTransaction(db, async (tx) => {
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
        const created: LoanRecord = {
          id: loanId,
          assetId: assetSnap.id,
          assetName: asset.name,
          loanDate: input.loanDate,
          borrowerName: input.borrowerName.trim(),
          unitClass: input.unitClass.trim(),
          quantity: input.quantity,
          phone: input.phone.trim(),
          proofPhotoUrl: safeDriveUrl,
          status: 'Proses Peminjaman',
          createdAt: now,
        };

        tx.update(assetRef, {
          availableStock: asset.availableStock - input.quantity,
          updatedAt: now,
        });
        tx.set(loanRef, created);

        return created;
      });
      await sarprasService.recordActivityStatus(
        'Pengunjung',
        `Ajukan peminjaman ${loan.assetName}`
      );
      return loan;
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
      await sarprasService.recordActivityStatus(
        'Admin',
        'Konfirmasi pengembalian sarpras'
      );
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus data peminjaman');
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
      await sarprasService.recordActivityStatus(
        'Admin',
        `Tambah aset ${asset.name}`
      );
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
      await sarprasService.recordActivityStatus('Admin', 'Perbarui data aset sarpras');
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus aset sarpras');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.sarprasAssets}/${assetId}`
      );
    }
  },

  // 4. Visitor: Laporan Kerusakan (Wajib Link Google Drive)
  async createDamageReport(input: {
    reportDate: string;
    reporterName: string;
    location: string;
    description: string;
    drivePhotoLink: string;
  }): Promise<DamageReport> {
    const db = requireFirestore();
    const safeDriveUrl = sanitizeExternalUrl(input.drivePhotoLink);
    if (!safeDriveUrl) {
      throw new Error(
        'Link Foto Kerusakan dari Google Drive wajib diisi dengan URL yang valid (https://...).'
      );
    }

    const now = new Date().toISOString();
    const id = createId('dmg');
    const report: DamageReport = stripUndefined<DamageReport>({
      id,
      reportDate: input.reportDate,
      reporterName: input.reporterName.trim(),
      location: input.location.trim(),
      description: input.description.trim(),
      drivePhotoLink: safeDriveUrl,
      status: 'Menunggu',
      createdAt: now,
    });

    try {
      await setDoc(doc(db, COLLECTIONS.damageReports, id), report);
      await sarprasService.recordActivityStatus(
        'Pengunjung',
        `Kirim laporan kerusakan ${report.location}`
      );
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
      await sarprasService.recordActivityStatus('Admin', 'Perbarui laporan kerusakan');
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus laporan kerusakan');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.damageReports}/${reportId}`
      );
    }
  },

  // 5A. Admin: Master Stok Permintaan Barang
  async addRequestStock(input: {
    name: string;
    itemType: RequestItemType;
    unit: string;
    initialStock: number;
    receivedDate: string;
    notes: string;
  }): Promise<void> {
    const db = requireFirestore();
    const now = new Date().toISOString();
    const qty = Math.max(0, Number(input.initialStock) || 0);
    const stockId = createId('rstk');
    const item: RequestStockItem = {
      id: stockId,
      name: input.name.trim(),
      itemType: input.itemType,
      unit: input.unit.trim() || 'Pcs',
      totalReceived: qty,
      currentStock: qty,
      receivedDate: input.receivedDate || getTodayISO(),
      notes: input.notes.trim() || '',
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, COLLECTIONS.requestStocks, stockId), item);
      await sarprasService.recordActivityStatus(
        'Admin',
        `Tambah stok permintaan ${item.name}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.requestStocks);
    }
  },

  async restockRequestStock(input: {
    stockId: string;
    quantity: number;
    receivedDate: string;
    notes?: string;
  }): Promise<void> {
    const db = requireFirestore();
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah tambah stok harus lebih dari 0.');
    }

    const stockRef = doc(db, COLLECTIONS.requestStocks, input.stockId);
    try {
      const itemName = await runTransaction(db, async (tx) => {
        const snap = await tx.get(stockRef);
        if (!snap.exists()) {
          throw new Error('Barang stok permintaan tidak ditemukan.');
        }
        const stock = snap.data() as RequestStockItem;
        tx.update(stockRef, {
          totalReceived: (Number(stock.totalReceived) || 0) + input.quantity,
          currentStock: (Number(stock.currentStock) || 0) + input.quantity,
          receivedDate: input.receivedDate || getTodayISO(),
          notes: input.notes?.trim() ? input.notes.trim() : stock.notes || '',
          updatedAt: new Date().toISOString(),
        });
        return stock.name;
      });
      await sarprasService.recordActivityStatus(
        'Admin',
        `Tambah stok ${itemName} (+${input.quantity})`
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.requestStocks}/${input.stockId}`
      );
    }
  },

  async updateRequestStock(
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
  ): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(
        doc(db, COLLECTIONS.requestStocks, stockId),
        stripUndefined({
          ...patch,
          updatedAt: new Date().toISOString(),
        })
      );
      await sarprasService.recordActivityStatus(
        'Admin',
        'Perbarui stok permintaan barang'
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${COLLECTIONS.requestStocks}/${stockId}`
      );
    }
  },

  async deleteRequestStock(stockId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await deleteDoc(doc(db, COLLECTIONS.requestStocks, stockId));
      await sarprasService.recordActivityStatus(
        'Admin',
        'Hapus item stok permintaan barang'
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.requestStocks}/${stockId}`
      );
    }
  },

  async bulkImportRequestStocks(
    rows: ParsedExcelStockRow[],
    existingStocksSnapshot?: RequestStockItem[]
  ): Promise<{ createdCount: number; updatedCount: number }> {
    const db = requireFirestore();

    let existingStocks = existingStocksSnapshot;
    if (!existingStocks) {
      const snap = await getDocs(collection(db, COLLECTIONS.requestStocks));
      existingStocks = snap.docs.map((d) => ({
        ...(d.data() as RequestStockItem),
        id: d.id,
      }));
    }

    const lookup = new Map<string, RequestStockItem>();
    for (const stock of existingStocks) {
      lookup.set(stock.name.trim().toLowerCase(), { ...stock });
    }

    const now = new Date().toISOString();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
      const cleanName = (row.name || '').trim();
      const qty = Math.max(0, Number(row.quantity) || 0);
      if (!cleanName || qty <= 0) continue;

      const key = cleanName.toLowerCase();
      const matched = lookup.get(key);
      const cleanNotes = (row.notes || '').trim();
      const cleanUnit = (row.unit || '').trim() || 'Pcs';
      const cleanDate = (row.receivedDate || '').trim() || getTodayISO();

      if (matched) {
        const nextTotal = (Number(matched.totalReceived) || 0) + qty;
        const nextCurrent = (Number(matched.currentStock) || 0) + qty;
        matched.totalReceived = nextTotal;
        matched.currentStock = nextCurrent;
        matched.receivedDate = cleanDate;

        const targetRef = doc(db, COLLECTIONS.requestStocks, matched.id);
        ops.push((batch) =>
          batch.update(targetRef, {
            totalReceived: nextTotal,
            currentStock: nextCurrent,
            receivedDate: cleanDate,
            notes: cleanNotes || matched.notes || '',
            updatedAt: now,
          })
        );
        updatedCount++;
      } else {
        const stockId = createId('rstk');
        const newStock: RequestStockItem = {
          id: stockId,
          name: cleanName,
          itemType: row.itemType || 'Sarpras Lainnya',
          unit: cleanUnit,
          totalReceived: qty,
          currentStock: qty,
          receivedDate: cleanDate,
          notes: cleanNotes || '',
          updatedAt: now,
        };
        lookup.set(key, newStock);

        ops.push((batch) =>
          batch.set(doc(db, COLLECTIONS.requestStocks, stockId), newStock)
        );
        createdCount++;
      }
    }

    try {
      await commitOperationsInChunks(ops);
      await sarprasService.recordActivityStatus(
        'Admin',
        `Import Excel (${createdCount + updatedCount} stok permintaan)`
      );
      return { createdCount, updatedCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.requestStocks);
    }
  },

  // 5B. Visitor: Permintaan Barang (Atomic runTransaction + Auto-decrement requestStocks)
  async createItemRequest(input: {
    stockId: string;
    requestDate: string;
    requesterName: string;
    unitClass: string;
    quantity: number;
    purpose: string;
  }): Promise<ItemRequest> {
    const db = requireFirestore();
    if (!input.stockId) {
      throw new Error('Pilih barang yang tersedia dari daftar stok terlebih dahulu.');
    }
    if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
      throw new Error('Jumlah permintaan harus lebih dari 0.');
    }

    const stockRef = doc(db, COLLECTIONS.requestStocks, input.stockId);
    const id = createId('req');
    const requestRef = doc(db, COLLECTIONS.itemRequests, id);

    try {
      const request = await runTransaction(db, async (tx) => {
        const stockSnap = await tx.get(stockRef);
        if (!stockSnap.exists()) {
          throw new Error('Barang permintaan tidak ditemukan di master stok.');
        }

        const stock = stockSnap.data() as RequestStockItem;
        if (stock.currentStock <= 0) {
          throw new Error(`Stok ${stock.name} saat ini sedang habis.`);
        }
        if (input.quantity > stock.currentStock) {
          throw new Error(
            `Stok ${stock.name} tidak mencukupi. Sisa stok hanya ${stock.currentStock} ${stock.unit}.`
          );
        }

        const now = new Date().toISOString();
        const created: ItemRequest = {
          id,
          stockId: stockSnap.id,
          requestDate: input.requestDate,
          requesterName: input.requesterName.trim(),
          unitClass: input.unitClass.trim(),
          itemType: stock.itemType,
          itemName: stock.name,
          quantity: input.quantity,
          unit: stock.unit || 'Pcs',
          purpose: input.purpose.trim(),
          status: 'Proses',
          createdAt: now,
        };

        tx.update(stockRef, {
          currentStock: stock.currentStock - input.quantity,
          updatedAt: now,
        });
        tx.set(requestRef, created);

        return created;
      });

      await sarprasService.recordActivityStatus(
        'Pengunjung',
        `Ajukan permintaan ${request.itemName}`
      );
      return request;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.itemRequests);
    }
  },

  async releaseItemRequest(requestId: string): Promise<void> {
    const db = requireFirestore();
    try {
      await updateDoc(doc(db, COLLECTIONS.itemRequests, requestId), {
        status: 'Selesai',
        completedDate: getTodayISO(),
        completedAt: new Date().toISOString(),
      });
      await sarprasService.recordActivityStatus('Admin', 'Selesaikan permintaan barang');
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
      await sarprasService.recordActivityStatus('Admin', 'Perbarui permintaan barang');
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
      await sarprasService.recordActivityStatus('Admin', 'Hapus permintaan barang');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${COLLECTIONS.itemRequests}/${requestId}`
      );
    }
  },
};
