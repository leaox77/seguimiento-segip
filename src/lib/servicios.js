// Operaciones de negocio sobre la capa de datos. Las pantallas llaman a estas funciones y nunca a localStorage ni a Supabase.
import { db } from '../data/index.js';
import { PARAMS_BASE, PUESTOS_BASE, HABILITADOS_BASE, HABILITADOS_EXT, DEPTOS, CLAVES_TIPOS } from './catalogo.js';
import { hoy, sumarDias, norm, nombreBonito, soloCI } from './util.js';
import { efectiva } from './calculos.js';
import { resolver, crearBuscador } from './importador.js';

export async function cargarBase() {
  const [oficinas, personas, puestos, asignaciones, memorandos, config] = await Promise.all(
    ['oficinas', 'personas', 'puestos', 'asignaciones', 'memorandos', 'config'].map((t) => db.list(t, t === 'puestos' ? { orden: 'orden' } : undefined)));
  const p = config.find((c) => c.clave === 'params');
  const params = { ...PARAMS_BASE, ...(p ? p.valor : {}), tiposActivos: { ...PARAMS_BASE.tiposActivos, ...((p && p.valor.tiposActivos) || {}) } };
  return { oficinas, personas, puestos: puestos.length ? puestos : PUESTOS_BASE, asignaciones, memorandos, params };
}
export async function produccionRango(desde, hasta) {
  const filas = await db.list('produccion', { donde: { fecha: { gte: desde, lte: hasta } } });
  return efectiva(filas);
}
export const produccionBruta = (desde, hasta) => db.list('produccion', { donde: { fecha: { gte: desde, lte: hasta } } });
export const edaRango = (desde, hasta) => db.list('eda_tramites', { donde: { fecha: { gte: desde, lte: hasta } } });
export const importaciones = () => db.list('importaciones', { orden: 'id', desc: true });

// ---------- configuracion ----------
export async function guardarParams(valor) { await db.upsert('config', { clave: 'params', valor }, 'clave'); }
export async function guardarPuesto(p) { await db.upsert('puestos', p, 'codigo'); }
export async function crearPuesto(p) { await db.insert('puestos', p); }
export async function borrarPuesto(codigo) { await db.remove('puestos', { codigo }); }

// ---------- oficinas ----------
export async function guardarOficina(o) {
  const dato = { nombre: o.nombre.trim(), dep: o.dep, pais: o.dep === 'EXT' ? (o.pais || '').trim() || 'Exterior' : 'Bolivia', tipo: o.tipo || 'oficina', lat: o.lat === '' || o.lat == null ? null : Number(o.lat), lng: o.lng === '' || o.lng == null ? null : Number(o.lng), direccion: o.direccion || '', principal: !!o.principal, activa: o.activa !== false, habilitados: o.habilitados || (o.dep === 'EXT' ? HABILITADOS_EXT : HABILITADOS_BASE), alias: o.alias || [] };
  if (!dato.nombre) throw new Error('Falta el nombre de la oficina');
  if (!DEPTOS[dato.dep]) throw new Error('Elige un departamento');
  const todas = await db.list('oficinas');
  if (todas.some((x) => x.id !== o.id && norm(x.nombre) === norm(dato.nombre) && x.dep === dato.dep)) throw new Error('Ya existe una oficina con ese nombre en ese departamento');
  if (o.id) { await db.update('oficinas', o.id, dato); return o.id; }
  return (await db.insert('oficinas', dato))[0].id;
}
export async function eliminarOficina(id) {
  const usada = (await db.list('asignaciones', { donde: { oficina_id: id, vigente: true } })).length;
  if (usada) throw new Error('La oficina tiene ' + usada + ' persona(s) asignada(s). Traslada al personal antes de eliminarla, o desactivala.');
  await db.remove('oficinas', id);
}

// ---------- personas, asignaciones y memorandos ----------
async function cerrarAsignaciones(personaId, filtro, hasta) {
  const vig = (await db.list('asignaciones', { donde: { persona_id: personaId, vigente: true } })).filter(filtro);
  for (const a of vig) {
    await db.update('asignaciones', a.id, { vigente: false, hasta: hasta < a.desde ? a.desde : hasta });
    await db.update('memorandos', { asignacion_id: a.id, estado: 'vigente' }, { estado: 'no_vigente' });
  }
  return vig;
}

