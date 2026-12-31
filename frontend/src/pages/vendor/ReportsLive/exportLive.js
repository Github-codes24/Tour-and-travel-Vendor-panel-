const tablesOf = (report) => [
  { title: "Summary", head: ["Measure", "Value"], body: report.stats.map(([label, value]) => [label, String(value)]) },
  ...report.tables.map((t) => ({
    title: t.title,
    head: t.columns.map((c) => c.header),
    body: t.rows.map((row) => t.columns.map((c) => String(c.render(row) ?? ""))),
  })),
];
const fileName = (title, ext) => `${title.toLowerCase().replace(/[^a-z]+/g, "-")}.${ext}`;

export async function exportPdf(title, period, report) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape" });
  doc.text(`${title} (${period})`, 14, 14);
  // The built-in PDF fonts have no rupee sign.
  const safe = (cells) => cells.map((cell) => cell.replace(/₹/g, "Rs. ").replace(/—/g, "-"));
  tablesOf(report).forEach((t) => autoTable(doc, { head: [t.head], body: t.body.map(safe), startY: (doc.lastAutoTable?.finalY || 14) + 8 }));
  doc.save(fileName(title, "pdf"));
}

export async function exportExcel(title, period, report) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  tablesOf(report).forEach((t) => {
    const sheet = book.addWorksheet(t.title.slice(0, 31));
    sheet.addRows([[`${title} (${period})`], t.head, ...t.body]);
    sheet.columns.forEach((column) => { column.width = 22; });
  });
  const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName(title, "xlsx") });
  link.click();
  URL.revokeObjectURL(url);
}
