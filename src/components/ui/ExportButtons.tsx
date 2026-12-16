import { FileSpreadsheet, FileText } from 'lucide-react';

interface ExportButtonsProps {
  onExportExcel: () => void;
  onExportPDF: () => void;
  disabled?: boolean;
}

export function ExportButtons({
  onExportExcel,
  onExportPDF,
  disabled = false,
}: ExportButtonsProps) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onExportExcel}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
        <span>Export Excel</span>
      </button>
      <button
        type="button"
        onClick={onExportPDF}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 transition-colors whitespace-nowrap"
      >
        <FileText className="h-3.5 w-3.5 shrink-0" />
        <span>Export PDF</span>
      </button>
    </div>
  );
}
