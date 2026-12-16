import * as XLSX from 'xlsx';
import type { RequestItemType } from '../types/sarpras';
import { getTodayISO } from './formatters';

export type ExcelImportTarget =
  | 'listrik'
  | 'air'
  | 'bahan_kimia'
  | 'bahan_non_kimia'
  | 'sarpras_asset'
  | 'request_stock';

export interface ParsedExcelStockRow {
  name: string;
  itemType: RequestItemType;
  unit: string;
  receivedDate: string;
  quantity: number;
  notes: string;
}

export const EXCEL_TEMPLATE_HEADERS = [
  'Nama Barang',
  'Satuan',
  'Tanggal Terima Pengadaan (YYYY-MM-DD)',
  'Jumlah Stok Masuk',
  'Keterangan',
] as const;

export const REQUEST_STOCK_EXCEL_HEADERS = [
  'Nama Barang',
  'Jenis Barang',
  'Satuan',
  'Tanggal Terima Pengadaan (YYYY-MM-DD)',
  'Jumlah Stok Masuk',
  'Keterangan',
] as const;

const TEMPLATE_CONFIG: Record<
  ExcelImportTarget,
  {
    fileName: string;
    sheetName: string;
    headers: readonly string[];
    colWidths: Array<{ wch: number }>;
    samples: Array<Array<string | number>>;
  }
> = {
  listrik: {
    fileName: 'Template_Import_Instalasi_Listrik_SMKN3_Madiun.xlsx',
    sheetName: 'Instalasi Listrik',
    headers: EXCEL_TEMPLATE_HEADERS,
    colWidths: [{ wch: 36 }, { wch: 14 }, { wch: 38 }, { wch: 20 }, { wch: 32 }],
    samples: [
      ['Lampu LED Philips 18 Watt Putih', 'Pcs', getTodayISO(), 20, 'Gudang Sarpras Utara'],
      ['Kabel NYM 2x1.5mm Eterna (50m)', 'Roll', getTodayISO(), 5, 'Pengadaan Dana BOS'],
    ],
  },
  air: {
    fileName: 'Template_Import_Instalasi_Air_SMKN3_Madiun.xlsx',
    sheetName: 'Instalasi Air',
    headers: EXCEL_TEMPLATE_HEADERS,
    colWidths: [{ wch: 36 }, { wch: 14 }, { wch: 38 }, { wch: 20 }, { wch: 32 }],
    samples: [
      ['Kran Air Kuningan 1/2 Inch Onda', 'Pcs', getTodayISO(), 15, 'Gudang Sanitasi'],
      ['Pipa PVC Wavin AW 3/4 Inch (4m)', 'Batang', getTodayISO(), 10, 'Rak Pipa Bengkel'],
    ],
  },
  bahan_kimia: {
    fileName: 'Template_Import_Bahan_Kimia_SMKN3_Madiun.xlsx',
    sheetName: 'Bahan Kimia',
    headers: EXCEL_TEMPLATE_HEADERS,
    colWidths: [{ wch: 36 }, { wch: 14 }, { wch: 38 }, { wch: 20 }, { wch: 32 }],
    samples: [
      ['Alkohol Teknis 70%', 'Liter', getTodayISO(), 10, 'Lab Kimia Analis'],
      ['Aquadest Steril Laboratorium', 'Liter', getTodayISO(), 25, 'Pengadaan Lab Semester Genap'],
    ],
  },
  bahan_non_kimia: {
    fileName: 'Template_Import_Bahan_Non_Kimia_SMKN3_Madiun.xlsx',
    sheetName: 'Bahan Non-Kimia',
    headers: EXCEL_TEMPLATE_HEADERS,
    colWidths: [{ wch: 36 }, { wch: 14 }, { wch: 38 }, { wch: 20 }, { wch: 32 }],
    samples: [
      ['Kawat Las Elektroda RB-26 2.6mm', 'Kg', getTodayISO(), 15, 'Bengkel Pengelasan & TKR'],
      ['Oli Mesin Praktik SAE 10W-40', 'Liter', getTodayISO(), 12, 'Bengkel TKR & TSM'],
    ],
  },
  sarpras_asset: {
    fileName: 'Template_Import_Aset_Peminjaman_Sarpras_SMKN3_Madiun.xlsx',
    sheetName: 'Master Aset Sarpras',
    headers: EXCEL_TEMPLATE_HEADERS,
    colWidths: [{ wch: 36 }, { wch: 14 }, { wch: 38 }, { wch: 20 }, { wch: 32 }],
    samples: [
      ['Proyektor LCD Epson EB-X500', 'Unit', getTodayISO(), 2, 'Ruang Sarpras Utama'],
      ['Kabel Roll Heavy Duty 15 Meter', 'Unit', getTodayISO(), 5, 'Ruang Sarpras Utama'],
    ],
  },
  request_stock: {
    fileName: 'Template_Import_Stok_Permintaan_Barang_SMKN3_Madiun.xlsx',
    sheetName: 'Stok Permintaan Barang',
    headers: REQUEST_STOCK_EXCEL_HEADERS,
    colWidths: [
      { wch: 36 },
      { wch: 20 },
      { wch: 14 },
      { wch: 38 },
      { wch: 20 },
      { wch: 32 },
    ],
    samples: [
      [
        'Spidol Whiteboard Snowman Hitam',
        'Sarpras Lainnya',
        'Pcs',
        getTodayISO(),
        30,
        'Lemari ATK Ruang Sarpras',
      ],
      [
        'Kertas HVS A4 80gr Sinar Dunia',
        'Sarpras Lainnya',
        'Pack',
        getTodayISO(),
        15,
        'Gudang ATK Utama',
      ],
    ],
  },
};

