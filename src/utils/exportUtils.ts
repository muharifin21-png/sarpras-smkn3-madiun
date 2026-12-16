import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

type CellValue = string | number | boolean | null | undefined;

function sanitizeSpreadsheetCell(val: CellValue): string {
  const str = val === null || val === undefined ? '' : String(val);
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function exportToExcel(
  filename: string,
  sheetTitle: string,
  headers: string[],
  rows: CellValue[][]
): void {
  const thead = `<tr>${headers
    .map(
      (h) =>
        `<th style="background-color:#1E3A8A;color:#FFFFFF;font-weight:bold;padding:8px;border:1px solid #CBD5E1;text-align:left;">${escapeHtml(
          h
        )}</th>`
    )
    .join('')}</tr>`;

  const tbody = rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell) =>
              `<td style="padding:6px 8px;border:1px solid #CBD5E1;">${escapeHtml(
                sanitizeSpreadsheetCell(cell)
              )}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(
    sheetTitle.slice(0, 31)
  )}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body>
  <h3 style="color:#1E3A8A;font-family:sans-serif;">SI-SARPRAS SMKN 3 MADIUN — ${escapeHtml(
    sheetTitle
  )}</h3>
  <p style="font-family:sans-serif;font-size:12px;color:#475569;">Dicetak pada: ${escapeHtml(
    new Date().toLocaleString('id-ID')
  )}</p>
  <table style="border-collapse:collapse;font-family:sans-serif;font-size:12px;">
    <thead>${thead}</thead>
    <tbody>${tbody}</tbody>
  </table>
</body>
</html>`.trim();

  const blob = new Blob(['\uFEFF', html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

export function exportToCSV(
  filename: string,
  headers: string[],
  rows: CellValue[][]
): void {
  const encodeCsv = (val: CellValue) => {
    const safe = sanitizeSpreadsheetCell(val);
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csvContent = [
    headers.map(encodeCsv).join(','),
    ...rows.map((row) => row.map(encodeCsv).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF', csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToPDF(
  filename: string,
  reportTitle: string,
  subtitle: string,
  headers: string[],
  rows: CellValue[][]
): void {
  const doc = new jsPDF({
    orientation: headers.length > 6 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  doc.text('SI-SARPRAS SMKN 3 MADIUN', 14, 15);

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle, 14, 22);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${subtitle} · Dicetak: ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}`,
    14,
    27
  );

  autoTable(doc, {
    startY: 32,
    head: [headers],
    body: rows.map((row) =>
      row.map((cell) => (cell === null || cell === undefined ? '—' : String(cell)))
    ),
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
