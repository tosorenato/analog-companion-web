// Tiny IndexedDB layer. Every table is an object store keyed by "id".
// Photos keep their image as a Blob in the "photos" store.

export const TABLES = [
  "cameras", "lenses", "accessories", "holders", "holderEvents", "filmStock", "gearLists", "checklists",
  "sessions", "rolls", "sheets", "photos", "labGuides", "settings",
];
const DB_NAME = "analog-companion";
const DB_VERSION = 1;
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const t of TABLES) if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = tx.onabort = () => reject(tx.error);
});

export async function getAll(table) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = db.transaction(table).objectStore(table).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function put(table, ...records) {
  const db = await open();
  const tx = db.transaction(table, "readwrite");
  for (const r of records) tx.objectStore(table).put(r);
  return done(tx);
}

export async function del(table, id) {
  const db = await open();
  const tx = db.transaction(table, "readwrite");
  tx.objectStore(table).delete(id);
  return done(tx);
}

/** Replaces every table (restore from backup). */
export async function replaceAll(data) {
  const db = await open();
  const tx = db.transaction(TABLES, "readwrite");
  for (const t of TABLES) {
    const store = tx.objectStore(t);
    store.clear();
    for (const r of data[t] ?? []) store.put(r);
  }
  return done(tx);
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
