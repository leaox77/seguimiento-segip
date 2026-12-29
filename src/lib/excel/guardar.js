// Puente entre el importador de Excel y el almacen de operaciones.
import { st, transaccion, TIPOS, hoy } from '../../operaciones/store.js';
import { DEPTOS } from '../../operaciones/catalogo.js';
import { cargarEDA } from '../eda.js';
import { NUBE } from '../modoDatos.js';
import { norm, nombreBonito } from './util.js';
import { crearBuscador } from './importador.js';

// tipo del reporte -> [grupo, campo] del registro diario
export const DESTINO = { DUP_CI_DIG: ['DIG', 'ci'], DUP_LC_DIG: ['DIG', 'lc'], CERT_DIG: ['CERT', 'digital'], CERT_DATOS: ['CERT', 'datos'], BIOM_1: ['BIOM', 'primera'], BIOM_ACT: ['BIOM', 'actualizacion'] };
export const NOMBRE_TIPO = { DUP_CI_DIG: 'Duplicado cedula digital', DUP_LC_DIG: 'Duplicado licencia digital', CERT_DIG: 'Certificacion digital', CERT_DATOS: 'Certificacion de datos', BIOM_1: 'Biometrizado primera vez', BIOM_ACT: 'Biometrizado actualizacion' };

export function baseActual() {
  const s = st();
  return {
    oficinas: s.oficinas.map((o) => ({ ...o, tipo: 'oficina' })),
    personas: s.personas,
    asignaciones: s.asignaciones.map((a) => ({ persona_id: a.personaId, oficina_id: a.oficinaId, vigente: !a.hasta, puesto: a.puesto })),
  };
}
const codDep = (t) => Object.keys(DEPTOS).find((k) => k === norm(t) || norm(DEPTOS[k]) === norm(t)) || '';
const vacio = () => Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, Object.fromEntries(v.campos.map((c) => [c, 0]))]));

