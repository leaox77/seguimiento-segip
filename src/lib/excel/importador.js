// Lectura y analisis de los Excel: detecta el formato, extrae filas, las cruza con oficinas y personas.
// No toca la base de datos (eso lo hace servicios.confirmarImportacion), asi que se puede probar sola.
import * as XLSX from 'xlsx';
import { FORMATOS, formatoPorId, puntaje, clave, aFecha } from './formatos.js';
import { norm, soloCI, parecido, hoy, ayer } from './util.js';
import { DEPTOS } from '../../operaciones/catalogo.js';

// ---------- lectura ----------
export function leerLibro(buffer) {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  return wb.SheetNames.map((nombre) => ({ nombre, matriz: XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: '' }) })).filter((h) => h.matriz.length);
}
export async function leerArchivo(file) { return leerLibro(new Uint8Array(await file.arrayBuffer())); }

// La fecha tambien puede venir en el nombre del archivo: ..._20261223_20261223.xlsx
export function fechaDeNombre(nombre) {
  const m = String(nombre).match(/(20\d{2})(\d{2})(\d{2})(?:[_-](20\d{2})(\d{2})(\d{2}))?/);
  if (!m) return null;
  const a = m[1] + '-' + m[2] + '-' + m[3];
  const b = m[4] ? m[4] + '-' + m[5] + '-' + m[6] : a;
  return { desde: a, hasta: b };
}

