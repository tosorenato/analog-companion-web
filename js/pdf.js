// Small PDF writer (A4, Helvetica, text and lines) and the lab guide layout
// from docs/pdf-laboratorio.md. Works offline, no library.
import { S, byId, filmByName } from "./store.js";

// Approximate Helvetica widths (1/1000 em) — enough for wrapping.
function charWidth(ch) {
  if (" ".includes(ch)) return 278;
  if ("il.,:;'|!".includes(ch)) return 230;
  if ("fjtrI()[]/-".includes(ch)) return 320;
  if ("mwMW".includes(ch)) return 860;
  if (/[A-Z]/.test(ch)) return 680;
  if (/[0-9]/.test(ch)) return 556;
  return 530;
}
const textWidth = (s, size) => [...s].reduce((w, c) => w + charWidth(c), 0) * size / 1000;

/** Unicode → WinAnsi bytes as a PDF string literal. */
const WIN = { "—": 0x97, "–": 0x96, "…": 0x85, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "•": 0x95, "€": 0x80, "™": 0x99 };
function pdfString(s) {
  let out = "(";
  for (const ch of s.replace(/→/g, "->").replace(/−/g, "-").replace(/⅓/g, " 1/3").replace(/⅔/g, " 2/3").replace(/×/g, "x")) {
    let code = WIN[ch] ?? ch.charCodeAt(0);
    if (code > 255) code = 63; // "?"
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (code < 32 || code > 126) out += "\\" + code.toString(8).padStart(3, "0");
    else out += ch;
  }
  return out + ")";
}

export class PDFDoc {
  constructor(width = 595, height = 842) {
    this.w = width; this.h = height; this.pages = []; this.newPage();
  }
  newPage() { this.ops = []; this.pages.push(this.ops); }
  text(x, y, s, size = 9, bold = false) {
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${(this.h - y - size).toFixed(2)} Td ${pdfString(s)} Tj ET`);
  }
  line(x1, y1, x2, y2, gray = 0.7) {
    this.ops.push(`${gray} G 0.5 w ${x1} ${this.h - y1} m ${x2} ${this.h - y2} l S`);
  }
  /** Wraps text to a width; returns the lines. */
  static wrap(s, width, size) {
    const lines = [];
    for (const para of String(s).split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const next = line ? line + " " + word : word;
        if (textWidth(next, size) <= width || !line) line = next;
        else { lines.push(line); line = word; }
        while (textWidth(line, size) > width && line.length > 1) { // a single long word
          let cut = line.length - 1;
          while (cut > 1 && textWidth(line.slice(0, cut), size) > width) cut--;
          lines.push(line.slice(0, cut)); line = line.slice(cut);
        }
      }
      lines.push(line);
    }
    return lines;
  }
  /** Draws wrapped text and returns its height. */
  para(x, y, s, width, size = 9, bold = false) {
    const lines = PDFDoc.wrap(s, width, size);
    lines.forEach((l, i) => this.text(x, y + i * size * 1.25, l, size, bold));
    return lines.length * size * 1.25;
  }
  output() {
    const objs = [];
    const add = (s) => (objs.push(s), objs.length);
    const catalog = add(""), pagesObj = add("");
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = [];
    for (const ops of this.pages) {
      const content = ops.join("\n");
      const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${this.w} ${this.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
    }
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff; // content is already WinAnsi
    return new Blob([bytes], { type: "application/pdf" });
  }
}

/** The lab guide PDF of one saved version (rows are frozen in the version). */
export function labGuidePDF(guide, version) {
  const doc = new PDFDoc();
  const M = 36, W = doc.w - M * 2;
  const cols = [["Sheet / roll", 78], ["Format", 40], ["Film (EI)", 120], ["Process", 44], ["Push/Pull", 56], ["Dev. adj.", 46], ["Notes", W - 384]];
  let y = M;
  const ensure = (h) => { if (y + h > doc.h - M) { doc.newPage(); y = M; header(); } };
  const header = () => {
    let x = M;
    for (const [name, w] of cols) { doc.text(x, y, name, 9, true); x += w; }
    y += 14; doc.line(M, y - 3, M + W, y - 3, 0.5);
  };
  const rows = version.rows;
  y += doc.para(M, y, `Development Instructions — Lab Guide ${guide.code} (version ${version.n})`, W, 15, true) + 6;
  const date = new Date(version.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const info = [version.photographer ? `Photographer: ${version.photographer}` : null, guide.labName ? `Lab: ${guide.labName}` : null,
    `Date: ${date}`, `Items: ${rows.length}`].filter(Boolean).join("   ");
  y += doc.para(M, y, info, W) + 2;
  if (guide.title && guide.title !== guide.code) y += doc.para(M, y, guide.title, W) + 2;
  for (const sid of new Set(guide.items.map((i) => (i.sheetId ? byId("sheets", i.sheetId)?.sessionId : byId("rolls", i.rollId)?.sessionId)).filter(Boolean))) {
    const s = byId("sessions", sid);
    if (!s) continue;
    const idx = [s.indexCode, s.archiveFolder, s.scanTag ? `scan tag ${s.scanTag}` : ""].filter(Boolean).join(" · ");
    y += doc.para(M, y, `Session: ${s.name}` + (idx ? ` (${idx})` : ""), W) + 2;
  }
  if (version.n > 1) y += doc.para(M, y, `Changed since last version: ${version.changeNote || "—"}`, W) + 2;
  y += 10;
  header();
  for (const r of rows) {
    const vals = [r.id, r.format, r.film, r.process, r.dev, r.adj, r.notes];
    const wrapped = vals.map((v, i) => PDFDoc.wrap(v || "", cols[i][1] - 4, 9));
    const h = Math.max(...wrapped.map((l) => l.length)) * 11.25 + 4;
    ensure(h);
    let x = M;
    wrapped.forEach((lines, i) => { lines.forEach((l, j) => doc.text(x, y + j * 11.25, l, 9, i === 0)); x += cols[i][1]; });
    y += h;
    doc.line(M, y - 2, M + W, y - 2, 0.85);
  }
  // Manufacturer development references for the B&W films of the batch.
  const names = new Set(rows.map((r) => r.film.replace(/ \(EI \d+\)$/, "")));
  const refs = S.seeds.films.filter((f) => names.has(f.name) && f.type === "bw" && f.developmentReference)
    .map((f) => `${f.name}: ` + f.developmentReference.times.map((x) => `${x.developer} ${x.minutes} min`).join(", ") + ` (${f.developmentReference.reference})`);
  y += 12;
  if (refs.length) {
    ensure(30);
    y += doc.para(M, y, "Manufacturer development reference", W, 9, true) + 2;
    for (const r of refs) { ensure(24); y += doc.para(M, y, r, W) + 1; }
    y += 10;
  }
  ensure(60);
  y += doc.para(M, y, "Dev. adj. = development change suggested by the film's reciprocity data for long exposures (B&W only). It is listed apart from push/pull: the lab decides how to combine them.", W) + 14;
  doc.para(M, y, "Lab notes: ____________________________________________   Received by: ______________   Date: ________", W);
  return doc.output();
}

export const guideFileName = (guide, version) => `${(guide.code || "guide").replace(/[\/\\:?%*|"<>]/g, "-")}-v${version.n}.pdf`;
export { filmByName };
