// Adaptador "demo": todo vive en el navegador (localStorage + IndexedDB para los memorandos).
// Tiene exactamente la misma interfaz que el adaptador de Supabase (ver supabase.js).
import { sembrar } from './semilla.js';

const KEY = 'segip_ops_demo_v1';
const subs = new Set();
let S = null;

function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* sin espacio: sigue en memoria */ }
}
function cargar() {
  if (S) return S;
  try { const t = localStorage.getItem(KEY); if (t) S = JSON.parse(t); } catch { S = null; }
  if (!S || S.v !== 1) { S = sembrar(); guardar(); }
  return S;
}
const avisar = () => subs.forEach((f) => f());

// condicion de un campo: valor simple, o { gte, lte, gt, lt, in, neq, nulo }
function cumple(valor, cond) {
  if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
    if ('gte' in cond && !(valor >= cond.gte)) return false;
    if ('lte' in cond && !(valor <= cond.lte)) return false;
    if ('gt' in cond && !(valor > cond.gt)) return false;
    if ('lt' in cond && !(valor < cond.lt)) return false;
    if ('in' in cond && !cond.in.includes(valor)) return false;
    if ('neq' in cond && valor === cond.neq) return false;
    if ('nulo' in cond && (valor == null || valor === '') !== cond.nulo) return false;
    return true;
  }
  return valor === cond || (cond === null && valor == null);
}
const filtra = (filas, donde) => (donde ? filas.filter((r) => Object.entries(donde).every(([k, c]) => cumple(r[k], c))) : filas);

// ---- archivos (memorandos) en IndexedDB ----
function bd() {
  return new Promise((ok, mal) => {
    const q = indexedDB.open('segip_ops_archivos', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('f');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => mal(q.error);
  });
}
const archivo = {
  async guardar(file) {
    const ruta = 'memorandos/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + file.name.replace(/[^\w.-]+/g, '_');
    const d = await bd();
    await new Promise((ok, mal) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(file, ruta); t.oncomplete = ok; t.onerror = () => mal(t.error); });
    return ruta;
  },
  async url(ruta) {
    const d = await bd();
    const f = await new Promise((ok, mal) => { const q = d.transaction('f').objectStore('f').get(ruta); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); });
    return f ? URL.createObjectURL(f) : null;
  },
  async borrar(ruta) {
    const d = await bd();
    await new Promise((ok) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').delete(ruta); t.oncomplete = ok; t.onerror = ok; });
  },
};

export const demo = {
  nombre: 'demo',
  async list(tabla, { donde, orden, desc, limite } = {}) {
    let r = filtra(cargar()[tabla] || [], donde);
    if (orden) r = [...r].sort((a, b) => (a[orden] > b[orden] ? 1 : a[orden] < b[orden] ? -1 : 0) * (desc ? -1 : 1));
    if (limite) r = r.slice(0, limite);
    return r.map((x) => ({ ...x }));
  },
  async insert(tabla, filas) {
    const s = cargar(); const lista = Array.isArray(filas) ? filas : [filas];
    const t = s[tabla] || (s[tabla] = []);
    const nuevas = lista.map((f) => ({ ...f, ...(tabla === 'puestos' || tabla === 'config' ? {} : { id: ++s.seq }) }));
    nuevas.forEach((n) => t.push(n));
    guardar(); avisar();
    return nuevas.map((x) => ({ ...x }));
  },
  async update(tabla, donde, cambios) {
    const w = typeof donde === 'object' ? donde : { id: donde };
    const filas = filtra(cargar()[tabla] || [], w);
    filas.forEach((f) => Object.assign(f, cambios));
    guardar(); avisar();
    return filas.length;
  },
  async upsert(tabla, fila, clave) {
    const s = cargar(); const t = s[tabla] || (s[tabla] = []);
    const ex = t.find((r) => r[clave] === fila[clave]);
    if (ex) Object.assign(ex, fila); else t.push({ ...fila });
    guardar(); avisar();
  },
  async remove(tabla, donde) {
    const s = cargar(); const w = typeof donde === 'object' ? donde : { id: donde };
    const antes = (s[tabla] || []).length;
    const fuera = new Set(filtra(s[tabla] || [], w));
    s[tabla] = (s[tabla] || []).filter((r) => !fuera.has(r));
    // equivalente a "on delete cascade / set null" del esquema SQL
    if (tabla === 'oficinas') { const ids = new Set([...fuera].map((o) => o.id)); s.produccion = s.produccion.filter((p) => !ids.has(p.oficina_id)); s.asignaciones.forEach((a) => { if (ids.has(a.oficina_id)) a.oficina_id = null; }); }
    if (tabla === 'personas') { const ids = new Set([...fuera].map((p) => p.id)); s.asignaciones = s.asignaciones.filter((a) => !ids.has(a.persona_id)); s.memorandos = s.memorandos.filter((m) => !ids.has(m.persona_id)); s.produccion.forEach((p) => { if (ids.has(p.persona_id)) p.persona_id = null; }); }
    if (tabla === 'importaciones') { const ids = new Set([...fuera].map((p) => p.id)); s.produccion = s.produccion.filter((p) => !ids.has(p.importacion_id)); s.eda_tramites = s.eda_tramites.filter((p) => !ids.has(p.importacion_id)); }
    guardar(); avisar();
    return antes - s[tabla].length;
  },
  archivo,
  suscribir(f) { subs.add(f); return () => subs.delete(f); },
  reiniciar() { S = sembrar(); guardar(); avisar(); },
  vaciar() { S = sembrar({ vacio: true }); guardar(); avisar(); },
};
