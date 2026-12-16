import { useRef, useState } from 'react';
import { FileDown, FileUp, Loader2 } from 'lucide-react';
import {
  downloadStockTemplateXlsx,
  parseStockExcelFile,
  type ExcelImportTarget,
  type ParsedExcelStockRow,
} from '../../utils/excelImportExport';
import { ConfirmModal } from './ConfirmModal';

interface ExcelTemplateControlsProps {
  target: ExcelImportTarget;
  label: string;
  onImportRows: (rows: ParsedExcelStockRow[]) => Promise<void>;
  onParseError: (message: string) => void;
}

export function ExcelTemplateControls({
  target,
  label,
  onImportRows,
  onParseError,
}: ExcelTemplateControlsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    open: boolean;
    fileName: string;
    rows: ParsedExcelStockRow[];
    skippedCount: number;
  }>({ open: false, fileName: '', rows: [], skippedCount: 0 });

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    try {
      const result = await parseStockExcelFile(file);
      setPendingImport({
        open: true,
        fileName: file.name,
        rows: result.rows,
        skippedCount: result.skippedCount,
      });
    } catch (err) {
      onParseError(
        err instanceof Error ? err.message : 'Gagal membaca file Excel.'
      );
    } finally {
      setParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handleConfirmImport() {
    const rowsToImport = pendingImport.rows;
    setPendingImport({ open: false, fileName: '', rows: [], skippedCount: 0 });
    if (rowsToImport.length === 0) return;

    setImporting(true);
    try {
      await onImportRows(rowsToImport);
    } finally {
      setImporting(false);
    }
  }

  const previewNames = pendingImport.rows
    .slice(0, 3)
    .map((r) => `${r.name} (+${r.quantity} ${r.unit})`)
    .join(', ');

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => downloadStockTemplateXlsx(target)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#DCFCE7] px-3 py-2 text-xs font-semibold text-[#15803D] hover:bg-emerald-200/80 transition-colors whitespace-nowrap"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>Download Template Excel (.xlsx)</span>
        </button>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#BAE6FD]/80 transition-colors whitespace-nowrap">
          {parsing || importing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
          ) : (
            <FileUp className="h-3.5 w-3.5 text-[#2563EB]" />
          )}
          <span>
            {importing
              ? 'Mengimpor...'
              : parsing
                ? 'Membaca Excel...'
                : 'Upload / Import Excel (.xlsx)'}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            disabled={parsing || importing}
            onChange={handleFileSelect}
            className="sr-only"
          />
        </label>
      </div>

      <ConfirmModal
        open={pendingImport.open}
        title={`Konfirmasi Import Excel — ${label}`}
        message={`Ditemukan ${pendingImport.rows.length} baris data valid dari "${pendingImport.fileName}"${
          pendingImport.skippedCount > 0
            ? ` (${pendingImport.skippedCount} baris kosong/tidak valid dilewati)`
            : ''
        }. Contoh data: ${previewNames}${
          pendingImport.rows.length > 3 ? ', ...' : ''
        }. Lanjutkan import massal ke Firestore?`}
        confirmLabel={`Ya, Import ${pendingImport.rows.length} Baris`}
        variant="primary"
        onConfirm={handleConfirmImport}
        onCancel={() =>
          setPendingImport({ open: false, fileName: '', rows: [], skippedCount: 0 })
        }
      />
    </>
  );
}
