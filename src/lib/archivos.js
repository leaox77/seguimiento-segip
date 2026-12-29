// Guarda los archivos (memorandums) en el navegador. Con Supabase pasa a Storage.
const abrir = () => new Promise((ok, mal) => { const r = indexedDB.open('segip_archivos', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
export async function guardarArchivo(clave, file) { const d = await abrir(); return new Promise((ok, mal) => { const t = d.transaction('a', 'readwrite'); t.objectStore('a').put(file, clave); t.oncomplete = ok; t.onerror = () => mal(t.error); }); }
export async function verArchivo(clave) {
  const d = await abrir();
  const f = await new Promise((ok) => { const r = d.transaction('a').objectStore('a').get(clave); r.onsuccess = () => ok(r.result); });
  if (f) window.open(URL.createObjectURL(f), '_blank');
}