// ---------- deteccion ----------
// Busca la fila de encabezados (entre las primeras 20) y el formato que mejor encaja.
export function analizarHoja(hoja, nombreArchivo) {
  let mejor = null;
  const lim = Math.min(hoja.matriz.length, 20);
  for (let i = 0; i < lim; i++) {
    const fila = hoja.matriz[i];
    if (fila.filter((c) => c !== '').length < 2) continue;
    const cab = fila.map(clave);
    const titulo = hoja.matriz.slice(0, i).flat().filter((c) => typeof c === 'string').join(' ') + ' ' + hoja.nombre + ' ' + nombreArchivo;
    const opciones = FORMATOS.map((f) => ({ f, p: puntaje(f, cab, titulo) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p);
    if (opciones.length && (!mejor || opciones[0].p > mejor.puntaje)) mejor = { fila: i, cab, puntaje: opciones[0].p, formato: opciones[0].f, alternativas: opciones.map((o) => o.f.id), titulo };
  }
  if (!mejor) return null;
  const filas = [];
  for (let i = mejor.fila + 1; i < hoja.matriz.length; i++) {
    const r = hoja.matriz[i];
    if (!r.some((c) => c !== '')) continue;
    const o = {}; mejor.cab.forEach((c, j) => { if (c) o[c] = r[j]; });
    filas.push(o);
  }
  // fecha escrita en un titulo ("DEL 23/12/2026")
  const m = mejor.titulo.match(/(\d{2})\/(\d{2})\/(20\d{2})/);
  return { hoja: hoja.nombre, formato: mejor.formato.id, alternativas: mejor.alternativas, filas, fechaTitulo: m ? m[3] + '-' + m[2] + '-' + m[1] : null };
}

// Analiza todo el libro. Devuelve una "carga" por cada hoja reconocida.
export function analizarLibro(hojas, nombreArchivo) {
  const cargas = [];
  hojas.forEach((h) => { const a = analizarHoja(h, nombreArchivo); if (a && a.filas.length) cargas.push({ ...a, archivo: nombreArchivo }); });
  return cargas;
}

// ---------- extraccion ----------
// Convierte las filas en registros con fecha. `fechaForzada` (elegida por la persona) gana sobre todo lo demas.
export function extraer(carga, { fechaForzada } = {}) {
  const fmt = formatoPorId(carga.formato);
  const nombre = fechaDeNombre(carga.archivo);
  const sinFecha = fechaForzada || carga.fechaTitulo || (nombre && nombre.desde === nombre.hasta ? nombre.desde : null) || ayer();
  const origenFecha = fechaForzada ? 'elegida' : null;
  const registros = []; const fechasColumna = new Set(); let usoDefecto = false;
  carga.filas.forEach((f) => {
    const r = fmt.extraer(f);
    (Array.isArray(r) ? r : [r]).forEach((x) => {
      if (!x) return;
      let fecha = fechaForzada || x.fecha;
      if (x.fecha) fechasColumna.add(x.fecha);
      if (!fecha) { fecha = sinFecha; usoDefecto = true; }
      registros.push({ ...x, fecha });
    });
  });
  let origen = 'columna';
  if (fechaForzada) origen = 'elegida';
  else if (!fechasColumna.size) origen = carga.fechaTitulo ? 'titulo' : nombre ? 'nombre del archivo' : 'ayer (por defecto)';
  return { registros, origenFecha: origen, usoDefecto, fechas: [...new Set(registros.map((r) => r.fecha))].sort() };
}

// ---------- cruce con oficinas y personas ----------
const STOP = new Set(['DE', 'DEL', 'LA', 'EL', 'Y', 'SEGIP', 'OFICINA', 'DISTRITAL', 'LOS', 'LAS']);
const tk = (s) => norm(s).replace(/[.-]/g, ' ').split(' ').filter((t) => t && !STOP.has(t));
const codDep = (txt) => {
  const n = norm(txt); if (!n) return '';
  const hit = Object.entries(DEPTOS).find(([k, v]) => norm(v) === n || k === n);
  return hit ? hit[0] : '';
};
const lev = (a, b) => {
  if (a === b) return 1;
  const m = a.length, n = b.length; if (!m || !n) return 0;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return 1 - prev[n] / Math.max(m, n);
};
const sinOficinaTxt = (t) => !t || /^N[\s/]?A(\s|$)/.test(norm(t));
export const claveOficina = (r) => norm(r.oficina) + '|' + norm(r.dep) + '|' + norm(r.pais);

export function crearBuscador(base) {
  const ofs = base.oficinas.map((o) => ({ o, n: norm(o.nombre), t: tk(o.nombre), alias: (o.alias || []).map(norm) }));
  const cacheO = new Map(); const cacheP = new Map();
  const asig = new Map(); // persona -> oficinas donde tiene o tuvo asignacion
  base.asignaciones.forEach((a) => { if (a.oficina_id) { const s = asig.get(a.persona_id) || new Set(); s.add(a.oficina_id); asig.set(a.persona_id, s); } });
  const vigenteOf = new Map(); base.asignaciones.filter((a) => a.vigente && a.oficina_id).forEach((a) => { const l = vigenteOf.get(a.oficina_id) || []; l.push(a.persona_id); vigenteOf.set(a.oficina_id, l); });
  const personas = base.personas.map((p) => ({ p, n: norm(p.nombre), alias: (p.alias || []).map(norm) }));
  const porCI = new Map(); base.personas.forEach((p) => { if (p.ci) porCI.set(p.ci, p); });

  function oficina(txt, dep, pais) {
    if (sinOficinaTxt(txt)) return { id: null };
    const k = norm(txt) + '|' + norm(dep) + '|' + norm(pais); if (cacheO.has(k)) return cacheO.get(k);
    const exterior = pais && norm(pais) !== 'BOLIVIA';
    const cd = exterior ? 'EXT' : codDep(dep);
    const pool = cd ? ofs.filter((x) => x.o.dep === cd) : ofs;
    const n = norm(txt); const t = tk(txt);
    let res = { id: null, sugeridas: [] };
    const exacta = pool.filter((x) => x.n === n || x.alias.includes(n));
    if (exacta.length === 1) res = { id: exacta[0].o.id, via: 'nombre' };
    else {
      const sc = pool.map((x) => {
        const A = new Set(t), B = new Set(x.t); let i = 0; A.forEach((w) => { if (B.has(w)) i++; });
        const j = A.size + B.size ? i / (A.size + B.size - i) : 0;
        const incl = i > 0 && (i === A.size || i === B.size) ? 0.7 : 0;
        const ortografia = lev(t.join(''), x.t.join('')) >= 0.85 ? 0.8 : 0;
        return { id: x.o.id, nombre: x.o.nombre, s: Math.max(j, incl, ortografia) };
      }).sort((a, b) => b.s - a.s);
      if (sc[0] && sc[0].s >= 0.99) res = { id: sc[0].id, via: 'nombre' };
      else if (sc[0] && sc[0].s >= 0.7 && (!sc[1] || sc[0].s - sc[1].s >= 0.2)) res = { id: sc[0].id, via: 'parecido' };
      else res = { id: null, sugeridas: sc.filter((x) => x.s > 0.3).slice(0, 4) };
      // "principal X": la oficina principal del departamento
      if (!res.id && /PRINCIPAL/.test(n) && cd) { const pr = pool.filter((x) => x.o.principal && x.o.tipo === 'oficina'); if (pr.length === 1) res = { id: pr[0].o.id, via: 'principal' }; }
    }
    cacheO.set(k, res); return res;
  }

  // persona por CI, por nombre/usuario guardado (alias) o por parecido. `oficinaId` acota la busqueda.
  function persona(txt, { ci, oficinaId } = {}) {
    const c = soloCI(ci);
    if (c && porCI.has(c)) return { id: porCI.get(c).id, via: 'CI' };
    if (!txt) return { id: null };
    const k = norm(txt) + '|' + (oficinaId || 0); if (cacheP.has(k)) return cacheP.get(k);
    const n = norm(txt); let res = { id: null, sugeridas: [] };
    const exact = personas.filter((x) => x.n === n || x.alias.includes(n));
    const locales = oficinaId ? exact.filter((x) => (asig.get(x.p.id) || new Set()).has(oficinaId)) : [];
    if (locales.length === 1) res = { id: locales[0].p.id, via: 'nombre' };
    else if (exact.length === 1) res = { id: exact[0].p.id, via: 'nombre' };
    else {
      const propios = oficinaId ? new Set(vigenteOf.get(oficinaId) || []) : null;
      const sc = personas.map((x) => ({ id: x.p.id, nombre: x.p.nombre, s: Math.max(parecido(txt, x.p.nombre), ...x.alias.map((a) => parecido(txt, a))), propio: propios ? propios.has(x.p.id) : false }))
        .filter((x) => x.s >= 0.5).sort((a, b) => (b.s + (b.propio ? 0.05 : 0)) - (a.s + (a.propio ? 0.05 : 0)));
      const top = sc[0];
      if (top && top.s >= 0.8 && (!sc[1] || top.s - sc[1].s >= 0.15)) res = { id: top.id, via: 'parecido' };
      else res = { id: null, sugeridas: sc.slice(0, 4) };
    }
    cacheP.set(k, res); return res;
  }
  return { oficina, persona };
}

// Agrupa los registros y marca lo que no se pudo identificar.
// decisiones: { 'o:<clave>': {accion:'existente', id} | {accion:'crear'},  'p:<clave>': {accion:'existente', id} | {accion:'crear'} | {accion:'omitir'} }
export function resolver(registros, base, decisiones = {}) {
  const bus = crearBuscador(base);
  const of = new Map(); const pe = new Map(); const grupos = new Map(); const eda = [];
  const todasO = new Map(); const todasP = new Map();
  let ignoradas = 0;
  registros.forEach((r) => {
    if (r.eda) { eda.push({ ...r.eda, fecha: r.fecha }); return; }
    if (!(r.cantidad > 0)) { ignoradas++; return; }
    let oficinaId = null, personaId = null, oficinaClave = '';
    if (r.oficina && !sinOficinaTxt(r.oficina)) {
      const ko = claveOficina(r); oficinaClave = ko;
      if (!of.has(ko)) of.set(ko, bus.oficina(r.oficina, r.dep, r.pais));
      const d = decisiones['o:' + ko]; const x = of.get(ko);
      if (x.id) oficinaId = x.id;
      else {
        if (!todasO.has(ko)) todasO.set(ko, { clave: ko, texto: r.oficina, dep: r.dep, pais: r.pais, sugeridas: x.sugeridas || [], filas: 0 });
        todasO.get(ko).filas++;
        if (d && d.accion === 'existente') oficinaId = d.id;
        else if (d && d.accion === 'crear') oficinaId = 'nueva:' + ko;
      }
    }
    if (r.persona) {
      const ofNum = typeof oficinaId === 'number' ? oficinaId : null;
      const kp = norm(r.persona) + '|' + (oficinaId || 0);
      if (!pe.has(kp)) pe.set(kp, bus.persona(r.persona, { ci: r.ci, oficinaId: ofNum }));
      const d = decisiones['p:' + kp]; const x = pe.get(kp);
      if (x.id) personaId = x.id;
      else {
        if (!todasP.has(kp)) todasP.set(kp, { clave: kp, texto: r.persona, oficina: r.oficina, oficinaId: ofNum, oficinaClave: typeof oficinaId === 'string' ? oficinaId.slice(6) : '', usuario: r.usuario || '', sugeridas: x.sugeridas || [], filas: 0 });
        todasP.get(kp).filas++;
        if (d && d.accion === 'existente') personaId = d.id;
        else if (d && d.accion === 'crear') personaId = 'nueva:' + kp;
        else if (d && d.accion === 'omitir') personaId = 'omitida';
      }
    }
    const pendiente = (r.oficina && !sinOficinaTxt(r.oficina) && !oficinaId) || (r.persona && !personaId);
    const g = [r.fecha, oficinaId || '-', personaId || '-', r.tipo, pendiente ? 'p' : ''].join('|');
    const x = grupos.get(g) || { fecha: r.fecha, oficinaId, personaId, tipo: r.tipo, cantidad: 0, pendiente: !!pendiente, oficinaTxt: r.oficina || '', personaTxt: r.persona || '' };
    x.cantidad += r.cantidad; grupos.set(g, x);
  });
  const sinOficinaTodas = [...todasO.values()], sinPersonaTodas = [...todasP.values()];
  return {
    grupos: [...grupos.values()], eda, ignoradas, sinOficinaTodas, sinPersonaTodas,
    sinOficina: sinOficinaTodas.filter((o) => !decisiones['o:' + o.clave]),
    sinPersona: sinPersonaTodas.filter((p) => !decisiones['p:' + p.clave]),
  };
}

export const etiquetaFuente = { columna: 'columna de fecha del archivo', titulo: 'titulo del reporte', 'nombre del archivo': 'nombre del archivo', 'ayer (por defecto)': 'ayer, porque el archivo no trae fecha', elegida: 'elegida por ti' };

// ---------- plantillas descargables ----------
export function plantilla(id) {
  const P = {
    oficinas: [['nombre', 'departamento', 'pais', 'tipo', 'latitud', 'longitud', 'direccion'], ['Oficina Ejemplo Norte', 'LP', 'Bolivia', 'oficina', -16.5, -68.13, 'Av. Ejemplo 123'], ['Brigada Movil Ejemplo', 'CB', 'Bolivia', 'brigada', -17.4, -66.15, '']],
    operadores: [['ci', 'nombre', 'oficina', 'departamento', 'puesto', 'telefono', 'desde'], ['1234567', 'JUAN PEREZ MAMANI', 'Principal La Paz', 'LP', 'operador', '70000000', hoy()], ['', 'ANA LIMA QUISPE', 'Brigada Movil Altiplano', 'LP', 'operador', '', hoy()]],
  }[id];
  const ws = XLSX.utils.aoa_to_sheet(P); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
  XLSX.writeFile(wb, 'plantilla_' + id + '.xlsx');
}
