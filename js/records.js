// The log (sheets, roll frames, rolls, sessions), holder actions and lab-guide rows.
// Same rules as the native app (LogSheetView, HolderActions, LabPDF).
import { S, save, byId, prefs, setPref, filmByName } from "./store.js";
import { uid } from "./db.js";
import { TimeFormat, Fmt, isSheetFormat } from "./core.js";
import { t } from "./i18n.js";

export const LOCATIONS = ["inHolder", "awaitingLab", "atLab", "developed", "archived"];
export const locationLabel = (l) => t({ inHolder: "In holder / camera", awaitingLab: "Awaiting lab", atLab: "At lab", developed: "Developed", archived: "Archived" }[l] ?? l);
export const PROCESSES = ["normal", "push", "pull"];
export const processLabel = (p) => t(p === "push" ? "Push" : p === "pull" ? "Pull" : "Normal");
export const devText = (process, stops) => (process === "normal" || !process ? "Normal" : `${process === "push" ? "Push" : "Pull"} ${Fmt.trim(stops || 0)}`);

// MARK: labels

export const isFrame = (s) => !isSheetFormat(s.format);
export const sheetPosition = (s) =>
  isFrame(s) ? t("{0} · frame {1}", s.rollCode, s.frameNumber) : s.holderCode || "—";
export const sheetTitle = (s) => s.subject || s.sheetNumber || (isFrame(s) ? t("Frame {0}", s.frameNumber) : t("Sheet"));
export const sessionTitle = (x) => x.name || t("Session");
export const framesOf = (roll) => S.data.sheets.filter((s) => s.rollId === roll.id && !s.isHidden).sort((a, b) => a.frameNumber - b.frameNumber);
export const sheetsOfSession = (x) => S.data.sheets.filter((s) => s.sessionId === x.id && !s.isHidden && !s.rollId);
export const rollsOfSession = (x) => S.data.rolls.filter((r) => r.sessionId === x.id && !r.isHidden);

// MARK: numbering (Settings › Sheet numbering)

export const formatNumber = (n) => (prefs.numberPrefix || "") + String(n).padStart(Math.max(1, Math.min(prefs.numberDigits || 4, 8)), "0");
/** Next free number, skipping any already used; advances the counter. null when off. */
export function takeNextNumber() {
  if (!prefs.autoNumber) return null;
  const used = new Set(S.data.sheets.map((s) => s.sheetNumber));
  let n = Math.max(1, prefs.nextNumber || 1);
  while (used.has(formatNumber(n))) n++;
  setPref("nextNumber", n + 1);
  return formatNumber(n);
}

// MARK: saving a log from the Field

/** The session of the last log (less than 12 h ago) is offered first. */
export function defaultSessionId() {
  const last = [...S.data.sheets].filter((s) => !s.isHidden).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!last || Date.now() - last.createdAt > 12 * 3600 * 1000) return "";
  const id = last.sessionId || (last.rollId && byId("rolls", last.rollId)?.sessionId) || "";
  const s = id && byId("sessions", id);
  return s && !s.isHidden ? id : "";
}

/** Problem that blocks a log (frame already logged, holder already exposed), or null. */
export function logProblem(draft) {
  if (!isSheetFormat(draft.format)) {
    const roll = S.data.rolls.find((r) => r.code === draft.rollCode && r.format === draft.format && !r.isHidden);
    if (roll && framesOf(roll).some((f) => f.frameNumber === draft.frameNumber)) return t("Frame {0} is already logged on {1}.", draft.frameNumber, roll.code);
  } else {
    const side = findSide(draft.format, draft.holderCode);
    if (side && side.info.status === "exposed") return t("{0} is already exposed. Unload and reload it in Gear first.", draft.holderCode);
  }
  return null;
}

