import * as XLSX from 'xlsx';
import { norm } from './normalizar.js';
const CLAVES = ['DEPARTAMENTO', 'PROVINCIA', 'MUNICIPIO', 'DENOMINACION', 'DIRECCION', 'LATITUD', 'LONGITUD', 'NOMBRE', 'OFICINA'];
export function leerCatalogo(buf) {
  const wb = XLSX.read(buf, { type: 'array' });
  const hojas = [];
  for (const nombre of wb.SheetNames) {
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: '' });
    let h = -1;
    for (let i = 0; i < Math.min(filas.length, 15) && h < 0; i++) {
      if (filas[i].map(norm).filter(c => CLAVES.some(k => c.startsWith(k))).length >= 3) h = i;
    }
    if (h < 0) continue;
    const cab = filas[h].map((c, j) => String(c).trim() || 'COL' + (j + 1));
    const datos = filas.slice(h + 1).filter(f => f.some(c => String(c).trim() !== '')).map(f => Object.fromEntries(cab.map((c, j) => [c, f[j]])));
    if (datos.length) hojas.push({ nombre, cab, filas: datos });
  }
  return hojas;
}
export const CAMPOS = [
  { id: 'departamento', etiqueta: 'Departamento', req: true, alias: ['DEPARTAMENTO', 'DEPTO'] },
  { id: 'provincia', etiqueta: 'Provincia', alias: ['PROVINCIA'] },
  { id: 'municipio', etiqueta: 'Municipio', alias: ['MUNICIPIO', 'LOCALIDAD', 'CIUDAD'] },
  { id: 'nombre', etiqueta: 'Nombre de la oficina', req: true, alias: ['DENOMINACION', 'NOMBRE', 'OFICINA', 'REGIONAL'] },
  { id: 'direccion', etiqueta: 'Direccion', alias: ['DIRECCION'] },
  { id: 'emiteCI', etiqueta: 'Emite CI', alias: ['EMITE CI'] },
  { id: 'emiteLC', etiqueta: 'Emite LC', alias: ['EMITE LC'] },
  { id: 'emiteCIE', etiqueta: 'Emite CIE', alias: ['EMITE CIE'] },
  { id: 'horarioInicio', etiqueta: 'Horario inicio', alias: ['HORARIO INICIO'] },
  { id: 'horarioFin', etiqueta: 'Horario fin', alias: ['HORARIO FIN'] },
  { id: 'modalidad', etiqueta: 'Tipo / modalidad', alias: ['TIPO OFICINA', 'MODALIDAD'] },
  { id: 'dependencia', etiqueta: 'Dependencia', alias: ['DIRECCION DEPENDIENTE', 'DEPENDENCIA'] },
  { id: 'lng', etiqueta: 'Longitud (X)', req: true, alias: ['LONGITUD X', 'LONGITUD', 'LNG'] },
  { id: 'lat', etiqueta: 'Latitud (Y)', req: true, alias: ['LATITUD Y', 'LATITUD', 'LAT'] },
  { id: 'mapaUrl', etiqueta: 'Enlace de mapa', alias: ['DIRECCION GEOGRAFICA', 'MAPA', 'URL'] },
  { id: 'orden', etiqueta: 'N (orden)', alias: ['CANT', 'NRO'] },
];
export function autoMapear(cab) {
  const m = {}; const usadas = new Set();
  for (const c of CAMPOS) {
    let hit = null;
    for (const a of c.alias) { hit = cab.find(h => !usadas.has(h) && norm(h) === a); if (hit) break; }
    if (!hit) for (const a of c.alias) { if (a.length < 4) continue; hit = cab.find(h => !usadas.has(h) && norm(h).startsWith(a)); if (hit) break; }
    m[c.id] = hit || ''; if (hit) usadas.add(hit);
  }
  return m;
}
export const REGLAS = {
  quitarTildes: true,
  desambiguarDuplicados: true,
  edaMarca: 'EDA',
  latMin: -23, latMax: -9, lngMin: -70, lngMax: -57,
  clasif: { 3: 'MEGACENTRO', 2: 'INTERMEDIA', 1: 'PEQUENA', 0: 'Sin clasificar' },
};
const limpiar = (v, tildes) => { let s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); if (tildes) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s; };
const hhmm = (v) => {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') { const m = Math.round((v % 1) * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  const m = String(v).match(/(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
};
const si = (v, sigla) => { const s = String(v == null ? '' : v).trim().toUpperCase(); return s === sigla || s === 'SI' || s === 'X' || s === '1'; };
const num = (v) => { if (v === '' || v == null) return null; const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').trim()); return Number.isFinite(n) ? n : null; };
export function transformar(filas, mapa, reglas) {
  const R = { ...REGLAS, ...(reglas || {}) };
  const get = (f, id) => (mapa[id] ? f[mapa[id]] : '');
  const out = []; const vistos = new Map();
  filas.forEach((f, i) => {
    const av = [], er = [];
    const dep = limpiar(get(f, 'departamento'), R.quitarTildes);
    const nombreRaw = String(get(f, 'nombre') == null ? '' : get(f, 'nombre'));
    const nombre = limpiar(nombreRaw, false).replace(/\s*\(\s*/g, ' (').replace(/\s*\)/g, ')');
    if (nombre !== nombreRaw.trim().toUpperCase()) av.push('Nombre normalizado (espacios o formato)');
    const servicios = [si(get(f, 'emiteCI'), 'CI') && 'CI', si(get(f, 'emiteLC'), 'LC') && 'LC', si(get(f, 'emiteCIE'), 'CIE') && 'CIE'].filter(Boolean);
    const esEDA = limpiar(get(f, 'modalidad'), true).includes(R.edaMarca);
    let hi = hhmm(get(f, 'horarioInicio')), hf = hhmm(get(f, 'horarioFin'));
    if (hi === '00:00' && hf === '00:00') { if (esEDA) hf = '24:00'; else av.push('Horario 00:00 a 00:00 en oficina que no es EDA'); }
    const lat = num(get(f, 'lat')), lng = num(get(f, 'lng'));
    if (lat == null || lng == null) er.push('Sin coordenadas');
    else if (lat < R.latMin || lat > R.latMax || lng < R.lngMin || lng > R.lngMax) {
      if (lng >= R.latMin && lng <= R.latMax && lat >= R.lngMin && lat <= R.lngMax) er.push('Latitud y longitud parecen invertidas');
      else er.push('Coordenadas fuera de Bolivia');
    }
    if (!dep) er.push('Sin departamento');
    if (!nombre) er.push('Sin nombre');
    if (!servicios.length) er.push('No emite ningun documento');
    else if (!servicios.includes('CI')) av.push('No emite CI (solo ' + servicios.join(', ') + ')');
    if (nombre && nombre === dep) av.push('El nombre es igual al departamento');
    const mapaUrl = String(get(f, 'mapaUrl') == null ? '' : get(f, 'mapaUrl')).trim();
    if (!mapaUrl) av.push('Sin enlace de mapa');
    const direccion = String(get(f, 'direccion') == null ? '' : get(f, 'direccion')).replace(/\s+/g, ' ').trim();
    if (!direccion) av.push('Sin direccion');
    let nombreFinal = nombre; const llave = dep + '|' + nombre;
    if (nombre && vistos.has(llave)) {
      if (R.desambiguarDuplicados) { const n = vistos.get(llave) + 1; vistos.set(llave, n); nombreFinal = nombre + ' (' + n + ')'; av.push('Nombre repetido en el departamento: se renombro a ' + nombreFinal); }
      else er.push('Nombre repetido en el departamento');
    } else if (nombre) vistos.set(llave, 1);
    out.push({ fila: i + 2, estado: er.length ? 'ERROR' : av.length ? 'AVISO' : 'OK', avisos: av, errores: er, incluir: !er.length,
      oficina: { nombre: nombreFinal, pais: 'BOLIVIA', departamento: dep, provincia: limpiar(get(f, 'provincia'), R.quitarTildes), municipio: limpiar(get(f, 'municipio'), R.quitarTildes), direccion, servicios, modalidad: esEDA ? 'EDA 24/7' : 'PERMANENTE', horarioInicio: hi, horarioFin: hf, dependencia: limpiar(get(f, 'dependencia'), true), lat, lng, mapaUrl, clasificacion: R.clasif[servicios.length] || 'Sin clasificar', orden: num(get(f, 'orden')), porValidar: true, activa: true } });
  });
  return { filas: out, resumen: { total: out.length, ok: out.filter(r => r.estado === 'OK').length, avisos: out.filter(r => r.estado === 'AVISO').length, errores: out.filter(r => r.estado === 'ERROR').length } };
}
export function generarAlias(oficinas) {
  const cuenta = {};
  const lista = oficinas.map(o => {
    const base = o.nombre.replace(/\s*\(PRINCIPAL\)/, '').replace(/\s*\(\d+\)$/, '').trim();
    const c = new Set([o.nombre, base, 'SEGIP ' + base, base + ' ' + o.departamento, o.departamento + ' ' + base]);
    if (/\(PRINCIPAL\)/.test(o.nombre)) { c.add('PRINCIPAL ' + base); c.add('OFICINA PRINCIPAL ' + base); }
    const l = [...c].map(norm).filter(Boolean);
    l.forEach(a => { (cuenta[a] = cuenta[a] || new Set()).add(o.departamento + '|' + o.nombre); });
    return l;
  });
  return lista.map(l => l.filter(a => cuenta[a].size === 1));
}
export const COLUMNAS_BD = ['nombre', 'pais', 'departamento', 'provincia', 'municipio', 'direccion', 'latitud', 'longitud', 'servicios', 'modalidad', 'horario_inicio', 'horario_fin', 'dependencia', 'mapa_url', 'clasificacion', 'por_validar', 'activa'];
const filaBD = (o) => [o.nombre, o.pais, o.departamento, o.provincia, o.municipio, o.direccion, o.lat, o.lng, '{' + o.servicios.join(',') + '}', o.modalidad, o.horarioInicio, o.horarioFin, o.dependencia, o.mapaUrl, o.clasificacion, o.porValidar, o.activa];
export function aCSV(of) {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  return [COLUMNAS_BD.map(q).join(','), ...of.map(o => filaBD(o).map(q).join(','))].join('\n');
}
export function aSQL(of) {
  const e = (v) => v === null || v === undefined || v === '' ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
  return 'insert into oficina (' + COLUMNAS_BD.join(', ') + ') values\n' + of.map(o => '  (' + filaBD(o).map(e).join(', ') + ')').join(',\n') + ';\n';
}
