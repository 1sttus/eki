/** Reads comma, semicolon or tab separated text the way spreadsheets write it. */
export function readCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = text.slice(0, (text.indexOf("\n") + 1 || text.length + 1) - 1);
  const mark = [",", ";", "\t"].map((m) => [m, first.split(m).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === mark) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

/** A leading = + - or @ would run as a formula when the file is opened, so those get an apostrophe. */
export const writeCsv = (rows: (string | number | null)[][]) =>
  "\uFEFF" + rows.map((r) => r.map((v) => {
    const text = typeof v === "string" ? v.replace(/^[=+\-@\t\r]/, "'$&") : String(v ?? "");
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\r\n") + "\r\n";
