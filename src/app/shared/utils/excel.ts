import type { Row, Workbook } from 'exceljs';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The header look every export shares: bold white text on light blue. */
export function styleHeaderRow(row: Row, columnCount: number): void {
    for (let col = 1; col <= columnCount; col++) {
        const cell = row.getCell(col);
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B9BD5' } };
    }
}

/** Strips the characters Windows and browsers reject in file names and collapses blanks to `_`. */
export function safeFileName(name: string): string {
    return name
        .replace(/[\\/:*?"<>|]+/g, '')
        .trim()
        .replace(/\s+/g, '_');
}

/** Creates a workbook with ExcelJS loaded on demand, so the ~500 KB library stays out of the page chunk. */
export async function createWorkbook(): Promise<Workbook> {
    const ExcelJS = await import('exceljs');
    return new ExcelJS.Workbook();
}

export async function saveWorkbook(workbook: Workbook, fileName: string): Promise<void> {
    const { saveAs } = await import('file-saver');
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer], { type: XLSX_MIME }), `${safeFileName(fileName)}.xlsx`);
}
