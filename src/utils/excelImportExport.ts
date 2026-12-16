import * as XLSX from 'xlsx';
import { getTodayISO } from './formatters';

export type ExcelImportTarget =
  | 'listrik'
  | 'air'
  | 'bahan_kimia'
  | 'bahan_non_kimia'
  | 'sarpras_asset';

export interface ParsedExcelStockRow {
  name: string;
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

const TEMPLATE_CONFIG: Record<
  ExcelImportTarget,
  {
    fileName: string;
    sheetName: string;
    samples: Array<[string, string, string, number, string]>;
  }
> = {
  listrik: {
    fileName: 'Template_Import_Instalasi_Listrik_SMKN3_Madiun.xlsx',
    sheetName: 'Instalasi Listrik',
    samples: [
      ['Lampu LED Philips 18 Watt Putih', 'Pcs', getTodayISO(), 20, 'Gudang Sarpras Utara'],
      ['Kabel NYM 2x1.5mm Eterna (50m)', 'Roll', getTodayISO(), 5, 'Pengadaan Dana BOS'],
    ],
  },
  air: {
    fileName: 'Template_Import_Instalasi_Air_SMKN3_Madiun.xlsx',
    sheetName: 'Instalasi Air',
    samples: [
      ['Kran Air Kuningan 1/2 Inch Onda', 'Pcs', getTodayISO(), 15, 'Gudang Sanitasi'],
      ['Pipa PVC Wavin AW 3/4 Inch (4m)', 'Batang', getTodayISO(), 10, 'Rak Pipa Bengkel'],
    ],
  },
  bahan_kimia: {
    fileName: 'Template_Import_Bahan_Kimia_SMKN3_Madiun.xlsx',
    sheetName: 'Bahan Kimia',
    samples: [
      ['Alkohol Teknis 70%', 'Liter', getTodayISO(), 10, 'Lab Kimia Analis'],
      ['Aquadest Steril Laboratorium', 'Liter', getTodayISO(), 25, 'Pengadaan Lab Semester Genap'],
    ],
  },
  bahan_non_kimia: {
    fileName: 'Template_Import_Bahan_Non_Kimia_SMKN3_Madiun.xlsx',
    sheetName: 'Bahan Non-Kimia',
    samples: [
      ['Kawat Las Elektroda RB-26 2.6mm', 'Kg', getTodayISO(), 15, 'Bengkel Pengelasan & TKR'],
      ['Oli Mesin Praktik SAE 10W-40', 'Liter', getTodayISO(), 12, 'Bengkel TKR & TSM'],
    ],
  },
  sarpras_asset: {
    fileName: 'Template_Import_Aset_Peminjaman_Sarpras_SMKN3_Madiun.xlsx',
    sheetName: 'Master Aset Sarpras',
    samples: [
      ['Proyektor LCD Epson EB-X500', 'Unit', getTodayISO(), 2, 'Ruang Sarpras Utama'],
      ['Kabel Roll Heavy Duty 15 Meter', 'Unit', getTodayISO(), 5, 'Ruang Sarpras Utama'],
    ],
  },
};

export function downloadStockTemplateXlsx(target: ExcelImportTarget): void {
  const cfg = TEMPLATE_CONFIG[target];
  const aoa: Array<Array<string | number>> = [
    [...EXCEL_TEMPLATE_HEADERS],
    ...cfg.samples,
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet['!cols'] = [
    { wch: 36 },
    { wch: 14 },
    { wch: 36 },
    { wch: 20 },
    { wch: 32 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, cfg.sheetName);
  XLSX.writeFile(workbook, cfg.fileName);
}

function normalizeExcelDate(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const m = slashMatch[2].padStart(2, '0');
    const y = slashMatch[3];
    return `${y}-${m}-${d}`;
  }

  return getTodayISO();
}

export async function parseStockExcelFile(file: File): Promise<{
  rows: ParsedExcelStockRow[];
  skippedCount: number;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (rawRows.length === 0) {
    throw new Error('File Excel kosong atau tidak memiliki baris data.');
  }

  const parsedRows: ParsedExcelStockRow[] = [];
  let skippedCount = 0;

  for (const row of rawRows) {
    const normalizedEntries = Object.entries(row).map(([k, v]) => [
      k.trim().toLowerCase(),
      v,
    ]) as Array<[string, unknown]>;

    const findValue = (candidates: string[]): unknown => {
      for (const [key, val] of normalizedEntries) {
        if (candidates.some((c) => key.includes(c))) {
          return val;
        }
      }
      return undefined;
    };

    const nameVal = String(
      findValue(['nama barang', 'nama bahan', 'nama']) ?? ''
    ).trim();
    const unitVal = String(findValue(['satuan', 'unit']) ?? 'Pcs').trim() || 'Pcs';
    const dateVal = normalizeExcelDate(
      findValue(['tanggal terima', 'tanggal', 'tgl'])
    );
    const qtyRaw = findValue(['jumlah stok masuk', 'jumlah', 'stok', 'qty']);
    const qtyNum = Number(String(qtyRaw ?? '').replace(/[^\d.-]/g, ''));
    const notesVal = String(
      findValue(['keterangan', 'lokasi', 'catatan', 'sumber']) ?? ''
    ).trim();

    if (!nameVal || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      skippedCount++;
      continue;
    }

    parsedRows.push({
      name: nameVal,
      unit: unitVal,
      receivedDate: dateVal,
      quantity: Math.round(qtyNum),
      notes: notesVal,
    });
  }

  if (parsedRows.length === 0) {
    throw new Error(
      'Tidak ada baris valid yang ditemukan. Pastikan kolom "Nama Barang" dan "Jumlah Stok Masuk" (> 0) sesuai template.'
    );
  }

  return { rows: parsedRows, skippedCount };
}
