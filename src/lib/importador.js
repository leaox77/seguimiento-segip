import * as XLSX from 'xlsx';
import { norm, mejores } from './normalizar.js';
const CLAVES = ['FECHA', 'DEPARTAMENTO', 'OFICINA', 'FUNCIONARIO', 'OPERADOR', 'REGIONAL', 'CANTIDAD', 'CATEGORIA', 'NUEVO'];
export function leerLibro(buf, archivo) {
  const wb = XLSX.read(buf, { type: 'array' });
  const hojas = [];
  for (const nombre of wb.SheetNames) {
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: '' });
    let h = -1;
    for (let i = 0; i < Math.min(filas.length, 15) && h < 0; i++) {
      const cel = filas[i].map(norm);
      if (cel.filter(c => CLAVES.some(k => c === k || c.startsWith(k))).length >= 2) h = i;
    }
    if (h < 0) continue;
    const cab = filas[h].map((c, j) => String(c).trim() || 'COL' + j);
    const m = filas.slice(0, h).flat().join(' ').match(/DEL\s+(\d{2})\/(\d{2})\/(\d{4})/i);
    const datos = filas.slice(h + 1).filter(f => f.some(c => c !== '')).map(f => Object.fromEntries(cab.map((c, j) => [c, f[j]])));
    hojas.push({ id: archivo + '|' + nombre, archivo, nombre, filas: datos, fechaTitulo: m ? { d: +m[1], m: +m[2], y: +m[3] } : null });
  }
  return hojas;
}
export async function leerArchivo(file) { return leerLibro(new Uint8Array(await file.arrayBuffer()), file.name); }
// Papel de cada hoja segun los reportes reales del SEGIP (03/12/2026).
// uso: produccion = se suma al dashboard; conciliacion = solo se compara; defecto = si se cuenta por defecto.
const CFG = {
  'CEDULA NUEVA ANTIGUA': { tipo: 'CI', uso: 'produccion', defecto: true, qty: 'TOTAL EMISION DOCUMENTAL', nota: 'Una fila por cedula emitida. Fuente principal de CI.' },
  'CEDULA DIGITAL': { tipo: 'CIE', uso: 'produccion', defecto: true, qty: 'TOTAL', estado: 'EMITIDO', nota: 'Cedula de identidad de extranjero (CIE). Se registra igual que la CI. Solo estado EMITIDO.' },
  'PROD LICENCIAS': { tipo: 'LC', uso: 'produccion', defecto: true, qty: 'TOTAL', nota: 'TOTAL = nuevo + renovado + duplicado (ascenso ya esta incluido).' },
  'LICENCIA DIGITAL': { tipo: 'LC', uso: 'produccion', defecto: true, qty: 'TOTAL', nota: 'Licencia digital. Por confirmar si cuenta como LC.' },
  'CEDULAS': { tipo: 'CI', uso: 'produccion', defecto: false, qty: 'EMITIDAS', nota: 'Repite las mismas emisiones de CEDULA NUEVA-ANTIGUA (verificado el 03/12).' },
  'NACIONAL OPERADOR': { tipo: 'CI', uso: 'conciliacion', defecto: true, qty: 'CEDULAS EMITIDAS', nota: 'Resumen por operador: se usa para conciliar, no suma.' },
  'PROD EXTRANJERIA': { tipo: 'CIE', uso: 'produccion', defecto: false, qty: 'CEDULAS EMITIDAS', nota: 'Cedulas de identidad de extranjero (CIE). No estan en CEDULA NUEVA-ANTIGUA. Por confirmar si se suman o repiten CEDULA DIGITAL.' },
  'CEDULAS EDA': { tipo: 'CI', uso: 'produccion', defecto: false, qty: null, nota: 'Emision automatizada (EDA), sin operador. Por confirmar.' },
  'LICENCIAS EDA': { tipo: 'LC', uso: 'produccion', defecto: false, qty: null, nota: 'Emision automatizada (EDA), sin operador. Por confirmar.' },
};
export const tipoHoja = (nombre) => { const n = norm(nombre); if (n.includes('BIOMETRIZADOS') || n.includes('NACIDOS') || n.includes('RESUMEN')) return null; if (n.includes('LICENCIA')) return 'LC'; if (n.includes('CEDULA') && n.includes('DIGITAL')) return 'CIE'; if (n.includes('CEDULA')) return 'CI'; return null; };
export const cfgHoja = (nombre) => CFG[norm(nombre)] || (tipoHoja(nombre) ? { tipo: tipoHoja(nombre), uso: 'produccion', defecto: false, qty: null, nota: 'Hoja no reconocida: revisar antes de contar.' } : null);
export const incluirPorDefecto = (nombre) => { const c = cfgHoja(nombre); return !!(c && c.defecto); };
function parseFecha(v) {
  if (typeof v === 'number') { const dt = new Date(Math.round((v - 25569) * 86400000)); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }; }
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return { y: +m[1], m: +m[2], d: +m[3] };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return { y: +m[3], m: +m[2], d: +m[1] };
  return null;
}
const iso = (f) => f.y + '-' + String(f.m).padStart(2, '0') + '-' + String(f.d).padStart(2, '0');
const col = (cab, alias) => { for (const a of alias) { const k = cab.find(x => norm(x) === a); if (k) return k; } return cab.find(k => alias.some(a => norm(k).startsWith(a))); };
const limpio = (s) => String(s).replace(/\s+/g, ' ').trim().toUpperCase();
export function procesar(hojas, ctx) {
  const out = { filas: 0, usadas: 0, corregidas: 0, sinProduccion: 0, rechazos: [], pendientes: [], registros: [], avisos: [], conciliacion: [], altas: { oficinas: [], operadores: [] } };
  const agg = {}; const pend = {}; const ya = new Set(); const auto = !!ctx.auto;
  const ofIdx = ctx.oficinas.map(o => ({ id: o.id, nombre: o.nombre, n: norm(o.nombre), d: String(norm(o.departamento || '')).toUpperCase() }));
  const opIdx = ctx.operadores.map(o => ({ id: o.id, oficinaId: o.oficinaId, nombre: o.nombre, n: norm(o.nombre) }));
  let nextOf = Math.max(0, ...ofIdx.map(o => o.id)) + 1, nextOp = Math.max(0, ...opIdx.map(o => o.id)) + 1;
  const cacheOf = new Map(), cacheOp = new Map();
  const aviso = (t) => { if (!ya.has(t)) { ya.add(t); out.avisos.push(t); } };
  const pendiente = (tipo, texto, lista) => { const k = tipo + '|' + norm(texto); const p = pend[k] || (pend[k] = { tipo, texto, cuenta: 0, sug: mejores(texto, lista) }); p.cuenta++; };

  const NUM = { UNO: '1', DOS: '2', TRES: '3', CUATRO: '4', CINCO: '5', SEIS: '6', SIETE: '7', OCHO: '8', NUEVE: '9', DIEZ: '10', ONCE: '11', DOCE: '12' };
  const STOP = new Set(['DE', 'DEL', 'LA', 'EL', 'Y', 'SEGIP', 'OFICINA', 'DISTRITAL']);
  const tk = (x) => String(norm(x)).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(t => t && !STOP.has(t)).map(t => NUM[t] || t);
  const tipoNuevo = (t, p) => /BRIGADA|MOVIL|DOMICILIO|ED10|DESCONCENTRADA/.test(String(norm(t)).toUpperCase()) ? 'Unidad movil / brigada' : (String(norm(p || 'BOLIVIA')).toUpperCase() !== 'BOLIVIA' ? 'Exterior' : 'Sin clasificar');
  function coincidir(txt, dep) {
    const d = String(norm(dep || '')).toUpperCase(); const dt = d.split(' ');
    let cand = d ? ofIdx.filter(o => o.d === d) : []; const acot = cand.length > 0; if (!acot) cand = ofIdx;
    const partes = String(txt).split(' - ');
    const base = tk(txt);
    const vars = [base, tk(partes[partes.length - 1]), base.filter(t => t !== 'MOVIL' && t !== 'BRIGADA'), base.filter(t => !dt.includes(t))];
    for (const v of vars) { if (!v.length) continue; const k = v.slice().sort().join(' '); const ig = cand.filter(o => tk(o.nombre).sort().join(' ') === k); if (ig.length === 1) return ig[0].id; }
    if (acot && base.includes('PRINCIPAL')) { const pr = cand.filter(o => tk(o.nombre).includes('PRINCIPAL')); if (pr.length === 1) return pr[0].id; }
    if (acot) for (const v of vars) { if (!v.length || v.join('').length < 4) continue; const sub = cand.filter(o => { const t = tk(o.nombre); return v.every(x => t.includes(x)); }); if (sub.length === 1) return sub[0].id; }
    return null;
  }
  function resolverOficina(txt, dep, pais, crear) {
    const n = norm(txt); if (cacheOf.has(n)) return cacheOf.get(n);
    let id = ctx.alias.oficina[n] || (ofIdx.find(o => o.n === n) || {}).id || null;
    if (!id) id = coincidir(txt, dep);
    if (!id && !auto) { const cont = ofIdx.filter(o => n.includes(o.n)).sort((a, b) => b.n.length - a.n.length)[0]; if (cont) id = cont.id; }
    if (!id) { const b = mejores(txt, ofIdx, 1)[0]; if (b && b.score >= (auto ? 0.9 : 0.8)) id = b.id; }
    if (!id && crear) { id = nextOf++; const o = { id, nombre: limpio(txt), departamento: limpio(dep || ''), pais: limpio(pais || 'BOLIVIA'), tipo: tipoNuevo(txt, pais), fechaApertura: null, lat: null, lng: null, historial: [], porValidar: true }; out.altas.oficinas.push(o); ofIdx.push({ id, nombre: o.nombre, n }); }
    if (id) cacheOf.set(n, id); return id;
  }
  function resolverOperador(txt, ofId, crear) {
    const pn = norm(txt); const key = pn + '|' + (ofId || 0); if (cacheOp.has(key)) return cacheOp.get(key);
    let id = ctx.alias.operador[pn] || null;
    if (!id) { const propios = ofId ? opIdx.filter(o => o.oficinaId === Number(ofId)) : opIdx; const b = mejores(txt, propios, 1)[0]; if (b && b.score >= 0.85) id = b.id; }
    if (!id && auto) { const b = mejores(txt, opIdx, 1)[0]; if (b && b.score >= 0.92) id = b.id; }
    if (!id && auto && crear && ofId) { id = nextOp++; const o = { id, oficinaId: Number(ofId), nombre: limpio(txt), usuarioCI: '', usuarioLIC: '', porValidar: true }; out.altas.operadores.push(o); opIdx.push({ id, oficinaId: o.oficinaId, nombre: o.nombre, n: pn }); }
    if (id) cacheOp.set(key, id); return id;
  }
  const ciPorOp = {}; const conc = {}; const activas = {};
  for (const h of hojas) {
    const cfg = cfgHoja(h.nombre);
    if (!cfg) { aviso('Hoja ignorada (no trae produccion por operador): ' + h.nombre); continue; }
    const cab = Object.keys(h.filas[0] || {});
    const c = { fecha: col(cab, ['FECHA', 'FECHA REGISTRO USUARIO', 'FECHA EMISION', 'FECHA REGISTRO']), dep: col(cab, ['DEPARTAMENTO']), pais: col(cab, ['PAIS']), oficina: col(cab, ['OFICINA', 'REGIONAL', 'LOCALIDAD']), persona: col(cab, ['FUNCIONARIO', 'OPERADOR', 'USUARIO']), estado: col(cab, ['ESTADO']), qty: cfg.qty ? col(cab, [cfg.qty]) : null, lc3: ['NUEVO', 'RENOVADO', 'DUPLICADO'].map(a => col(cab, [a])).filter(Boolean) };
    if (!c.persona) { aviso('Hoja sin columna de funcionario u operador: ' + h.nombre); continue; }
    if (cfg.uso === 'produccion') { const ak = cfg.tipo + (h.fechaTitulo ? ' del ' + h.fechaTitulo.d + '/' + h.fechaTitulo.m + '/' + h.fechaTitulo.y : ''); (activas[ak] = activas[ak] || []).push(h.nombre); }
    let leido = 0, declarado = null, noEmitidas = 0;
    h.filas.forEach((r, i) => {
      if (Object.values(r).some(v => typeof v === 'string' && norm(v) === 'TOTALES') || ['TOTAL', 'TOTALES'].includes(norm(r[c.persona]))) { if (c.qty && typeof r[c.qty] === 'number') declarado = r[c.qty]; return; }
      out.filas++;
      const rech = (motivo) => out.rechazos.push({ hoja: h.nombre, fila: i + 1, motivo, funcionario: r[c.persona] || '', oficina: c.oficina ? r[c.oficina] : '' });
      if (c.estado && cfg.estado && norm(r[c.estado]) !== cfg.estado) { noEmitidas++; return; }
      let f = c.fecha ? parseFecha(r[c.fecha]) : h.fechaTitulo;
      if (!f) return rech('Fecha ausente o ilegible');
      const T = h.fechaTitulo;
      if (T && c.fecha && f.d === T.m && f.m === T.d && f.y === T.y && T.d !== T.m) { f = T; out.corregidas++; }
      else if (T && c.fecha && (f.d !== T.d || f.m !== T.m || f.y !== T.y)) aviso('Hay filas con fecha distinta a la del encabezado en ' + h.nombre + '; se respeta la fecha de la fila.');
      if (f.y < 2011 || f.y > 2027 || f.m < 1 || f.m > 12 || f.d < 1 || f.d > 31) return rech('Fecha fuera de rango');
      const pTxt = String(r[c.persona] == null ? '' : r[c.persona]).trim();
      if (!pTxt) return rech('Sin funcionario');
      let qty = 1;
      if (c.qty) qty = Number(r[c.qty]); else if (cfg.tipo === 'LC' && c.lc3.length) qty = c.lc3.reduce((a, k) => a + (r[k] === '' ? 0 : Number(r[k])), 0);
      if (Number.isNaN(qty)) return rech('Cantidad no numerica');
      leido += qty;
      if (qty <= 0) { out.sinProduccion++; return; }
      if (qty > 400) aviso('Cantidad inusualmente alta en ' + h.nombre + ' (mas de 400 en una fila); revisar.');
      const oTxt = c.oficina ? String(r[c.oficina] == null ? '' : r[c.oficina]).trim() : '';
      const dep = c.dep ? r[c.dep] : ''; const pais = c.pais ? r[c.pais] : '';
      let ofId = oTxt ? resolverOficina(oTxt, dep, pais, false) : null;
      if (oTxt && !ofId && !auto) { pendiente('oficina', oTxt, ofIdx); return; }
      const conCrear = cfg.uso === 'produccion';
      let opId = resolverOperador(pTxt, ofId, false);
      if (!opId && auto && conCrear) { if (!ofId && oTxt) ofId = resolverOficina(oTxt, dep, pais, true); opId = resolverOperador(pTxt, ofId, true); }
      if (!opId) { if (cfg.uso === 'conciliacion') { aviso('Resumen: hay operadores que no existen en el detalle (se ignoran para conciliar).'); return; } if (auto) return rech('Sin oficina para crear al operador'); pendiente('operador', pTxt, ofId ? opIdx.filter(o => o.oficinaId === Number(ofId)) : opIdx); return; }
      const op = opIdx.find(o => o.id === Number(opId));
      if (cfg.uso === 'conciliacion') { conc[opId] = (conc[opId] || 0) + qty; return; }
      if (ofId && op.oficinaId !== Number(ofId)) aviso('Hay operadores que figuran en otra oficina distinta a la registrada (posible traspaso, reasignacion o nombre de oficina distinto).');
      const key = iso(f) + '|' + op.id; const a = agg[key] || (agg[key] = { fecha: iso(f), operadorId: op.id, oficinaId: op.oficinaId, ci: 0, cie: 0, lc: 0 });
      a[cfg.tipo.toLowerCase()] += qty; out.usadas++;
      if (cfg.tipo === 'CI') ciPorOp[op.id] = (ciPorOp[op.id] || 0) + qty;
    });
    if (noEmitidas) aviso(h.nombre + ': ' + noEmitidas + ' filas no emitidas (otro estado) no se cuentan.');
    if (cfg.uso === 'produccion' && declarado !== null) out.conciliacion.push({ tipo: 'total', hoja: h.nombre, declarado, leido, ok: declarado === leido });
  }
  for (const [t, hs] of Object.entries(activas)) if (hs.length > 1) aviso('Hay ' + hs.length + ' hojas de tipo ' + t + ' activas (' + hs.join(', ') + '): pueden repetir las mismas emisiones.');
  if (Object.keys(conc).length) {
    const ids = new Set([...Object.keys(ciPorOp), ...Object.keys(conc)]); const dif = [];
    ids.forEach(id => { const d = ciPorOp[id] || 0, r = conc[id] || 0; if (d !== r) dif.push({ operadorId: Number(id), detalle: d, resumen: r }); });
    out.conciliacion.push({ tipo: 'operador', hoja: 'NACIONAL-OPERADOR', comparados: ids.size, diferencias: dif });
  }
  out.pendientes = Object.values(pend); out.registros = Object.values(agg);
  return out;
}
export function ejemplo(ctx) {
  const ops = ctx.operadores.filter(o => o.oficinaId <= 3).slice(0, 9);
  const of = (id) => ctx.oficinas.find(o => o.id === id).nombre.toUpperCase();
  const ci = [], lc = [];
  ops.forEach((o, i) => {
    let nombre = o.nombre.toUpperCase();
    if (i % 3 === 1) nombre = nombre.split(' ').reverse().join(' ');
    if (i % 3 === 2) nombre = nombre.slice(0, 3) + nombre.slice(4);
    const nf = 25 + ((i * 7) % 25);
    for (let k = 0; k < nf; k++) ci.push({ FECHA: 46307, DEPARTAMENTO: 'LA PAZ', REGIONAL: 'REGIONAL ' + of(o.oficinaId), OPERADOR: nombre, SERIE: 1000 + k });
    lc.push({ DEPARTAMENTO: 'LA PAZ', OFICINA: of(o.oficinaId), FUNCIONARIO: nombre, CATEGORIA: 'B', NUEVO: 10 + i, RENOVADO: 8, DUPLICADO: 1, ASCENSO: 0 });
  });
  ci.push({ FECHA: 46307, DEPARTAMENTO: 'LA PAZ', REGIONAL: of(1), OPERADOR: '', SERIE: 1 });
  ci.push({ FECHA: 46307, DEPARTAMENTO: 'COCHABAMBA', REGIONAL: 'OFICINA NUEVA XYZ', OPERADOR: 'PEREZ JUAN', SERIE: 2 });
  lc.push({ DEPARTAMENTO: 'LA PAZ', OFICINA: of(1), FUNCIONARIO: ops[0].nombre.toUpperCase(), CATEGORIA: 'A', NUEVO: 'abc', RENOVADO: 1, DUPLICADO: 0, ASCENSO: 0 });
  return [
    { id: 'ejemplo|CEDULA NUEVA-ANTIGUA', archivo: 'ejemplo (datos desordenados)', nombre: 'CEDULA NUEVA-ANTIGUA', filas: ci, fechaTitulo: { d: 10, m: 12, y: 2026 } },
    { id: 'ejemplo|PROD.-LICENCIAS', archivo: 'ejemplo (datos desordenados)', nombre: 'PROD.-LICENCIAS', filas: lc, fechaTitulo: { d: 10, m: 12, y: 2026 } },
    { id: 'ejemplo|NACIONAL-RESUMEN', archivo: 'ejemplo (datos desordenados)', nombre: 'NACIONAL-RESUMEN', filas: [{ REGIONAL: 'X', TOTAL: 1 }], fechaTitulo: null },
  ];
}
