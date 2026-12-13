// App data in memory (loaded once from IndexedDB), preferences (localStorage),
// seed data (films, filters, catalog) and change notification. The app starts
// with no gear: each person adds their own (or imports a gear file in Settings).
import * as db from "./db.js";
import { setLanguage } from "./i18n.js";
import { emptySide, newHolder as holderRecord } from "./gearSeed.js";

export const S = {
  ready: false,
  seeds: { films: [], filters: [], catalog: null },
  data: Object.fromEntries(db.TABLES.map((t) => [t, []])),
};

// MARK: change notification (the root re-renders; data is small)

const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
let scheduled = false;
export function notify() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; listeners.forEach((fn) => fn()); });
}

// MARK: preferences

const PREF_DEFAULTS = {
  lang: "auto", theme: "auto", stopIncrement: "third", bellowsInches: false, imperialDistances: false,
  photographer: "", email: "", labName: "", coc: {},
  autoNumber: false, numberPrefix: "", numberDigits: 4, nextNumber: 1, archiveNotes: "",
  welcomeDone: false, timerSound: true, timerWake: true,
};
export const prefs = { ...PREF_DEFAULTS, ...JSON.parse(localStorage.getItem("prefs") || "{}") };
export function setPref(key, value) {
  prefs[key] = value;
  localStorage.setItem("prefs", JSON.stringify(prefs));
  if (key === "lang") setLanguage(value);
  if (key === "theme") applyTheme();
  notify();
}
export function replacePrefs(p) {
  Object.assign(prefs, PREF_DEFAULTS, p);
  localStorage.setItem("prefs", JSON.stringify(prefs));
  setLanguage(prefs.lang); applyTheme();
}
export function applyTheme() {
  const el = document.documentElement;
  el.dataset.theme = prefs.theme;
  const dark = prefs.theme === "dark" || prefs.theme === "night" ||
    (prefs.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", prefs.theme === "night" ? "#000000" : dark ? "#1D1A17" : "#F1ECE3");
}

/** Circle of confusion of a format (Settings › Sizes overrides the usual value). */
export const cocFor = (format, fallback) => (prefs.coc?.[format] > 0 ? prefs.coc[format] : fallback);

// MARK: loading

export async function load() {
  setLanguage(prefs.lang);
  applyTheme();
  const get = (n) => fetch(`data/${n}.json`).then((r) => r.json());
  const [films, filters, catalog] = await Promise.all([get("films"), get("filters"), get("catalog")]);
  S.seeds = { films: films.films, filters: filters.filters, catalog };
  for (const t of db.TABLES) S.data[t] = await db.getAll(t);
  S.ready = true;
  notify();
}

export { emptySide };
export const newHolder = (code, brand, format) => holderRecord(db.uid(), code, brand, format);

// MARK: writing

export async function save(table, ...records) {
  const list = S.data[table];
  for (const r of records) {
    if (!r.id) r.id = db.uid();
    const i = list.findIndex((x) => x.id === r.id);
    if (i >= 0) list[i] = r; else list.push(r);
  }
  notify();
  await db.put(table, ...records);
  return records[0];
}

export async function remove(table, id) {
  S.data[table] = S.data[table].filter((x) => x.id !== id);
  notify();
  await db.del(table, id);
}

export const byId = (table, id) => S.data[table].find((x) => x.id === id);
export const visible = (table) => S.data[table].filter((x) => !x.isHidden);

export async function replaceEverything(data, newPrefs) {
  await db.replaceAll(data);
  for (const t of db.TABLES) S.data[t] = data[t] ?? [];
  if (newPrefs) replacePrefs(newPrefs);
  photoURLs.clear();
  notify();
}

// MARK: photos (Blob in IndexedDB, object URL cached)

const photoURLs = new Map();
export function photoURL(photo) {
  if (!photo?.blob) return "";
  if (!photoURLs.has(photo.id)) photoURLs.set(photo.id, URL.createObjectURL(photo.blob));
  return photoURLs.get(photo.id);
}
export const photosOf = (ownerType, ownerId) =>
  S.data.photos.filter((p) => p.ownerType === ownerType && p.ownerId === ownerId).sort((a, b) => a.takenAt - b.takenAt);

/** Resizes to 2560 px on the long side (as the native app) and stores it as JPEG. */
export async function addPhoto(file, ownerType, ownerId, kind = "reference") {
  const blob = await shrink(file, 2560);
  return save("photos", { id: db.uid(), ownerType, ownerId, kind, takenAt: Date.now(), caption: "", blob });
}

async function shrink(file, max) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.type === "image/jpeg") return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

// MARK: lookups used by several tabs

export const filmById = (id) => S.seeds.films.find((f) => f.id === id);
export const filmByName = (name) => S.seeds.films.find((f) => f.name === name);
