// Calculos puros sobre listas (se prueban sin base de datos).
import { diaSemana, rangoFechas } from './util.js';
import { CLAVES_TIPOS } from './catalogo.js';

export const total = (filas) => filas.reduce((a, r) => a + r.cantidad, 0);

// suma por clave: porClave(filas, r => r.oficina_id) -> Map
export function agrupar(filas, fn) {
  const m = new Map();
  filas.forEach((r) => { const k = fn(r); m.set(k, (m.get(k) || 0) + r.cantidad); });
  return m;
}
export function porTipo(filas) {
  const m = agrupar(filas, (r) => r.tipo);
  return CLAVES_TIPOS.map((t) => ({ tipo: t, cantidad: m.get(t) || 0 }));
}
export function porDia(filas, desde, hasta) {
  const m = agrupar(filas, (r) => r.fecha);
  return rangoFechas(desde, hasta).map((f) => ({ fecha: f, cantidad: m.get(f) || 0 }));
}

export const esLaborable = (fecha, params) => (params.diasLaborables || [1, 2, 3, 4, 5, 6]).includes(diaSemana(fecha));

// Oficinas y operadores sin produccion un dia.
//  - oficina "en cero": activa, tiene operadores vigentes y la suma de sus operadores ese dia es 0
//  - operador "en cero": vigente en una oficina y sin ninguna fila de produccion ese dia
export function sinProduccion({ fecha, oficinas, asignaciones, personas, produccion }) {
  const delDia = produccion.filter((p) => p.fecha === fecha);
  const porOf = agrupar(delDia, (r) => r.oficina_id);
  const porPer = agrupar(delDia, (r) => r.persona_id);
  const ops = asignaciones.filter((a) => a.vigente && a.puesto === 'operador' && a.oficina_id && a.desde <= fecha);
  const nPorOf = new Map(); ops.forEach((a) => nPorOf.set(a.oficina_id, (nPorOf.get(a.oficina_id) || 0) + 1));
  const persona = new Map(personas.map((p) => [p.id, p]));
  return {
    oficinas: oficinas.filter((o) => o.activa && nPorOf.get(o.id) && !(porOf.get(o.id) > 0)).map((o) => ({ ...o, operadores: nPorOf.get(o.id) })),
    operadores: ops.filter((a) => !(porPer.get(a.persona_id) > 0) && persona.get(a.persona_id) && persona.get(a.persona_id).activo)
      .map((a) => ({ ...persona.get(a.persona_id), oficina_id: a.oficina_id, asignacion: a })),
  };
}

// indicadores de oficinas y brigadas: Bolivia vs exterior
export function indicadoresRed(oficinas) {
  const act = oficinas.filter((o) => o.activa);
  const c = (tipo, ext) => act.filter((o) => o.tipo === tipo && (o.pais !== 'Bolivia') === ext).length;
  return { oficinasBolivia: c('oficina', false), oficinasExterior: c('oficina', true), brigadasBolivia: c('brigada', false), brigadasExterior: c('brigada', true) };
}

export function nivelCumplimiento(pctv, params) { return pctv >= params.umbralCumple ? 'Cumple' : pctv >= params.umbralParcial ? 'Parcial' : 'Bajo'; }

// Cuando una misma persona/dia/tipo tiene produccion del Excel (oficial) y declarada en su ingreso, vale la del Excel.
export function efectiva(produccion) {
  const oficial = new Set();
  produccion.forEach((p) => { if (p.origen !== 'INGRESO') oficial.add(p.fecha + '|' + p.persona_id + '|' + p.tipo); });
  return produccion.filter((p) => p.origen !== 'INGRESO' || !oficial.has(p.fecha + '|' + p.persona_id + '|' + p.tipo));
}
