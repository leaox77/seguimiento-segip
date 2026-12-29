import { NUBE } from './modoDatos.js';
import { useSyncExternalStore } from 'react';

const KEY = 'segip_parametros_v1';
const DESC = [
  [/mega/i, 'Oficina de muy alto volumen, con varias líneas de atención.', 15, null],
  [/inter/i, 'Oficina de volumen medio con equipo estable.', 6, 14],
  [/peque/i, 'Oficina de bajo volumen con equipo reducido.', 2, 5],
  [/mono/i, 'Oficina que emite un solo tipo de documento.', 1, 3],
];
const mk = (id, nombre, descripcion, documento, medida, periodo, extra = {}) => ({ id, nombre, descripcion, documento, medida, periodo, alto: 100, medio: 60, objetivo: null, visible: true, sistema: false, ...extra });
const INDIC0 = [
  mk('cumplimiento', 'Cumplimiento de meta', 'Producción total frente a la meta. Sus umbrales definen Alto / Medio / Bajo en todo el sistema.', 'total', 'porcentaje_meta', 'ultimo_dia', { sistema: true }),
  mk('total', 'Total emitido', 'Documentos emitidos en el último día.', 'total', 'cantidad', 'ultimo_dia'),
  mk('ci', 'CI (cédula de identidad)', 'Cédulas de identidad emitidas en el último día.', 'ci', 'cantidad', 'ultimo_dia'),
  mk('cie', 'CIE (cédula de extranjero)', 'Cédulas de identidad de extranjero emitidas en el último día.', 'cie', 'cantidad', 'ultimo_dia'),
  mk('lc', 'LC (licencias)', 'Licencias de conducir emitidas en el último día.', 'lc', 'cantidad', 'ultimo_dia'),
  mk('prom', 'Promedio por operador', 'Emisiones promedio por operador y día en el mes.', 'total', 'promedio_operador', 'mes'),
];
let ver = 0; let cache = null; let refTipos = null;
const subs = new Set();
const defecto = () => ({ _init: false, metaGlobal: { modo: 'operador', base: 60, porcentaje: 100, extra: 0 }, metasTipo: {}, metasOficina: {}, tipos: [], emision: { oficinas: {}, operadores: {} }, indicadores: INDIC0.map(x => ({ ...x })) });
const persistir = () => { if (!NUBE) try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* sin almacenamiento */ } };
export function hidratarParametros(v) { const d = defecto(); cache = v ? { ...d, ...v, emision: { ...d.emision, ...(v.emision || {}) } } : d; ver++; }
export function getParams() {
  if (cache) return cache;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
  const d = defecto();
  cache = s ? { ...d, ...s, emision: { ...d.emision, ...(s.emision || {}) } } : d;
  return cache;
}
const sincronizar = () => { if (refTipos) { refTipos.length = 0; getParams().tipos.forEach(t => refTipos.push(t.id)); } };
export function guardar(fn) {
  const P = JSON.parse(JSON.stringify(getParams()));
  fn(P); cache = P; persistir(); ver++; sincronizar(); subs.forEach(f => f());
}
export function restablecer() { cache = null; try { localStorage.removeItem(KEY); } catch (e) { /* nada */ } const P = getParams(); P._init = false; asegurarTipos(refTipos || [], 60); ver++; subs.forEach(f => f()); }
export function asegurarTipos(arr, base) {
  refTipos = arr; const P = getParams(); let c = false;
  if (!P._init) { P.metaGlobal.base = base; P._init = true; c = true; }
  arr.slice().forEach(n => { if (!P.tipos.find(t => t.id === n)) { const d = DESC.find(x => x[0].test(n)) || [0, '', 1, null]; P.tipos.push({ id: n, descripcion: d[1], minOp: d[2], maxOp: d[3] }); c = true; } });
  if (c) persistir(); sincronizar();
}
export const versionParams = () => ver;
export const alCambiar = f => { subs.add(f); return () => subs.delete(f); };
export function useParams() { useSyncExternalStore(alCambiar, () => ver); return getParams(); }

export function calcMeta(c, n) {
  const k = Math.max(n, 1);
  const bruto = (c.modo === 'fija' ? Number(c.base) : Number(c.base) * k) * Number(c.porcentaje) / 100 + Number(c.extra || 0);
  return Math.round(bruto * 10) / 10;
}
export function metaDeOficina(of, nOps) {
  const P = getParams(); let c = P.metasOficina[of.id]; let origen = 'Oficina';
  if (!c || c.modo === 'heredar') { c = P.metasTipo[of.tipo]; origen = 'Tipo ' + (of.tipo || ''); }
  if (!c || c.modo === 'heredar') { c = P.metaGlobal; origen = 'General'; }
  const n = Math.max(nOps, 1); const meta = calcMeta(c, n);
  return { meta, porOp: meta / n, origen, cfg: c };
}
export const metaPorOperador = (of, nOps) => metaDeOficina(of, nOps).porOp;
export function resumenRegla(c) {
  if (!c || c.modo === 'heredar') return 'Hereda de un nivel superior';
  const base = c.modo === 'fija' ? c.base + ' fija por día' : c.base + ' × operadores';
  return base + (Number(c.porcentaje) !== 100 ? ' × ' + c.porcentaje + '%' : '') + (Number(c.extra) ? ' + ' + c.extra : '');
}
export function umbralesEstado() {
  const i = getParams().indicadores.find(x => x.id === 'cumplimiento') || { alto: 100, medio: 60 };
  return { alto: Number(i.alto), medio: Number(i.medio) };
}
export function emiteDoc(oficinaId, operadorId, doc) {
  const E = getParams().emision; const o = E.operadores[operadorId];
  if (o && o[doc] !== undefined) return o[doc];
  const f = E.oficinas[oficinaId];
  if (f && f[doc] !== undefined) return f[doc];
  return true;
}
