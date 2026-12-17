/**
 * Reads and writes simple tables as Excel (.xlsx) or CSV. An .xlsx file is a zip of XML files; only
 * what a plain table needs is handled: text, numbers and true/false on the first sheet.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Cell = string | number | boolean | null | undefined;
export class SheetError extends Error {}

const MAX_UNPACKED = 40 * 1024 * 1024;
const esc = (s: string) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, h, d, n) =>
    n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[String(n).toLowerCase()]! : String.fromCodePoint(Math.min(0x10ffff, parseInt(h ?? d, h ? 16 : 10))));

const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const colIndex = (ref: string) => [...ref].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function toXlsx(rows: Cell[][], o: { sheet: string; widths?: number[] }) {
  const cell = (v: Cell, r: number, c: number) => {
    if (v == null || v === "") return "";
    const ref = `${colName(c)}${r + 1}`;
    const style = r === 0 ? ' s="1"' : "";
    if (typeof v === "number") return `<c r="${ref}"${style}><v>${v}</v></c>`;
    return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
  };
  const cols = o.widths ? `<cols>${o.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = "http://schemas.openxmlformats.org";
  const files: Record<string, string> = {
    "[Content_Types].xml": `${X}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${X}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets><sheet name="${esc(o.sheet.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${X}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${X}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join("")}</row>`).join("")}</sheetData></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

/** Text of every <t> inside, leaving out the reading aids (<rPh>) that some Asian-language files have. */
const textOf = (xml: string) => [...xml.replace(/<(\w+:)?rPh\b[\s\S]*?<\/(\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => unesc(m[1])).join("");

function fromXlsx(data: Uint8Array): string[][] {
  let files: Record<string, Uint8Array>;
  try {
    let size = 0;
    files = unzipSync(data, {
      filter: (f) => {
        if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name)) return false;
        size += f.originalSize;
        if (size > MAX_UNPACKED) throw new SheetError("This Excel file is too large.");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof SheetError) throw e;
    throw new SheetError("This Excel file could not be read. Save it again as .xlsx or .csv and try once more.");
  }
  const xml = (name: string) => (files[name] ? strFromU8(files[name]) : "");
  // The first sheet in the workbook's own order, which is not always sheet1.xml.
  const rid = /<(?:\w+:)?sheet\b[^>]*\br:id="([^"]+)"/.exec(xml("xl/workbook.xml"))?.[1];
  const rel = [...xml("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => rid && t.includes(`Id="${rid}"`));
  const target = /Target="\/?(?:xl\/)?([^"]+)"/.exec(rel ?? "")?.[1];
  const sheet = (target && xml(`xl/${target}`)) || xml("xl/worksheets/sheet1.xml");
  if (!sheet) throw new SheetError("No sheet was found in this Excel file.");
  const shared = [...xml("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => textOf(m[1]));
  const rows: string[][] = [];
  for (const r of sheet.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const at = Number(/\br="(\d+)"/.exec(r[1])?.[1] ?? rows.length + 1) - 1;
    if (at > 50_000) throw new SheetError("This Excel file has too many rows.");
    while (rows.length <= at) rows.push([]);
    let next = 0;
    for (const c of (r[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
      const i = ref ? colIndex(ref) : next;
      next = i + 1;
      if (i > 100) continue;
      const type = /\bt="(\w+)"/.exec(c[1])?.[1];
      const v = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2] ?? "")?.[1] ?? "";
      while (rows[at].length < i) rows[at].push("");
      rows[at][i] = type === "s" ? (shared[Number(v)] ?? "") : type === "inlineStr" ? textOf(c[2] ?? "") : type === "b" ? (v === "1" ? "Yes" : "No") : type === "e" ? "" : plain(unesc(v));
    }
  }
  return rows;
}
/** Excel stores 45.1 as 45.100000000000001 at times. */
const plain = (v: string) => (/^-?\d+\.\d{10,}$|e/i.test(v) && Number.isFinite(Number(v)) ? String(Number(Number(v).toPrecision(12))) : v);

export function fromCsv(textIn: string): string[][] {
  const s = textIn.replace(/^﻿/, "");
  // Excel in some countries writes ; instead of ,
  const firstLine = s.slice(0, s.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";
  const rows: string[][] = [[]];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"' && cur === "") quoted = true;
    else if (c === sep) { rows.at(-1)!.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      rows.at(-1)!.push(cur);
      cur = "";
      rows.push([]);
    } else cur += c;
  }
  rows.at(-1)!.push(cur);
  return rows;
}

/** Reads an uploaded .xlsx or .csv file. What it is comes from its contents, not its name. */
export function readSheetFile(data: Uint8Array): string[][] {
  const zip = data[0] === 0x50 && data[1] === 0x4b;
  if (!zip && data[0] === 0xd0 && data[1] === 0xcf) throw new SheetError("This is an old Excel file (.xls). Save it as .xlsx or .csv first.");
  let rows: string[][];
  if (zip) rows = fromXlsx(data);
  else {
    let s: string;
    try {
      s = new TextDecoder("utf-8", { fatal: true }).decode(data);
    } catch {
      s = new TextDecoder("windows-1252").decode(data);
    }
    if (s.includes("\0")) throw new SheetError("Use an Excel (.xlsx) or CSV file.");
    rows = fromCsv(s);
  }
  return rows.map((r) => Array.from(r, (c) => (c ?? "").trim()));
}
