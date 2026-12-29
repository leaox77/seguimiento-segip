import { NUBE } from './modoDatos.js';
import { useSyncExternalStore } from 'react';

// Cajeros EDA (emision documental automatizada): sin operador, se identifican por su ubicacion.
const KEY = 'segip_eda_v1';
const vacio = () => ({ tx: [], cargas: [] });
let cache = null; let ver = 0; const subs = new Set();
export function getEDA() {
  if (cache) return cache;
  if (NUBE) return (cache = vacio());
  try { cache = JSON.parse(localStorage.getItem(KEY) || 'null') || ejemplo(); } catch (e) { cache = ejemplo(); }
  return cache;
}
const persistir = () => { if (!NUBE) try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* sin almacenamiento */ } ver++; subs.forEach(f => f()); };
export const alCambiarEDA = f => { subs.add(f); return () => subs.delete(f); };
export const versionEDA = () => ver;
export function useEDA() { useSyncExternalStore(alCambiarEDA, versionEDA); return getEDA(); }

const txt = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const p2 = n => String(n).padStart(2, '0');
const valor = (f, k) => { const key = Object.keys(f).find(c => txt(c).toUpperCase() === k); return key ? f[key] : ''; };

export function fechaHora(v) {
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400) * 1000); return { fecha: d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()), hora: p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) }; }
  const s = txt(v); let m;
  if ((m = s.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/))) return { fecha: m[1] + '-' + m[2] + '-' + m[3], hora: p2(m[4]) + ':' + m[5] };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/))) return { fecha: m[3] + '-' + p2(m[2]) + '-' + p2(m[1]), hora: m[4] ? p2(m[4]) + ':' + m[5] : '' };
  return null;
}
const seg = h => {
  if (typeof h === 'number') return Math.round((h % 1) * 86400);
  const m = txt(h).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0)) : null;
};
export const nombreCorto = o => txt(o).split(/,| UBICAD| CALLE | EDIFICIO | AV\. | AVENIDA /)[0].trim();
export function fmtDur(s) { return s == null ? '-' : Math.floor(s / 60) + ':' + p2(s % 60) + ' min'; }

// hojas = salida de leerArchivo/leerLibro. Solo se leen las hojas EDA.
export function parseEDA(hojas) {
  const hs = hojas.filter(h => /EDA/i.test(h.nombre)); const deptoDe = {}; const out = [];
  hs.forEach(h => h.filas.forEach(f => { const d = txt(valor(f, 'DEPARTAMENTO')); const o = nombreCorto(valor(f, 'OFICINA')); if (d && o) deptoDe[o] = d; }));
  hs.forEach(h => {
    const doc = /LICENCIA/i.test(h.nombre) ? 'LC' : 'CI';
    h.filas.forEach(f => {
      const fh = fechaHora(valor(f, 'FECHA_EMISION')); const oficina = nombreCorto(valor(f, 'OFICINA'));
      if (!fh || !oficina) return;
      const ini = seg(valor(f, 'HORA_INICIO_TRAMITE')); const fin = seg(valor(f, 'HORA_FIN_TRAMITE'));
      let dur = ini != null && fin != null ? fin - ini : null; if (dur != null && dur < 0) dur += 86400; if (dur != null && dur > 3600) dur = null;
      out.push({ doc, depto: txt(valor(f, 'DEPARTAMENTO')) || deptoDe[oficina] || 'SIN DEPARTAMENTO', oficina, operador: txt(valor(f, 'OPERADOR')), fecha: fh.fecha, hora: fh.hora, dur, tramite: txt(valor(f, 'TIPO_TRAMITE')) || 'SIN TIPO', categoria: txt(valor(f, 'CATEGORIA')), cedula: txt(valor(f, 'NUMERO_CEDULA')), trans: txt(valor(f, 'NUMERO_TRANSACCION')) });
    });
  });
  return out;
}

const clave = t => t.trans || [t.doc, t.cedula, t.fecha, t.hora].join('|');
export const claveEDA = clave;
export function hidratarEDA(d) { cache = { tx: d.tx || [], cargas: d.cargas || [] }; ver++; }
export function cargarEDA(tx, archivo) {
  const E = getEDA(); const ya = new Set(E.tx.map(clave)); let nuevas = 0; let repetidas = 0;
  tx.forEach(t => { if (ya.has(clave(t))) { repetidas++; } else { ya.add(clave(t)); E.tx.push(t); nuevas++; } });
  E.cargas.push({ archivo: archivo || '', fecha: new Date().toISOString(), nuevas, repetidas });
  persistir(); return { nuevas, repetidas };
}
export function limpiarEDA() { cache = vacio(); persistir(); }

