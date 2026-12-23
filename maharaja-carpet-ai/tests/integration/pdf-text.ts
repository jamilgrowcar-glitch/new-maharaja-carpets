import { inflateSync } from "node:zlib";
import { PDFArray, PDFDocument, PDFRawStream, type PDFPage } from "pdf-lib";

/** Reads the text back out of a PDF made with pdf-lib's standard fonts, with its place on the page. */
export type Piece = { text: string; x: number; y: number };

function content(page: PDFPage, doc: PDFDocument) {
  const c = page.node.Contents();
  const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c];
  return streams.map((s) => {
    const raw = s as PDFRawStream;
    const bytes = Buffer.from(raw.getContents());
    return raw.dict.toString().includes("FlateDecode") ? inflateSync(bytes).toString("latin1") : bytes.toString("latin1");
  }).join("\n");
}

export async function readPdf(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages().map((p) => {
    const pieces: Piece[] = [];
    for (const m of content(p, doc).matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) Tm\s*(?:\/?[^<]*?)?<([0-9A-Fa-f]*)> Tj/g)) {
      pieces.push({ x: Number(m[5]), y: Number(m[6]), text: new TextDecoder("windows-1252").decode(Buffer.from(m[7], "hex")) });
    }
    return { size: p.getSize(), pieces, text: pieces.map((x) => x.text).join("\n") };
  });
  return { doc, pages, text: pages.map((p) => p.text).join("\n") };
}