// Cambia a la persona de puesto u oficina: la asignacion anterior queda en el historial y su memorandum como "no vigente".
export async function trasladar(personaId, { puesto, oficinaId, dep, desde, memo, cerrarId }) {
  const d = desde || hoy();
  const of = oficinaId ? (await db.list('oficinas', { donde: { id: Number(oficinaId) } }))[0] : null;
  await cerrarAsignaciones(personaId, (a) => a.puesto === puesto || a.id === cerrarId, sumarDias(d, -1));
  const a = (await db.insert('asignaciones', { persona_id: personaId, puesto, dep: of ? of.dep : dep || null, oficina_id: of ? of.id : null, desde: d, hasta: null, vigente: true, memorando_id: null }))[0];
  if (memo && (memo.nro || memo.file)) await subirMemorando({ personaId, asignacion: a, nro: memo.nro, fecha: memo.fecha || d, file: memo.file });
  return a;
}
export async function subirMemorando({ personaId, asignacion, nro, fecha, file }) {
  let ruta = '';
  if (file) ruta = await db.archivo.guardar(file);
  // el memorandum anterior de la misma persona y puesto deja de estar vigente
  const previos = await db.list('memorandos', { donde: { persona_id: personaId, estado: 'vigente' } });
  for (const m of previos) if (!asignacion || m.puesto === asignacion.puesto) await db.update('memorandos', m.id, { estado: 'no_vigente' });
  const m = (await db.insert('memorandos', { persona_id: personaId, asignacion_id: asignacion ? asignacion.id : null, nro: nro || '', fecha: fecha || hoy(), puesto: asignacion ? asignacion.puesto : null, oficina_id: asignacion ? asignacion.oficina_id : null, estado: 'vigente', archivo_nombre: file ? file.name : '', archivo_tipo: file ? file.type : '', archivo_ruta: ruta }))[0];
  if (asignacion) await db.update('asignaciones', asignacion.id, { memorando_id: m.id });
  return m;
}
export async function abrirArchivo(ruta) { return db.archivo.url(ruta); }

export async function guardarPersona(p, { oficinaId, puesto = 'operador', desde } = {}) {
  const ci = soloCI(p.ci);
  if (!p.nombre || !p.nombre.trim()) throw new Error('Falta el nombre completo');
  if (ci) {
    const otro = (await db.list('personas', { donde: { ci } })).find((x) => x.id !== p.id);
    if (otro) throw new Error('Ya existe una persona con ese CI: ' + otro.nombre);
  }
  const dato = { ci, nombre: p.nombre.trim().toUpperCase(), telefono: p.telefono || '', alias: p.alias || [], activo: p.activo !== false };
  if (p.id) {
    await db.update('personas', p.id, dato);
    if (oficinaId) {
      const vig = (await db.list('asignaciones', { donde: { persona_id: p.id, vigente: true, puesto } }))[0];
      if (!vig || vig.oficina_id !== Number(oficinaId)) await trasladar(p.id, { puesto, oficinaId: Number(oficinaId), desde });
    }
    return p.id;
  }
  const nueva = (await db.insert('personas', dato))[0];
  if (oficinaId) await trasladar(nueva.id, { puesto, oficinaId: Number(oficinaId), desde });
  return nueva.id;
}
export async function eliminarPersona(id) { await db.remove('personas', id); }

// ---------- ingresos de produccion (el operador declara lo que hizo) ----------
export async function registrarIngreso({ fecha, personaId, oficinaId, valores }) {
  await db.remove('produccion', { fecha, persona_id: personaId, origen: 'INGRESO' });
  const filas = Object.entries(valores).filter(([t, n]) => CLAVES_TIPOS.includes(t) && Number(n) > 0)
    .map(([tipo, n]) => ({ fecha, oficina_id: oficinaId, persona_id: personaId, tipo, cantidad: Math.round(Number(n)), origen: 'INGRESO', importacion_id: null }));
  if (filas.length) await db.insert('produccion', filas);
  return filas.length;
}

// ---------- cargas de Excel ----------
const codDepDe = (txt) => { const n = norm(txt); const h = Object.entries(DEPTOS).find(([k, v]) => norm(v) === n || k === n); return h ? h[0] : ''; };

