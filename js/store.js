// Local-first storage: one IndexedDB record, with localStorage as a fallback.
// Nothing is sent anywhere. Moving between devices is done by export/import.
const DB = "goldquest", STORE = "kv", KEY = "save", LS = "goldquest-v3";

function open() {
  return new Promise((res, rej) => {
    if (!("indexedDB" in self)) return rej(new Error("no indexedDB"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
let dbp = null;
const db = () => (dbp ||= open());

function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), r = fn(t.objectStore(STORE));
    t.oncomplete = () => res(r?.result);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}

export async function load() {
  try {
    const v = await tx("readonly", s => s.get(KEY));
    if (v) return v;
  } catch (e) { /* fall through */ }
  try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (e) { return null; }
}

let chain = Promise.resolve();
/** Saves run one after another, so an older save never lands after a newer one. */
export function save(state) {
  const copy = JSON.parse(JSON.stringify(state));
  chain = chain.then(async () => {
    try { await tx("readwrite", s => s.put(copy, KEY)); return "idb"; }
    catch (e) { localStorage.setItem(LS, JSON.stringify(copy)); return "local"; }
  });
  return chain;
}

export async function wipe() {
  try { await tx("readwrite", s => s.delete(KEY)); } catch (e) {}
  try { localStorage.removeItem(LS); } catch (e) {}
}

/** Ask the browser not to clear our data when space runs low. */
export async function persist() {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}