export async function saveLog(draft, { subject, notes, date, sessionId, newSessionName, coords }) {
  const r = draft.result, m = draft.model;
  const sheet = {
    id: uid(), sheetNumber: "", createdAt: date, subject: subject.trim(), notes: notes.trim(), format: draft.format,
    cameraName: draft.cameraName, lensName: draft.lensName, focalLengthMm: draft.focalMm,
    holderCode: draft.holderCode, rollCode: draft.rollCode, frameNumber: draft.frameNumber,
    filmId: draft.filmId, filmName: draft.filmName, filmISO: draft.filmISO, exposureIndex: draft.filmISO,
    meteredSeconds: r.input.meteredSeconds, meteredAperture: draft.meteredAperture,
    filterName: draft.filterName, filterStops: r.filterStops, bellowsExtensionMm: draft.extensionMm, bellowsStops: r.bellowsStops,
    apertureStops: r.apertureStops, effectiveSeconds: r.effectiveSeconds,
    reciprocityModelID: m.id === "none" ? "" : m.id, reciprocityModelLabel: m.id === "none" ? "" : m.label,
    reciprocitySource: m.id === "none" ? "" : m.source, reciprocityReference: m.reference ?? "",
    finalSeconds: r.finalSeconds, finalAperture: draft.meteredAperture, devAdjustmentPercent: r.devAdjustmentPercent ?? 0,
    warnings: draft.warnings.join(","),
    latitude: coords?.latitude ?? null, longitude: coords?.longitude ?? null, gpsAccuracy: coords?.accuracy ?? null, placeName: "",
    location: "inHolder", developedNotes: "", archiveFolder: "", archivePosition: "", scanTag: "",
    devProcess: "normal", devStops: 0, devNotes: "", rollId: "", sessionId: "", holderId: "", isHidden: false,
  };
  // Session: chosen, or a new one typed in.
  let sessionIdFinal = sessionId || "";
  if (newSessionName.trim()) {
    const x = { id: uid(), name: newSessionName.trim(), startedAt: date, place: "", notes: "", indexCode: "", archiveFolder: "", archiveLocation: "", scanTag: "", isHidden: false };
    await save("sessions", x);
    sessionIdFinal = x.id;
  }
  sheet.sessionId = sessionIdFinal;
  // 120/135: the roll is created on its first frame.
  if (!isSheetFormat(sheet.format)) {
    let roll = S.data.rolls.find((x) => x.code === sheet.rollCode && x.format === sheet.format && !x.isHidden);
    if (!roll) {
      roll = { id: uid(), code: sheet.rollCode, format: sheet.format, filmName: sheet.filmName, filmISO: sheet.filmISO,
        cameraName: sheet.cameraName, backName: sheet.holderCode, startedAt: date, notes: "",
        devProcess: "normal", devStops: 0, devNotes: "", location: "inHolder", archiveFolder: "", archivePosition: "", scanTag: "",
        sessionId: "", isHidden: false };
    }
    if (!roll.sessionId) roll.sessionId = sessionIdFinal;
    await save("rolls", roll);
    sheet.rollId = roll.id;
    sheet.sessionId = "";
  } else {
    sheet.sheetNumber = takeNextNumber() ?? "";
    await exposedBy(sheet);
  }
  await save("sheets", sheet);
  return sheet;
}

// MARK: holders (Gear › Holders)

export function findSide(format, code) {
  if (!code) return null;
  const h = S.data.holders.find((x) => x.format === format && x.code === code.slice(0, -1));
  const side = code.slice(-1);
  return h && h.sides[side] ? { holder: h, side, info: h.sides[side] } : null;
}

async function logEvent(holder, side, action, filmName, sheetId = "") {
  await save("holderEvents", { id: uid(), holderId: holder.id, side, action, date: Date.now(), filmName, sheetId });
}

export async function loadSide(holder, side, filmName, filmSeedID, stock) {
  holder.sides[side] = { status: "loaded", filmName, filmSeedID, loadedAt: Date.now() };
  await save("holders", holder);
  if (stock) await save("filmStock", { ...stock, quantity: Math.max(0, stock.quantity - 1) });
  await logEvent(holder, side, "load", filmName);
}

export async function exposeSide(holder, side) {
  holder.sides[side].status = "exposed";
  await save("holders", holder);
  await logEvent(holder, side, "expose", holder.sides[side].filmName);
}

export async function unloadSide(holder, side, returnToStock) {
  const info = holder.sides[side];
  if (returnToStock && info.filmName) {
    const item = S.data.filmStock.find((x) => x.filmName === info.filmName && x.format === holder.format);
    if (item) await save("filmStock", { ...item, quantity: item.quantity + 1 });
    else await save("filmStock", { id: uid(), filmSeedID: info.filmSeedID, filmName: info.filmName, format: holder.format, quantity: 1,
      expiry: null, storage: "", notes: "", isFavorite: false });
  }
  await logEvent(holder, side, "unload", info.filmName);
  holder.sides[side] = { status: "empty", filmName: "", filmSeedID: "", loadedAt: null };
  await save("holders", holder);
}

/** A saved sheet makes its holder side "exposed" (recording the film if it was empty). */
async function exposedBy(sheet) {
  const s = findSide(sheet.format, sheet.holderCode);
  if (!s) return;
  const info = s.info;
  if (info.status === "empty" || !info.filmName) {
    info.filmName = sheet.filmName;
    info.filmSeedID = sheet.filmId;
    if (!info.loadedAt) info.loadedAt = sheet.createdAt;
  }
  info.status = "exposed";
  sheet.holderId = s.holder.id;
  await save("holders", s.holder);
  await logEvent(s.holder, s.side, "expose", info.filmName, sheet.id);
}

// MARK: lab guides (rows, changes, codes)

