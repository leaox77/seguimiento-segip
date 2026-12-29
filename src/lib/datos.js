import { NUBE } from './modoDatos.js';
// Vista de oficinas, operadores y produccion para Panel, Oficinas, Operadores, Historico y Catalogo.
// Todo sale del mismo almacen (operaciones/store.js): lo que se crea o carga se ve en todas las pantallas.
import { metaPorOperador, umbralesEstado, asegurarTipos, versionParams } from './parametros';
import { st, versionOps, actorActual, totalTipo, transaccion, hoy } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';

export const META = 60;
export const TIPOS = ['Megacentro', 'Intermedia', 'Pequena', 'Monofuncional'];
export const DEPARTAMENTOS = Object.values(DEPTOS);
export const ANIOS = Array.from({ length: 16 }, (_, i) => 2011 + i);
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
asegurarTipos(TIPOS, META);

let marca = null, cache = null;
function db() {
  const pf = actorActual();
  const m = versionOps() + '|' + (pf ? pf.persona.id : 0);
  if (cache && marca === m) return cache;
  marca = m;
  const s = st(), f = hoy();
  const ids = pf && !pf.nacional ? new Set(pf.oficinaIds) : null;
  const oficinas = s.oficinas.filter((o) => !ids || ids.has(o.id)).map((o) => ({ ...o, departamento: DEPTOS[o.dep], tipo: o.tipoOficina || (o.principal ? 'Intermedia' : 'Pequena'), fechaApertura: o.fechaApertura || '2011-07-01', historial: o.historial || [], porValidar: !!o.porValidar }));
  const vis = new Set(oficinas.map((o) => o.id));
  const porId = new Map(s.personas.map((p) => [p.id, p]));
  const operadores = s.asignaciones.filter((a) => a.puesto === 'operador' && a.desde <= f && (!a.hasta || a.hasta >= f) && vis.has(a.oficinaId) && porId.has(a.personaId))
    .map((a) => { const p = porId.get(a.personaId); return { id: p.id, nombre: p.nombre, carnet: p.ci, oficinaId: a.oficinaId, porValidar: !!p.porValidar }; });
  const produccion = s.produccion.filter((r) => vis.has(r.oficinaId)).map((r) => ({ fecha: r.fecha, operadorId: r.personaId, oficinaId: r.oficinaId, ci: totalTipo(r, 'CI'), cie: totalTipo(r, 'CIE'), lc: totalTipo(r, 'LC') })).filter((p) => p.ci + p.cie + p.lc > 0);
  cache = { oficinas, operadores, produccion, mensual: historico(oficinas, operadores) };
  return cache;
}
// historico mensual de ejemplo desde 2011 (inventado, siempre igual)
function historico(oficinas, operadores) {
  const n = {}; operadores.forEach((o) => { n[o.oficinaId] = (n[o.oficinaId] || 0) + 1; });
  const out = []; const ahora = new Date();
  for (const o of oficinas) {
    const ops = n[o.id] || 1;
    for (let a = 2011 + (o.id % 6); a <= ahora.getFullYear(); a++) for (let m = 1; m <= 12; m++) {
      if (a === ahora.getFullYear() && m > ahora.getMonth() + 1) break;
      const factor = 0.55 + (a - 2011) * 0.022 + ((o.id * 7 + m * 13 + a) % 11) / 60;
      out.push({ anio: a, mes: m, oficinaId: o.id, operadores: ops, produccion: Math.round(ops * 20 * META * Math.min(1.1, factor)) });
    }
  }
  return out;
}

