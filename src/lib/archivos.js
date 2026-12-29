// Archivos de memorandum: en demo se guardan en el navegador; con Supabase en el bucket "memorandos".
import { NUBE } from './modoDatos';

const abrir = () => new Promise((ok, mal) => { const r = indexedDB.open('segip_archivos', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
export async function guardarArchivo(clave, file) {
  if (NUBE) { const { supa } = await import('./nube'); const { error } = await supa().storage.from('memorandos').upload(clave, file); if (error) throw error; return; }
  const d = await abrir(); await new Promise((ok, mal) => { const t = d.transaction('a', 'readwrite'); t.objectStore('a').put(file, clave); t.oncomplete = ok; t.onerror = () => mal(t.error); });
}
export async function verArchivo(clave) {
  if (NUBE) { const { supa } = await import('./nube'); const { data } = await supa().storage.from('memorandos').createSignedUrl(clave, 300); if (data) window.open(data.signedUrl, '_blank'); return; }
  const d = await abrir();
  const f = await new Promise((ok) => { const r = d.transaction('a').objectStore('a').get(clave); r.onsuccess = () => ok(r.result); });
  if (f) window.open(URL.createObjectURL(f), '_blank');
}