export function confirmar({ archivo, resolucion, decisiones }) {
  // EDA: va a la pantalla de Cajeros EDA (con su desglose)
  let eda = { nuevas: 0, repetidas: 0 };
  if (resolucion.eda.length) eda = cargarEDA(resolucion.eda.map((e) => {
    const seg = (h) => { const m = /^(\d+):(\d+):?(\d*)/.exec(h || ''); return m ? +m[1] * 3600 + +m[2] * 60 + +(m[3] || 0) : null; };
    const a = seg(e.hora_inicio), b = seg(e.hora_fin);
    return { doc: e.documento, depto: e.depto || 'SIN DEPARTAMENTO', oficina: e.regional || e.cajero, operador: [e.cajero, e.modulo].filter(Boolean).join(' '), fecha: e.fecha, hora: (e.hora_inicio || '').slice(0, 5), dur: a != null && b != null && b >= a && b - a <= 3600 ? b - a : null, tramite: e.tipo_tramite || 'SIN TIPO', categoria: e.categoria, cedula: e.cedula, trans: e.nro_tramite, boleta: e.nro_tramite, valorada: e.valorada, serie: e.serie, regional: e.regional, modulo: e.modulo };
  }), archivo);

  let oficinasNuevas = 0, personasNuevas = 0, registros = 0;
  transaccion((s, nid) => {
    const nOf = {}, nPer = {};
    for (const o of resolucion.sinOficinaTodas) {
      const d = decisiones['o:' + o.clave]; if (!d) continue;
      if (d.accion === 'crear') {
        const ext = norm(o.pais) && norm(o.pais) !== 'BOLIVIA';
        const id = NUBE ? nid() : Math.max(0, ...s.oficinas.map((x) => x.id)) + 1;
        s.oficinas.push({ id, nombre: nombreBonito(o.texto), dep: ext ? 'EXT' : codDep(o.dep) || 'LP', pais: ext ? nombreBonito(o.pais) : 'Bolivia', lat: null, lng: null, principal: false, activa: true, direcciones: [], habilitados: ['LC', 'CI', 'CIE', 'DIG', 'CERT', 'BIOM'], alias: [norm(o.texto)], porValidar: true });
        nOf[o.clave] = id; oficinasNuevas++;
      } else { const x = s.oficinas.find((i) => i.id === d.id); if (x) x.alias = [...new Set([...(x.alias || []), norm(o.texto)])]; }
    }
    for (const p of resolucion.sinPersonaTodas) {
      const d = decisiones['p:' + p.clave]; if (!d) continue;
      if (d.accion === 'crear') {
        const id = nid(); s.personas.push({ id, nombre: nombreBonito(p.texto), ci: '', genero: '', porValidar: true, alias: p.usuario ? [norm(p.usuario)] : [] });
        nPer[p.clave] = id; personasNuevas++;
        const ofi = typeof p.oficinaId === 'number' ? p.oficinaId : nOf[p.oficinaClave];
        const o = s.oficinas.find((x) => x.id === ofi);
        if (o) s.asignaciones.push({ id: nid(), personaId: id, puesto: 'operador', dep: o.dep, oficinaId: o.id, desde: resolucion.grupos.map((g) => g.fecha).sort()[0] || hoy(), hasta: null });
      } else if (d.accion === 'existente') { const x = s.personas.find((i) => i.id === d.id); if (x) x.alias = [...new Set([...(x.alias || []), norm(p.texto)])]; }
    }
    const ofDe = (v) => (typeof v === 'string' && v.startsWith('nueva:') ? nOf[v.slice(6)] : v);
    const perDe = (v) => (typeof v === 'string' && v.startsWith('nueva:') ? nPer[v.slice(6)] : v);
    // los datos de prueba de esas fechas y tipos se ponen en cero para que no se mezclen con lo real
    const pares = new Set(resolucion.grupos.map((g) => g.fecha + '|' + g.tipo));
    pares.forEach((k) => {
      const [f, t] = k.split('|'); const [grupo, campo] = DESTINO[t] || [];
      if (grupo) s.produccion.forEach((r) => { if (r.demo && r.fecha === f && r[grupo]) r[grupo][campo] = 0; });
      s.nacional = (s.nacional || []).filter((n) => !(n.fecha === f && n.tipo === t));
    });
    const acum = new Map();
    for (const g of resolucion.grupos) {
      const personaId = perDe(g.personaId); if (g.pendiente || personaId === 'omitida') continue;
      const oficinaId = ofDe(g.oficinaId);
      if (!personaId || !oficinaId) { s.nacional.push({ fecha: g.fecha, tipo: g.tipo, cantidad: g.cantidad, oficinaId: oficinaId || null }); registros++; continue; }
      const k = g.fecha + '|' + personaId + '|' + g.tipo;
      const x = acum.get(k) || { ...g, personaId, oficinaId, cantidad: 0 }; x.cantidad += g.cantidad; acum.set(k, x);
    }
    for (const g of acum.values()) {
      let r = s.produccion.find((x) => x.fecha === g.fecha && x.personaId === g.personaId);
      if (!r) { r = { id: nid(), fecha: g.fecha, personaId: g.personaId, oficinaId: g.oficinaId, brigadaId: null, origen: 'OFICINA', ...vacio(), enProceso: 0, cancelados: 0, hora: '18:00', estado: 'consolidado', notas: [], cambios: [] }; s.produccion.push(r); }
      const [grupo, campo] = DESTINO[g.tipo]; r[grupo] = { ...(r[grupo] || {}), [campo]: g.cantidad }; r.oficinaId = g.oficinaId; registros++;
    }
  });
  return { registros, eda: eda.nuevas, repetidas: eda.repetidas, oficinasNuevas, personasNuevas };
}

// ---------- listas maestras ----------
export function revisarMaestros(regs, base) {
  const bus = crearBuscador(base);
  return regs.map((r) => {
    if (!r.nombre) return { ...r, estado: 'error', nota: 'Sin nombre' };
    if (r.maestro === 'oficina') {
      const dep = codDep(r.dep);
      if (!dep) return { ...r, estado: 'error', nota: 'Departamento no reconocido' };
      const ex = base.oficinas.find((o) => o.dep === dep && norm(o.nombre) === norm(r.nombre));
      return { ...r, dep, id: ex && ex.id, estado: ex ? 'actualiza' : 'nueva', nota: '' };
    }
    const o = r.oficina ? bus.oficina(r.oficina, DEPTOS[r.dep] || r.dep, 'Bolivia') : { id: null };
    if (!o.id) return { ...r, estado: 'error', nota: 'Oficina no encontrada: ' + r.oficina };
    const ex = base.personas.find((p) => (r.ci && p.ci === r.ci) || norm(p.nombre) === norm(r.nombre));
    return { ...r, oficinaId: o.id, id: ex && ex.id, estado: ex ? 'actualiza' : 'nueva', nota: '' };
  });
}