export const metaOficinaOp = (id) => {
  const of = db().oficinas.find((o) => o.id === Number(id));
  const n = db().operadores.filter((o) => o.oficinaId === Number(id)).length;
  versionParams();
  return of ? metaPorOperador(of, n) : META;
};
export const getOficinas = () => db().oficinas;
export const getOperadores = (oficinaId) => db().operadores.filter((o) => !oficinaId || o.oficinaId === oficinaId);
export const getProduccion = () => db().produccion;
export const getOficina = (id) => db().oficinas.find((o) => o.id === Number(id));
export const getOperador = (id) => db().operadores.find((o) => o.id === Number(id));
export const ultimaFecha = () => db().produccion.reduce((m, p) => (p.fecha > m && p.fecha < hoy() ? p.fecha : m), '');
export const estado = (pct) => { const u = umbralesEstado(); return pct >= u.alto ? 'Alto' : pct >= u.medio ? 'Medio' : 'Bajo'; };
const total = (p) => p.ci + p.cie + p.lc;
function metas() { const c = new Map(); return (id) => { if (!c.has(id)) c.set(id, metaOficinaOp(id)); return c.get(id); }; }

const filtra = ({ dep, tipo, oficinaId, q }) => new Set(db().oficinas.filter((o) => (!dep || o.departamento === dep) && (!tipo || o.tipo === tipo) && (!oficinaId || o.id === Number(oficinaId)) && (!q || o.nombre.toLowerCase().includes(String(q).toLowerCase()))).map((o) => o.id));
export function serieFiltrada(f) {
  const ids = filtra(f), meta = metas(), por = {};
  for (const p of db().produccion) {
    if (!ids.has(p.oficinaId) || (f.desde && p.fecha < f.desde) || (f.hasta && p.fecha > f.hasta) || p.fecha >= hoy()) continue;
    const x = por[p.fecha] || (por[p.fecha] = { fecha: p.fecha, produccion: 0, ci: 0, cie: 0, lc: 0, operadores: 0, metaAcum: 0 });
    x.produccion += f.doc ? p[f.doc] || 0 : total(p); x.ci += p.ci; x.cie += p.cie; x.lc += p.lc; x.operadores += 1; x.metaAcum += meta(p.oficinaId);
  }
  return Object.values(por).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => ({ ...x, dia: x.fecha.slice(8) + '/' + x.fecha.slice(5, 7), meta: x.metaAcum, cumplimiento: Math.round((x.produccion * 100) / x.metaAcum) }));
}
export function resumenOficinas(fecha) {
  const meta = metas(), por = new Map();
  db().produccion.filter((p) => p.fecha === fecha).forEach((p) => { const l = por.get(p.oficinaId) || []; l.push(p); por.set(p.oficinaId, l); });
  return db().oficinas.map((o) => {
    const ps = por.get(o.id) || [];
    const s = (k) => ps.reduce((a, p) => a + p[k], 0);
    const prod = ps.reduce((a, p) => a + total(p), 0), m = ps.length * meta(o.id);
    return { ...o, ci: s('ci'), cie: s('cie'), lc: s('lc'), produccion: prod, meta: m, cumplimiento: m ? Math.round((prod * 100) / m) : 0 };
  });
}
export const SLOTS = [['09:00', 0.2], ['13:00', 0.55], ['19:00', 0.9], ['00:00', 1]];
export function detalleOficina(id, fecha) {
  return getOperadores(Number(id)).map((op) => {
    const p = db().produccion.find((x) => x.operadorId === op.id && x.fecha === fecha);
    const prod = p ? total(p) : 0;
    return { ...op, presente: !!p, ci: p ? p.ci : 0, lc: p ? p.lc : 0, produccion: prod, cumplimiento: Math.round((prod * 100) / metaOficinaOp(op.oficinaId)), slots: SLOTS.map(([h, f]) => ({ hora: h, acumulado: Math.round(prod * f) })) };
  });
}
export function serieOperador(id) {
  return db().produccion.filter((p) => p.operadorId === Number(id)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => ({ fecha: p.fecha, dia: p.fecha.slice(8) + '/' + p.fecha.slice(5, 7), ci: p.ci, cie: p.cie, lc: p.lc, produccion: total(p), meta: META, cumplimiento: Math.round((total(p) * 100) / META) }));
}
export function resumenOperadores(oficinaId) {
  const meta = metas(), por = new Map();
  db().produccion.forEach((p) => { const l = por.get(p.operadorId) || []; l.push(p); por.set(p.operadorId, l); });
  const nom = new Map(db().oficinas.map((o) => [o.id, o.nombre]));
  return getOperadores(oficinaId).map((op) => {
    const ps = por.get(op.id) || [];
    const s = (k) => ps.reduce((a, p) => a + p[k], 0);
    const suma = ps.reduce((a, p) => a + total(p), 0), prom = ps.length ? Math.round(suma / ps.length) : 0;
    return { ...op, oficina: nom.get(op.oficinaId), dias: ps.length, total: suma, ci: s('ci'), cie: s('cie'), lc: s('lc'), promedio: prom, cumplimiento: Math.round((prom * 100) / meta(op.oficinaId)) };
  });
}
export const mensualFiltrado = (f) => { const ids = filtra(f); return db().mensual.filter((r) => ids.has(r.oficinaId) && (!f.desde || r.anio >= Number(f.desde)) && (!f.hasta || r.anio <= Number(f.hasta))); };
// con Supabase el historico sale solo de la produccion registrada
function mensualReal(f) {
  const m = new Map();
  const ids = new Set(mensualFiltrado(f).map((r) => r.oficinaId));
  db().produccion.forEach((p) => {
    if (!ids.has(p.oficinaId)) return;
    const anio = Number(p.fecha.slice(0, 4)), mes = Number(p.fecha.slice(5, 7)), k = anio + '-' + mes + '-' + p.oficinaId;
    const x = m.get(k) || { anio, mes, oficinaId: p.oficinaId, produccion: 0, ops: new Set() };
    x.produccion += f.doc ? p[f.doc] || 0 : p.ci + p.cie + p.lc; x.ops.add(p.operadorId); m.set(k, x);
  });
  return [...m.values()].map(({ ops, ...x }) => ({ ...x, operadores: ops.size }));
}
export function serieHistorica(f, agrupar) {
  const g = {}, meta = metas();
  for (const r of NUBE ? mensualReal(f) : mensualFiltrado(f)) {
    const k = agrupar === 'mes' ? r.anio + '-' + String(r.mes).padStart(2, '0') : String(r.anio);
    const x = g[k] || (g[k] = { periodo: k, produccion: 0, meta: 0, opMeses: 0, _of: new Set() });
    x.produccion += r.produccion; x.meta += r.operadores * meta(r.oficinaId) * 20; x.opMeses += r.operadores; x._of.add(r.oficinaId);
  }
  return Object.values(g).sort((a, b) => a.periodo.localeCompare(b.periodo)).map(({ _of, ...x }) => ({ ...x, oficinas: _of.size, cumplimiento: Math.round((x.produccion * 100) / x.meta), porOficina: Math.round(x.produccion / _of.size), porOperador: Math.round(x.produccion / x.opMeses) }));
}

