// Export everything as a .zip (database.json + CSV + photos + lab PDFs + README),
// and restore from that same .zip. This is also the bridge to the Mac for now.
import { S, prefs, replaceEverything } from "./store.js";
import { TABLES } from "./db.js";
import { makeZip, readZip } from "./zip.js";
import { labGuidePDF, guideFileName } from "./pdf.js";

const FORMAT = "analog-companion-web";

function csv(rows) {
  if (!rows.length) return "";
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\n") + "\n";
}

const iso = (ms) => (ms ? new Date(ms).toISOString() : "");
const ext = (blob) => (blob?.type === "image/png" ? "png" : blob?.type === "image/heic" ? "heic" : "jpg");

export async function exportEverything() {
  const files = [];
  const photoMeta = S.data.photos.map((p) => {
    const { blob, ...rest } = p;
    return { ...rest, file: `photos/${p.ownerType}-${p.ownerId.slice(0, 8)}/${p.id}.${ext(blob)}` };
  });
  const data = Object.fromEntries(TABLES.map((t) => [t, t === "photos" ? photoMeta : S.data[t]]));
  files.push({ name: "database.json", data: JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), prefs, data }, null, 1) });
  // CSV: dates as ISO text, one file per table.
  for (const t of TABLES) {
    if (t === "settings") continue;
    const rows = (t === "photos" ? photoMeta : S.data[t]).map((r) => {
      const o = { ...r };
      for (const k of ["createdAt", "startedAt", "date", "takenAt", "loadedAt", "expiry"]) if (typeof o[k] === "number") o[k] = iso(o[k]);
      if (t === "labGuides") { o.items = o.items?.length; o.versions = o.versions?.length; }
      return o;
    });
    if (rows.length) files.push({ name: `csv/${t}.csv`, data: csv(rows) });
  }
  for (const p of S.data.photos) if (p.blob) files.push({ name: photoMeta.find((m) => m.id === p.id).file, data: p.blob });
  for (const g of S.data.labGuides) for (const v of g.versions) files.push({ name: `lab-guides/${guideFileName(g, v)}`, data: labGuidePDF(g, v) });
  files.push({ name: "README.txt", data: README });
  const zip = await makeZip(files);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "").replace(/^(\d{8})/, "$1-");
  return { blob: zip, name: `analog-companion-${stamp}.zip` };
}

export async function restoreFrom(file) {
  const entries = await readZip(file);
  const db = entries.get("database.json");
  if (!db) throw new Error("no database.json");
  const json = JSON.parse(new TextDecoder().decode(db));
  if (json.format !== FORMAT) throw new Error("wrong format");
  const data = json.data;
  data.photos = (data.photos ?? []).map((p) => {
    const bytes = entries.get(p.file);
    const { file: _f, ...rest } = p;
    return { ...rest, blob: bytes ? new Blob([bytes], { type: p.file.endsWith(".png") ? "image/png" : "image/jpeg" }) : null };
  });
  await replaceEverything(data, json.prefs);
}

/** Opens the share sheet on iPhone (Save to Files › iCloud Drive), or downloads. */
export async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

const README = `Analog Companion — export (web app)

database.json   every table, with the app preferences. "Restore from a backup" in Settings reads this zip back.
csv/            one spreadsheet per table (dates in ISO 8601, UTC).
photos/         images, one folder per sheet, roll or session.
lab-guides/     every saved version of every lab guide, as PDF.

How the tables link:
- sheets.rollId -> rolls.id        (120/135 frames belong to a roll)
- sheets.sessionId, rolls.sessionId -> sessions.id
- sheets.holderId -> holders.id     (4x5/8x10 holder used; holderCode like H01A)
- photos.ownerType + ownerId -> sheet / roll / session
- holderEvents.holderId -> holders.id, holderEvents.sheetId -> sheets.id
- labGuides.items[].sheetId / rollId; labGuides.versions[].rows = what each PDF line said
Times are in seconds; finalSeconds is the exposure to give, effectiveSeconds the time before reciprocity.
`;

/** Gear file (.json, made by tools/make-gear-file.mjs or "Export gear"): adds
 * cameras, lenses, accessories and holders without touching anything else.
 * Items already there (same name and format; holders: same code and format) are skipped. */
export async function importGear(file) {
  const json = JSON.parse(await file.text());
  if (json.format !== "analog-companion-gear") throw new Error("wrong format");
  const { S, save } = await import("./store.js");
  const { uid } = await import("./db.js");
  let added = 0;
  for (const table of ["cameras", "lenses", "accessories", "holders"]) {
    const have = new Set(S.data[table].map((x) => (table === "holders" ? x.code : x.name) + "|" + x.format));
    const fresh = (json.data[table] ?? []).filter((x) => !have.has((table === "holders" ? x.code : x.name) + "|" + x.format)).map((x) => ({ ...x, id: uid() }));
    if (fresh.length) { await save(table, ...fresh); added += fresh.length; }
  }
  return added;
}

/** The gear registered on this device as a gear file (to pass to another device or keep). */
export function exportGear() {
  const data = Object.fromEntries(["cameras", "lenses", "accessories", "holders"].map((t) => [t, S.data[t].map((x) => (t === "holders"
    ? { ...x, sides: { A: { status: "empty", filmName: "", filmSeedID: "", loadedAt: null }, B: { status: "empty", filmName: "", filmSeedID: "", loadedAt: null } } } : x))]));
  const blob = new Blob([JSON.stringify({ format: "analog-companion-gear", version: 1, data }, null, 1)], { type: "application/json" });
  return { blob, name: "analog-companion-gear.json" };
}
