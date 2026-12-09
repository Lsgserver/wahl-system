// Minimaler PDF-Generator ohne externe Abhängigkeiten.
// Erzeugt ein einfaches A4-Dokument mit Textzeilen (Helvetica).

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 50;
const LINE_H = 18;
const LINES_PER_PAGE = Math.floor((PAGE_H - 2 * MARGIN) / LINE_H);

const UMLAUTS: Record<string, string> = {
  ä: "\\344", ö: "\\366", ü: "\\374",
  "Ä": "\\304", "Ö": "\\326", "Ü": "\\334", "ß": "\\337",
  "\u201E": "\\201", "\u201C": "\\223", "\u201D": "\\224", "\u2013": "\\226", "\u2026": "\\205",
};

function escapeText(s: string): string {
  return s
    .replace(/[\u00E4\u00F6\u00FC\u00C4\u00D6\u00DC\u00DF\u201E\u201C\u201D\u2013\u2026]/g, (c) => UMLAUTS[c] || c)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function contentStream(lines: string[]): string {
  let y = PAGE_H - MARGIN;
  let stream = "BT /F1 16 Tf\n";
  for (const line of lines) {
    stream += `1 0 0 1 ${MARGIN} ${y} Tm (${escapeText(line)}) Tj\n`;
    y -= LINE_H;
    if (y < MARGIN) break;
  }
  stream += "ET";
  return stream;
}

export function buildPdf(title: string, lines: string[]): Uint8Array {
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }
  if (pages.length === 0) pages.push([]);

  const objects: string[] = [];
  const pageObjIds = pages.map((_, i) => 4 + i * 2);
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  pages.forEach((pageLines, i) => {
    const stream = contentStream(i === 0 && title ? [title, "", ...pageLines] : pageLines);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${6 + i * 2} 0 R >>`
    );
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

export function downloadPdf(filename: string, title: string, lines: string[]): void {
  const bytes = buildPdf(title, lines);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pdf") ? filename : filename + ".pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