// Confirma una carga de produccion/EDA. `resolucion` = salida de resolver() con las decisiones ya aplicadas.
export async function confirmarImportacion({ formato, archivo, resolucion, decisiones, reemplazar = true, usuario = '' }) {
  const base = await cargarBase();
  const nuevaOf = {}; const nuevaPer = {};
  const fechas = [...new Set([...resolucion.grupos.map((g) => g.fecha), ...resolucion.eda.map((e) => e.fecha)])].sort();
  const desde = fechas[0] || hoy();
  // oficinas nuevas y alias de las elegidas
  for (const o of resolucion.sinOficinaTodas || []) {
    const d = decisiones['o:' + o.clave];
    if (!d) continue;
    if (d.accion === 'crear') {
      const ext = norm(o.pais) && norm(o.pais) !== 'BOLIVIA';
      const dep = ext ? 'EXT' : codDepDe(o.dep) || 'LP';
      const r = (await db.insert('oficinas', { nombre: nombreBonito(o.texto), dep, pais: ext ? nombreBonito(o.pais) : 'Bolivia', tipo: /BRIGADA|MOVIL|DOMICILIO/.test(norm(o.texto)) ? 'brigada' : 'oficina', lat: null, lng: null, direccion: '', principal: false, activa: true, habilitados: ext ? HABILITADOS_EXT : HABILITADOS_BASE, alias: [norm(o.texto)] }))[0];
      nuevaOf[o.clave] = r.id;
    } else if (d.accion === 'existente') {
      const of = base.oficinas.find((x) => x.id === d.id);
      if (of && !(of.alias || []).includes(norm(o.texto))) await db.update('oficinas', of.id, { alias: [...(of.alias || []), norm(o.texto)] });
    }
  }
  // personas nuevas y alias
  for (const p of resolucion.sinPersonaTodas || []) {
    const d = decisiones['p:' + p.clave];
    if (!d) continue;
    const oficinaId = typeof d.oficinaId === 'number' ? d.oficinaId : (typeof p.oficinaId === 'number' ? p.oficinaId : (nuevaOf[p.oficinaClave] || null));
    if (d.accion === 'crear') {
      const r = (await db.insert('personas', { ci: '', nombre: norm(p.texto).toUpperCase(), alias: p.usuario ? [norm(p.usuario)] : [], telefono: '', activo: true }))[0];
      nuevaPer[p.clave] = r.id;
      if (oficinaId) await db.insert('asignaciones', { persona_id: r.id, puesto: 'operador', dep: (base.oficinas.find((o) => o.id === oficinaId) || {}).dep || null, oficina_id: oficinaId, desde, hasta: null, vigente: true, memorando_id: null });
    } else if (d.accion === 'existente') {
      const per = base.personas.find((x) => x.id === d.id);
      if (per && !(per.alias || []).includes(norm(p.texto))) await db.update('personas', per.id, { alias: [...(per.alias || []), norm(p.texto)] });
    }
  }
  const mapOf = (v) => (typeof v === 'string' && v.startsWith('nueva:') ? nuevaOf[v.slice(6)] || null : v);
  const mapPer = (v) => (typeof v === 'string' && v.startsWith('nueva:') ? nuevaPer[v.slice(6)] || null : v === 'omitida' ? 'omitida' : v);
  const filas = [];
  resolucion.grupos.forEach((g) => {
    if (g.pendiente) return;
    const personaId = mapPer(g.personaId); if (personaId === 'omitida') return;
    filas.push({ fecha: g.fecha, oficina_id: mapOf(g.oficinaId) || null, persona_id: personaId || null, tipo: g.tipo, cantidad: g.cantidad, origen: 'EXCEL' });
  });
  // reemplazo: lo ya cargado con este formato en esas fechas se borra antes
  if (reemplazar && fechas.length) {
    const previas = (await db.list('importaciones', { donde: { formato } })).map((i) => i.id);
    if (previas.length) for (const f of fechas) {
      await db.remove('produccion', { importacion_id: { in: previas }, fecha: f });
      await db.remove('eda_tramites', { importacion_id: { in: previas }, fecha: f });
    }
  }
  // los datos de prueba se pisan con lo real de esas fechas (solo los tipos que trae la carga)
  const demo = (await db.list('importaciones', { donde: { formato: 'datos_de_prueba' } })).map((i) => i.id);
  if (demo.length) {
    const tipos = [...new Set(filas.map((x) => x.tipo))];
    for (const f of fechas) {
      if (tipos.length) await db.remove('produccion', { importacion_id: { in: demo }, fecha: f, tipo: { in: tipos } });
      if (resolucion.eda.length) await db.remove('eda_tramites', { importacion_id: { in: demo }, fecha: f });
    }
  }
  const imp = (await db.insert('importaciones', { formato, fecha_desde: fechas[0] || null, fecha_hasta: fechas[fechas.length - 1] || null, archivo: archivo || '', filas: filas.length + resolucion.eda.length, usuario, creado: new Date().toISOString() }))[0];
  if (filas.length) await db.insert('produccion', filas.map((f) => ({ ...f, importacion_id: imp.id })));
  if (resolucion.eda.length) await db.insert('eda_tramites', resolucion.eda.map((e) => ({ fecha: e.fecha, hora_inicio: e.hora_inicio, hora_fin: e.hora_fin, documento: e.documento, depto: e.depto, regional: e.regional, modulo: e.modulo, cajero: e.cajero, cedula: e.cedula, categoria: e.categoria, tipo_tramite: e.tipo_tramite, nro_tramite: e.nro_tramite, valorada: e.valorada, serie: e.serie, importacion_id: imp.id })));
  return { importacion: imp.id, produccion: filas.length, eda: resolucion.eda.length, fechas, oficinasNuevas: Object.keys(nuevaOf).length, personasNuevas: Object.keys(nuevaPer).length };
}