export function nextGuideCode(now = new Date()) {
  const prefix = `LG-${now.getFullYear()}-`;
  const used = S.data.labGuides.map((g) => g.code).filter((c) => c?.startsWith(prefix)).map((c) => parseInt(c.slice(prefix.length), 10)).filter((n) => n > 0);
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(3, "0");
}

const filmText = (name, iso) => (!name ? "—" : iso > 0 ? `${name} (EI ${iso})` : name);
const processText = (spec) => (!spec ? "—" : spec.type === "colorNegative" ? "C-41" : "B&W");
const shortDate = (d) => new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).replace(",", "");

function sheetRowID(s, sheets) {
  const base = s.holderCode || "—";
  if (s.sheetNumber) return s.holderCode ? `${s.sheetNumber} (${s.holderCode})` : s.sheetNumber;
  const twins = sheets.filter((x) => !x.sheetNumber && x.holderCode === s.holderCode);
  return twins.length > 1 ? `${base} · ${shortDate(s.createdAt)}` : base;
}

/** One row per sheet or roll, as printed on the PDF (in English, for the lab). */
export function guideRows(guide) {
  const sheets = guide.items.map((i) => i.sheetId && byId("sheets", i.sheetId)).filter(Boolean);
  const rows = [];
  for (const item of guide.items) {
    if (item.sheetId) {
      const s = byId("sheets", item.sheetId);
      if (!s) continue;
      const spec = filmByName(s.filmName);
      const color = spec?.type === "colorNegative";
      const notes = [s.devNotes];
      if (s.finalSeconds >= 1) notes.push(`Long exposure ${TimeFormat.display(s.finalSeconds)}`);
      rows.push({ itemId: item.id, id: sheetRowID(s, sheets), format: s.format, film: filmText(s.filmName, s.exposureIndex), process: processText(spec),
        dev: devText(s.devProcess, s.devStops), adj: color || Math.round(s.devAdjustmentPercent) === 0 ? "—" : Fmt.percent(s.devAdjustmentPercent),
        notes: notes.filter(Boolean).join(". ") });
    } else if (item.rollId) {
      const r = byId("rolls", item.rollId);
      if (!r) continue;
      const spec = filmByName(r.filmName);
      const color = spec?.type === "colorNegative";
      const frames = framesOf(r);
      const adj = frames.length ? Math.min(...frames.map((f) => f.devAdjustmentPercent || 0)) : 0;
      rows.push({ itemId: item.id, id: r.code, format: r.format, film: filmText(r.filmName, r.filmISO), process: processText(spec),
        dev: devText(r.devProcess, r.devStops), adj: color || Math.round(adj) === 0 ? "—" : Fmt.percent(adj),
        notes: [`${frames.length} frames`, r.devNotes].filter(Boolean).join(". ") });
    }
  }
  return rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export const latestVersion = (g) => g.versions.reduce((a, b) => (!a || b.n > a.n ? b : a), null);

/** What changed since the last saved version: "H02A: Normal → Push 1". */
export function guideChanges(guide) {
  const last = latestVersion(guide);
  if (!last) return [];
  const old = last.rows, now = guideRows(guide);
  const before = new Map(old.map((r) => [r.id, r])), after = new Map(now.map((r) => [r.id, r]));
  const lines = [];
  for (const r of now) {
    const o = before.get(r.id);
    if (!o) { lines.push(`${r.id} added`); continue; }
    const parts = [];
    if (o.dev !== r.dev) parts.push(`${o.dev} → ${r.dev}`);
    if (o.adj !== r.adj) parts.push(`dev. adj. ${o.adj} → ${r.adj}`);
    if (o.film !== r.film) parts.push(`film ${o.film} → ${r.film}`);
    if (o.notes !== r.notes) parts.push("notes changed");
    if (parts.length) lines.push(`${r.id}: ${parts.join(", ")}`);
  }
  for (const o of old) if (!after.has(o.id)) lines.push(`${o.id} removed`);
  return lines;
}

export async function addGuideVersion(guide, note) {
  const n = (guide.versions.length ? Math.max(...guide.versions.map((v) => v.n)) : 0) + 1;
  guide.versions.push({ n, createdAt: Date.now(), changeNote: note, rows: guideRows(guide), photographer: prefs.photographer || "" });
  await save("labGuides", guide);
}

/** "Back from the lab": every sheet and roll of the guide becomes Developed; the guide Returned. */
export async function markGuideReturned(guide) {
  for (const i of guide.items) {
    const table = i.sheetId ? "sheets" : "rolls";
    const rec = byId(table, i.sheetId || i.rollId);
    if (rec) await save(table, { ...rec, location: "developed" });
  }
  guide.status = "returned";
  await save("labGuides", guide);
}