// ---------- edicion desde el Catalogo ----------
export const esModoReal = () => true;
export function editarOficina(id, c) {
  transaccion((s) => {
    const o = s.oficinas.find((x) => x.id === id); if (!o) return;
    const { departamento, tipo, ...resto } = c;
    Object.assign(o, resto);
    if (departamento) o.dep = Object.keys(DEPTOS).find((k) => DEPTOS[k] === departamento) || o.dep;
    if (tipo) o.tipoOficina = tipo;
  });
}
export function editarOperador(id, c) {
  transaccion((s) => {
    const p = s.personas.find((x) => x.id === id); if (!p) return;
    if (c.nombre) p.nombre = c.nombre;
    if ('porValidar' in c) p.porValidar = c.porValidar;
    const a = s.asignaciones.find((x) => x.puesto === 'operador' && x.personaId === id && !x.hasta);
    if (a && c.oficinaId && a.oficinaId !== c.oficinaId) { a.oficinaId = c.oficinaId; a.dep = s.oficinas.find((o) => o.id === c.oficinaId).dep; }
  });
}
export function fusionarOficina(origen, destino) {
  if (origen === destino) return false;
  transaccion((s) => {
    [...s.asignaciones, ...s.produccion].forEach((x) => { if (x.oficinaId === origen) x.oficinaId = destino; });
    s.oficinas = s.oficinas.filter((o) => o.id !== origen);
  });
  return true;
}
