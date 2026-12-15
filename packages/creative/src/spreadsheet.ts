import ExcelJS from "exceljs";
import type { WorkbookSpec } from "./spec.js";

const ACCENT = "FF2563EB";
const INK = "FF111827";
const BAND = "FFF3F6FA";
const HAIRLINE = "FFE2E8F0";

function widthFor(values: string[]): number {
  const longest = values.reduce((max, value) => Math.max(max, value.length), 0);
  return Math.min(52, Math.max(10, longest + 3));
}

/**
 * Renders a workbook spec with exceljs.
 *
 * Every number stays a real number (a currency or percent cell carries a
 * number format, never a formatted string), the header row is frozen and
 * filterable, and column widths follow the content so the file opens usable
 * instead of showing `####`.
 */
export async function renderWorkbook(spec: WorkbookSpec): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Slash";
  workbook.created = new Date();
  workbook.title = spec.title ?? "Slash workbook";

  spec.sheets.forEach((sheet, index) => {
    const name = (sheet.name ?? `Sheet ${index + 1}`).replace(/[\\/?*[\]:]/g, "-").slice(0, 31) || `Sheet ${index + 1}`;
    const ws = workbook.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    ws.addRow(sheet.columns).eachCell((cell, col) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACCENT } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cell.border = { bottom: { style: "thin", color: { argb: HAIRLINE } } };
      const width = widthFor([
        sheet.columns[col - 1] ?? "",
        ...sheet.rows.map((row) => String(row[col - 1] ?? "")),
      ]);
      ws.getColumn(col).width = width;
    });
    ws.getRow(1).height = 22;

    sheet.rows.forEach((values, rowIndex) => {
      const row = ws.addRow(values);
      row.eachCell((cell, col) => {
        const index0 = col - 1;
        cell.alignment = { vertical: "top", wrapText: true };
        cell.font = { size: 11, color: { argb: INK } };
        cell.border = { bottom: { style: "thin", color: { argb: HAIRLINE } } };
        if (sheet.currencyColumns?.includes(index0) && typeof cell.value === "number") {
          cell.numFmt = '"$"#,##0.00';
        } else if (sheet.percentColumns?.includes(index0) && typeof cell.value === "number") {
          cell.numFmt = "0.0%";
        } else if (typeof cell.value === "number") {
          cell.numFmt = "#,##0.##";
        }
        if (rowIndex % 2 === 1) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
        }
      });
    });

    if (sheet.freezeHeader !== false && sheet.rows.length > 0) {
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: sheet.columns.length },
      };
    }

    if (sheet.title) {
      // A title row above the header would break the frozen pane, so the title
      // is written into the sheet's header area instead: print title and tab
      // colour, both visible without moving data.
      ws.headerFooter.oddHeader = `&C&"Calibri,Bold"${sheet.title}`;
      ws.properties.tabColor = { argb: ACCENT };
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