export function downloadStockTemplateXlsx(target: ExcelImportTarget): void {
  const cfg = TEMPLATE_CONFIG[target];
  const aoa: Array<Array<string | number>> = [[...cfg.headers], ...cfg.samples];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet['!cols'] = cfg.colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, cfg.sheetName);
  XLSX.writeFile(workbook, cfg.fileName);
}

function normalizeHeaderKey(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizeExcelDate(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(raw ?? '').trim();
  if (!str) return getTodayISO();

  const isoMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  // Handle numeric string Excel serial date
  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const num = Number(str);
    const parsed = XLSX.SSF.parse_date_code(num);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  return getTodayISO();
}

function normalizeRequestItemType(raw: unknown): RequestItemType {
  const text = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (text.includes('listrik')) return 'Listrik';
  if (text === 'air' || text.includes('instalasi air') || text.includes('sanitasi'))
    return 'Air';
  if (text.includes('non-kimia') || text.includes('non kimia'))
    return 'Bahan Non-Kimia';
  if (text.includes('kimia')) return 'Bahan Kimia';
  return 'Sarpras Lainnya';
}

function parseQuantity(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : 0;
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;
  const cleaned = str.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

export async function parseStockExcelFile(file: File): Promise<{
  rows: ParsedExcelStockRow[];
  skippedCount: number;
}> {
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new Error('Tidak dapat membaca file Excel yang dipilih.');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error(
      'Format file tidak valid. Pastikan Anda mengunggah file Excel (.xlsx / .xls) yang benar.'
    );
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (!aoa || aoa.length === 0) {
    throw new Error('File Excel kosong atau tidak memiliki baris data.');
  }

  // Locate header row cleanly (supports optional title rows above headers)
  let headerRowIndex = aoa.findIndex((row) =>
    Array.isArray(row) &&
    row.some((cell) => {
      const h = normalizeHeaderKey(cell);
      return (
        h === 'nama barang' ||
        h === 'nama bahan' ||
        h === 'nama aset' ||
        h.includes('nama barang') ||
        h === 'nama'
      );
    })
  );

  if (headerRowIndex === -1) {
    headerRowIndex = 0;
  }

  const headerRow = (aoa[headerRowIndex] || []).map(normalizeHeaderKey);
  const dataRows = aoa.slice(headerRowIndex + 1);

  if (dataRows.length === 0) {
    throw new Error(
      'File Excel hanya berisi header tanpa baris data. Isi minimal 1 baris barang.'
    );
  }

  const findColIndex = (candidates: string[]): number => {
    for (const candidate of candidates) {
      const exactIdx = headerRow.findIndex((h) => h === candidate);
      if (exactIdx !== -1) return exactIdx;
    }
    for (const candidate of candidates) {
      const partialIdx = headerRow.findIndex((h) => h.includes(candidate));
      if (partialIdx !== -1) return partialIdx;
    }
    return -1;
  };

  const nameIdx = findColIndex([
    'nama barang',
    'nama bahan',
    'nama aset',
    'nama item',
    'nama',
  ]);
  const typeIdx = findColIndex(['jenis barang', 'jenis', 'kategori']);
  const unitIdx = findColIndex(['satuan', 'unit']);
  const dateIdx = findColIndex([
    'tanggal terima pengadaan (yyyy-mm-dd)',
    'tanggal terima pengadaan',
    'tanggal masuk (yyyy-mm-dd)',
    'tanggal masuk',
    'tanggal terima',
    'tanggal pengadaan',
    'tanggal',
    'tgl',
  ]);
  const qtyIdx = findColIndex([
    'jumlah stok masuk',
    'jumlah masuk',
    'jumlah stok',
    'stok masuk',
    'jumlah',
    'stok',
    'qty',
  ]);
  const notesIdx = findColIndex([
    'keterangan',
    'lokasi',
    'catatan',
    'sumber',
  ]);

  if (nameIdx === -1 || qtyIdx === -1) {
    throw new Error(
      'Header kolom tidak sesuai template. Pastikan terdapat kolom "Nama Barang" dan "Jumlah Stok Masuk".'
    );
  }

  const parsedRows: ParsedExcelStockRow[] = [];
  let skippedCount = 0;

  for (const row of dataRows) {
    if (!Array.isArray(row)) continue;

    // Ignore completely blank rows silently
    const hasAnyValue = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasAnyValue) continue;

    const nameVal = String(row[nameIdx] ?? '').trim();
    const itemTypeVal =
      typeIdx !== -1
        ? normalizeRequestItemType(row[typeIdx])
        : 'Sarpras Lainnya';
    const unitVal =
      unitIdx !== -1 ? String(row[unitIdx] ?? '').trim() || 'Pcs' : 'Pcs';
    const dateVal =
      dateIdx !== -1 ? normalizeExcelDate(row[dateIdx]) : getTodayISO();
    const qtyNum = parseQuantity(row[qtyIdx]);
    const notesVal =
      notesIdx !== -1 ? String(row[notesIdx] ?? '').trim() : '';

    if (!nameVal || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      skippedCount++;
      continue;
    }

    parsedRows.push({
      name: nameVal,
      itemType: itemTypeVal,
      unit: unitVal,
      receivedDate: dateVal,
      quantity: qtyNum,
      notes: notesVal || '',
    });
  }

  if (parsedRows.length === 0) {
    throw new Error(
      'Tidak ada baris valid yang ditemukan. Pastikan "Nama Barang" terisi dan "Jumlah Stok Masuk" lebih dari 0.'
    );
  }

  return { rows: parsedRows, skippedCount };
}
