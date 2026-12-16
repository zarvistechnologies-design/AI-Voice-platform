/**
 * Escapes a single CSV cell for Excel compatibility (single-line, double-quoted).
 */
export function escapeCsvCell(value: unknown): string {
  const normalized = String(value ?? "")
    .replace(/\r\n|\r|\n/g, " ")
    .trim();
  return `"${normalized.replaceAll('"', '""')}"`;
}

/**
 * Encodes headers and rows as RFC-4180 CSV (CRLF) with explicit UTF-8 BOM bytes (EF BB BF)
 * so Microsoft Excel decodes Devanagari/Unicode text cleanly without Windows-1252 mojibake.
 */
export function buildUtf8BomCsvBlob(headers: unknown[], rows: unknown[][]): Blob {
  const csvBody = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ].join("\r\n");
  const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
  const encoded = new TextEncoder().encode(csvBody);
  return new Blob([bom, encoded], { type: "text/csv;charset=utf-8;" });
}

export function downloadCsvFile(filename: string, headers: unknown[], rows: unknown[][]): void {
  const blob = buildUtf8BomCsvBlob(headers, rows);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