export const fechasEDA = tx => [...new Set(tx.map(t => t.fecha))].sort();
export function filtrarEDA(tx, f = {}) {
  const q = txt(f.q).toUpperCase();
  return tx.filter(t => (!f.fecha || t.fecha === f.fecha) && (!f.dep || t.depto === f.dep) && (!f.doc || t.doc === f.doc) && (!q || (t.oficina + ' ' + t.operador).toUpperCase().includes(q)));
}
export function porCajero(tx) {
  const m = {};
  tx.forEach(t => {
    const c = m[t.oficina] = m[t.oficina] || { oficina: t.oficina, depto: t.depto, codigos: [], total: 0, ci: 0, lc: 0, _d: 0, _n: 0, primera: '', ultima: '' };
    c.total++; if (t.doc === 'LC') c.lc++; else c.ci++;
    if (t.operador && !c.codigos.includes(t.operador)) c.codigos.push(t.operador);
    if (t.dur != null) { c._d += t.dur; c._n++; }
    if (t.hora && (!c.primera || t.hora < c.primera)) c.primera = t.hora;
    if (t.hora && (!c.ultima || t.hora > c.ultima)) c.ultima = t.hora;
  });
  return Object.values(m).map(c => ({ oficina: c.oficina, depto: c.depto, codigos: c.codigos, total: c.total, ci: c.ci, lc: c.lc, primera: c.primera, ultima: c.ultima, durProm: c._n ? Math.round(c._d / c._n) : null })).sort((a, b) => b.total - a.total);
}
export function porHora(tx) {
  const hs = tx.filter(t => t.hora).map(t => +t.hora.slice(0, 2)); if (!hs.length) return [];
  const a = Math.min(...hs); const b = Math.max(...hs); const out = [];
  for (let h = a; h <= b; h++) out.push({ hora: p2(h) + ':00', ci: 0, lc: 0, total: 0 });
  tx.forEach(t => { if (!t.hora) return; const r = out[+t.hora.slice(0, 2) - a]; r.total++; if (t.doc === 'LC') r.lc++; else r.ci++; });
  return out;
}
export function porTramite(tx) {
  const m = {};
  tx.forEach(t => { const k = t.doc + '|' + t.tramite + '|' + t.categoria; m[k] = m[k] || { doc: t.doc, tramite: t.tramite, categoria: t.categoria, n: 0 }; m[k].n++; });
  return Object.values(m).sort((x, y) => y.n - x.n);
}
export function resumenEDA(tx) {
  const d = tx.filter(t => t.dur != null); const h = porHora(tx).sort((x, y) => y.total - x.total)[0];
  return { total: tx.length, ci: tx.filter(t => t.doc === 'CI').length, lc: tx.filter(t => t.doc === 'LC').length, cajeros: new Set(tx.map(t => t.oficina)).size, durProm: d.length ? Math.round(d.reduce((s, t) => s + t.dur, 0) / d.length) : null, horaPico: h && h.total ? h.hora : '-' };
}

// emisiones de ejemplo (inventadas) de ayer, para ver la pantalla con datos
function ejemplo() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  const fecha = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const cajeros = [['LA PAZ', 'ED10 LA PAZ CENTRO', 'EDA1'], ['LA PAZ', 'EL ALTO', 'EDA2'], ['SANTA CRUZ', 'ED10 SANTA CRUZ', 'EDA3'], ['COCHABAMBA', 'ED10 COCHABAMBA', 'EDA4']];
  const tx = [];
  for (let i = 0; i < 90; i++) {
    const c = cajeros[(i * 7) % cajeros.length], doc = i % 3 === 0 ? 'LC' : 'CI';
    tx.push({ doc, depto: c[0], oficina: c[1], operador: c[2], fecha, hora: p2(8 + (i % 9)) + ':' + p2((i * 13) % 60), dur: 120 + (i * 17) % 200, tramite: i % 4 ? 'DUPLICADO' : 'RENOVACION', categoria: doc === 'LC' ? 'ABC'[i % 3] : '', cedula: String(3000000 + i * 4157), trans: 'DEMO' + (1000 + i) });
  }
  return { tx, cargas: [{ archivo: 'datos de ejemplo', fecha, nuevas: tx.length, repetidas: 0 }] };
}
