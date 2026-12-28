export interface CsvTable {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim() !== "") ?? "";
  return firstLine.includes("\t") ? "\t" : ",";
}

export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      continue;
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0].trim() !== ""));
}

export function parseCsv(text: string): CsvTable {
  const delimiter = detectDelimiter(text);
  const all = parseCsvRows(text, delimiter);
  if (all.length === 0) return { headers: [], rows: [], delimiter };
  const headers = all[0].map((h, i) => (h.trim() === "" ? `column_${i + 1}` : h.trim()));
  const width = headers.length;
  const rows = all.slice(1).map((r) => {
    const out = r.slice(0, width);
    while (out.length < width) out.push("");
    return out;
  });
  return { headers, rows, delimiter };
}

function mdCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, " ");
}

export interface ConvertResult {
  text: string;
  recordCount: number;
  truncated: boolean;
}

export function csvToMarkdown(table: CsvTable, maxRows?: number): ConvertResult {
  const truncated = maxRows !== undefined && table.rows.length > maxRows;
  const rows = truncated ? table.rows.slice(0, maxRows) : table.rows;
  if (table.headers.length === 0) {
    return { text: "", recordCount: 0, truncated: false };
  }
  const lines: string[] = [
    `| ${table.headers.map(mdCell).join(" | ")} |`,
    `| ${table.headers.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(mdCell).join(" | ")} |`),
  ];
  return { text: lines.join("\n"), recordCount: table.rows.length, truncated };
}

export function csvToJson(table: CsvTable, maxRows?: number): ConvertResult {
  const truncated = maxRows !== undefined && table.rows.length > maxRows;
  const rows = truncated ? table.rows.slice(0, maxRows) : table.rows;
  const records = rows.map((row) => {
    const rec: Record<string, string> = {};
    table.headers.forEach((h, i) => {
      rec[h] = row[i] ?? "";
    });
    return rec;
  });
  return {
    text: JSON.stringify(records, null, 2) + "\n",
    recordCount: table.rows.length,
    truncated,
  };
}