// ---------- listas maestras por Excel ----------
export function revisarMaestros(registros, base) {
  const bus = crearBuscador(base);
  return registros.map((r) => {
    if (r.maestro === 'oficina') {
      const dep = DEPTOS[r.dep] ? r.dep : codDepDe(r.dep);
      if (!r.nombre) return { ...r, estado: 'error', nota: 'Sin nombre' };
      if (!dep) return { ...r, estado: 'error', nota: 'Departamento no reconocido (usa LP, CB, SC... o EXT para el exterior)' };
      const ex = base.oficinas.find((o) => o.dep === dep && norm(o.nombre) === norm(r.nombre));
      return { ...r, dep, estado: ex ? 'actualiza' : 'nueva', id: ex && ex.id, nota: ex ? 'Ya existe: se actualizan sus datos' : '' };
    }
    if (!r.nombre) return { ...r, estado: 'error', nota: 'Sin nombre' };
    const porCI = r.ci ? base.personas.find((p) => p.ci === r.ci) : null;
    const porNombre = !porCI ? base.personas.find((p) => norm(p.nombre) === norm(r.nombre)) : null;
    const o = r.oficina ? bus.oficina(r.oficina, r.dep ? (DEPTOS[r.dep] || r.dep) : '', 'Bolivia') : { id: null };
    if (r.oficina && !o.id) return { ...r, estado: 'error', nota: 'Oficina "' + r.oficina + '" no encontrada. Crea la oficina primero.' };
    const ex = porCI || porNombre;
    return { ...r, oficinaId: o.id, estado: ex ? 'actualiza' : 'nueva', id: ex && ex.id, nota: ex ? 'Ya existe' + (porNombre ? ' (por nombre)' : ' (por CI)') + ': se actualiza' : '' };
  });
}
export async function confirmarMaestros(filas, archivo) {
  let nuevas = 0, actualizadas = 0;
  for (const f of filas) {
    if (f.estado === 'error') continue;
    if (f.maestro === 'oficina') {
      await guardarOficina({ id: f.id, nombre: f.nombre, dep: f.dep, pais: f.pais, tipo: f.tipo, lat: f.lat, lng: f.lng, direccion: f.direccion, ...(f.id ? await mantener('oficinas', f.id) : {}) });
    } else {
      await guardarPersona({ id: f.id, ci: f.ci, nombre: f.nombre, telefono: f.telefono, ...(f.id ? await mantener('personas', f.id) : {}) }, { oficinaId: f.oficinaId, puesto: f.puesto || 'operador', desde: f.desde || undefined });
    }
    f.estado === 'nueva' ? nuevas++ : actualizadas++;
  }
  return { nuevas, actualizadas };
}
async function mantener(tabla, id) { const r = (await db.list(tabla, { donde: { id } }))[0] || {}; const { id: _x, nombre, ci, ...resto } = r; return tabla === 'personas' ? { alias: r.alias, activo: r.activo } : { principal: r.principal, activa: r.activa, habilitados: r.habilitados, alias: r.alias }; }

export { resolver };
