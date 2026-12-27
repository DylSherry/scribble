/* Everything she makes lives in IndexedDB on the device.
   art      drawings she has started: { id, title, updated, paint, line, thumb, finished }
   pages    pages to colour. Her own: { id, title, folder, added, line, thumb }. Built-in ones only appear here once filed: { id, folder }
   folders  { id, name, added } */
const NAMES = ['art', 'pages', 'folders'], mem = Object.fromEntries(NAMES.map(n => [n, new Map()]));
const db = new Promise(ok => { try {
  const r = indexedDB.open('scribble', 2);
  r.onupgradeneeded = () => { for (const n of NAMES) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => ok(null);
} catch { ok(null); } });
const run = async (name, mode, fn) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction(name, mode), r = fn(t.objectStore(name)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
const table = n => ({
  all: async () => (await db) ? run(n, 'readonly', s => s.getAll()) : [...mem[n].values()],
  get: async id => (await db) ? run(n, 'readonly', s => s.get(id)) : mem[n].get(id),
  put: async a => { (await db) ? await run(n, 'readwrite', s => s.put(a)) : mem[n].set(a.id, a); },
  del: async id => { (await db) ? await run(n, 'readwrite', s => s.delete(id)) : mem[n].delete(id); }
});
export const Art = table('art'), MyPages = table('pages'), Folders = table('folders');
export const durable = async () => !!(await db);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
