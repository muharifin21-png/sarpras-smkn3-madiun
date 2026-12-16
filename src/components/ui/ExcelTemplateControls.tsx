import { useRef, useState } from 'react';
import { FileDown, FileUp, Loader2 } from 'lucide-react';
import {
  downloadStockTemplateXlsx,
  parseStockExcelFile,
  type ExcelImportTarget,
  type ParsedExcelStockRow,
} from '../../utils/excelImportExport';

interface ExcelTemplateControlsProps {
  target: ExcelImportTarget;
  label?: string;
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
  const [processing, setProcessing] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessing(true);
    try {
      const result = await parseStockExcelFile(file);
      await onImportRows(result.rows);
    } catch (err) {
      onParseError(
        err instanceof Error
          ? err.message
          : `Gagal memproses file Excel${label ? ` (${label})` : ''}.`
      );
    } finally {
      setProcessing(false);
      e.target.value = '';
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => downloadStockTemplateXlsx(target)}
        disabled={processing}
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#DCFCE7] px-3 py-2 text-xs font-semibold text-[#15803D] hover:bg-emerald-200/80 disabled:opacity-60 transition-colors whitespace-nowrap"
      >
        <FileDown className="h-3.5 w-3.5" />
        <span>Download Template Excel (.xlsx)</span>
      </button>

      <label
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors whitespace-nowrap ${
          processing
            ? 'cursor-wait opacity-75'
            : 'cursor-pointer hover:bg-[#BAE6FD]/80'
        }`}
      >
        {processing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
        ) : (
          <FileUp className="h-3.5 w-3.5 text-[#2563EB]" />
        )}
        <span>
          {processing
            ? 'Mengimpor Excel...'
            : 'Upload / Import Excel (.xlsx)'}
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          disabled={processing}
          onChange={handleFileSelect}
          className="sr-only"
        />
      </label>
    </div>
  );
}
