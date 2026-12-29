// Almacen del modulo de operaciones (oficinas, personal, asistencia, produccion, monitoreo, brigadas, material).
// Hoy guarda en localStorage con datos de prueba generados; las funciones son la capa que luego se cambia por Supabase.
import { DEPTOS, OFICINAS_BASE } from './catalogo.js';
import { NUBE, nuevoId } from '../lib/modoDatos.js';

const KEY = 'ops_v3';
const subs = new Set();
let S = null;
let version = 0;

// ---------- utilidades ----------
const dos = (n) => String(n).padStart(2, '0');
export const iso = (d) => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
export const hoy = () => iso(new Date());
export const horaAhora = () => { const d = new Date(); return dos(d.getHours()) + ':' + dos(d.getMinutes()); };
export const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const vigente = (a, f) => a.desde <= f && (!a.hasta || a.hasta >= f);
const cruza = (a, desde, hasta) => a.desde <= hasta && (!a.hasta || a.hasta >= desde);
const azarDe = (semilla) => { let s = semilla >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
export function distanciaM(a, b) {
  const R = 6371000, r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

// Puestos tomados del MOF (2017) y del Manual de Puestos (2022). No estan todos: solo los que
// intervienen en el control de oficinas.
export const PUESTOS = {
  dge: 'Director General Ejecutivo',
  dno: 'Director Nacional de Operaciones',
  dnbm: 'Director Nacional de Brigadas Moviles',
  jefe_undci: 'Jefe de la Unidad Nacional de Cedulas de Identidad',
  jefe_undlc: 'Jefe de la Unidad Nacional de Licencias para Conducir',
  jefe_une: 'Jefe de la Unidad Nacional de Extranjeria',
  jefe_unbm: 'Jefe de la Unidad Nacional de Brigadas Moviles',
  resp_valores: 'Jefe de la Unidad Nacional de Valores y Recaudaciones',
  oficial_monitoreo: 'Oficial de Indicadores y Monitoreo',
  enlace_exterior: 'Oficial Enlace Administrativo (oficinas del exterior)',
  director: 'Director departamental',
  resp_operaciones: 'Responsable de operaciones',
  supervisor: 'Supervisor de operaciones',
  resp_oficina: 'Responsable / encargado de oficina',
  oficial_operaciones: 'Oficial de operaciones',
  tec_admin: 'Tecnico administrativo',
  operador: 'Tecnico de operaciones (operador)',
  aux_operaciones: 'Auxiliar de operaciones',
};
export const ORDEN_PUESTO = ['dge', 'dno', 'dnbm', 'jefe_undci', 'jefe_undlc', 'jefe_une', 'jefe_unbm', 'resp_valores', 'oficial_monitoreo', 'enlace_exterior', 'director', 'resp_operaciones', 'supervisor', 'resp_oficina', 'oficial_operaciones', 'tec_admin', 'operador', 'aux_operaciones'];
// quienes marcan asistencia en una oficina
export const PERSONAL_OFICINA = ['resp_oficina', 'oficial_operaciones', 'tec_admin', 'operador', 'aux_operaciones'];

export const RUTAS_OPS = { tablero: '/operaciones', produccion: '/produccion-diaria', monitoreo: '/monitoreo', asistencia: '/asistencia', red: '/red', personal: '/personal', brigadas: '/brigadas', material: '/material', historico: '/historico-docs', config: '/config-ops' };
export const NOMBRE_RUTA = { tablero: 'Tablero', produccion: 'Produccion diaria', monitoreo: 'Monitoreo', asistencia: 'Asistencia', red: 'Oficinas y mapa', personal: 'Personal y puestos', brigadas: 'Brigadas', material: 'Material valorado', historico: 'Historico por documento', config: 'Configuracion' };
const W = (t) => t.split(' ');
const TODAS = W('produccion red personal brigadas config');
// nivel: Nacional / Exterior / Departamental / Oficina. rutas = secciones visibles, acciones = lo que puede hacer
export const ACCESOS = {
  dge: { nivel: 'Nacional', rutas: W('produccion red personal brigadas'), acciones: [], resumen: 'Ve toda la red del pais, solo para consulta.' },
  dno: { nivel: 'Nacional', rutas: TODAS, acciones: W('aprobarProduccion subsanarProduccion consolidar monitoreo editarOficina gestionarPersonal brigadas revisarMaterial config'), resumen: 'Dirige las oficinas de todo el pais: subsana y consolida produccion, gestiona personal y brigadas y define la configuracion.' },
  dnbm: { nivel: 'Nacional', rutas: W('produccion red personal brigadas'), acciones: ['brigadas'], resumen: 'Planifica y comisiona brigadas moviles y semipermanentes; ve su produccion y asistencia.' },
  jefe_unbm: { nivel: 'Nacional', rutas: W('produccion red personal brigadas'), acciones: ['brigadas'], resumen: 'Coordina y controla las unidades moviles; consolida su produccion.' },
  jefe_undci: { nivel: 'Nacional', rutas: W('produccion red'), acciones: [], tipos: ['CI'], resumen: 'Supervisa la emision de cedulas de identidad a nivel nacional (solo consulta).' },
  jefe_undlc: { nivel: 'Nacional', rutas: W('produccion red'), acciones: [], tipos: ['LC'], resumen: 'Supervisa la emision de licencias para conducir a nivel nacional (solo consulta).' },
  jefe_une: { nivel: 'Nacional', rutas: W('produccion red'), acciones: [], tipos: ['CIE'], resumen: 'Supervisa la emision de cedulas de extranjero, en el pais y en el exterior (solo consulta).' },
  resp_valores: { nivel: 'Nacional', rutas: W('produccion red'), acciones: ['revisarMaterial'], resumen: 'Controla el material valorado (AV-10) y lo concilia con la produccion.' },
  oficial_monitoreo: { nivel: 'Nacional', rutas: W('produccion red'), acciones: ['consolidar'], resumen: 'Actualiza y consolida los reportes diarios de produccion y monitorea el funcionamiento de las oficinas.' },
  enlace_exterior: { nivel: 'Exterior', rutas: W('produccion red personal'), acciones: ['monitoreo'], resumen: 'Da seguimiento a las oficinas del exterior.' },
  director: { nivel: 'Departamental', rutas: W('produccion red personal brigadas'), acciones: W('editarOficina gestionarPersonal brigadas'), resumen: 'Dirige las oficinas de su departamento; gestiona personal y brigadas y edita los datos de sus oficinas.' },
  resp_operaciones: { nivel: 'Departamental', rutas: W('produccion red personal brigadas'), acciones: W('aprobarProduccion subsanarProduccion consolidar monitoreo editarOficina gestionarPersonal brigadas revisarMaterial'), resumen: 'Controla la emision documental de su departamento: aprueba, subsana y consolida produccion, y gestiona personal y brigadas.' },
  supervisor: { nivel: 'Departamental', rutas: W('produccion red personal'), acciones: ['revisarMaterial'], resumen: 'Supervisa las oficinas que tiene a cargo y revisa su material valorado.' },
  resp_oficina: { nivel: 'Oficina', rutas: W('produccion red personal'), acciones: W('aprobarProduccion consolidar monitoreo editarOficina revisarMaterial marcarAsistencia'), resumen: 'Aprueba la produccion de sus operadores, reporta los cortes de monitoreo y mantiene los datos de su oficina.' },
  oficial_operaciones: { nivel: 'Oficina', rutas: W('produccion red'), acciones: ['marcarAsistencia'], resumen: 'Apoya la operacion de su oficina; ve la produccion y el material de su oficina.' },
  tec_admin: { nivel: 'Oficina', rutas: W('red'), acciones: W('revisarMaterial marcarAsistencia'), resumen: 'Administra el material valorado de su oficina.' },
  operador: { nivel: 'Oficina', rutas: W('produccion'), acciones: W('registrarProduccion marcarAsistencia'), resumen: 'Sube su produccion del dia.' },
  aux_operaciones: { nivel: 'Oficina', rutas: W('produccion'), acciones: ['marcarAsistencia'], resumen: 'Apoya en su oficina.' },
};

export const TIPOS = {
  LC: { nombre: 'Licencias', campos: ['nuevo', 'renovado', 'duplicado', 'ascenso'] },
  CI: { nombre: 'Cedulas', campos: ['nuevo', 'renovado', 'duplicado'] },
  CIE: { nombre: 'Cedulas de extranjero', campos: ['nuevo', 'renovado', 'duplicado'] },
  DIG: { nombre: 'Duplicados digitales', campos: ['ci', 'lc'] },
  CERT: { nombre: 'Certificaciones', campos: ['digital', 'datos'] },
  BIOM: { nombre: 'Biometrizados', campos: ['primera', 'actualizacion'] },
};

export const CORTES = [
  { id: 'inicio', nombre: 'Inicio de jornada', desde: '06:00', hasta: '09:00' },
  { id: 'medio', nombre: 'Medio dia', desde: '12:00', hasta: '13:00' },
  { id: 'cierre', nombre: 'Cierre de jornada', desde: '15:00', hasta: '23:59' },
];
export const ESTADOS_SISTEMA = ['BUENO', 'REGULAR', 'MALO'];
export const OBS_PERSONAL = ['Inasistencias', 'Acefalias', 'Vacaciones', 'Licencias medicas', 'Ninguna'];
export const CONTINGENCIAS = ['Cortes de energia', 'Caida de internet', 'Conflictos sociales', 'Clima', 'Ninguna'];
export const ESTADOS_PROD = { enviado: 'Enviado al responsable', observado: 'Devuelto para corregir', aprobado: 'Aprobado por el responsable', consolidado: 'Incluido en el reporte final' };
export const ESTADOS_MATERIAL = ['SIN UTILIZAR', 'UTILIZADO', 'ANULADO', 'EN PROCESO'];

export const PARAMS_BASE = {
  // valores de ejemplo, parametrizables
  metaOperador: 60,
  umbralCumple: 90, umbralParcial: 75, umbralBajo: 50,
  saturacion: 15,
  radioGeocercaM: 100,
  horaEntrada: '07:30',
  tiposActivos: { LC: true, CI: true, CIE: true, DIG: true, CERT: true, BIOM: true },
  enfasis: 'LC',
  alarmas: true,
};

// ---------- persistencia ----------
function guardar() {
  version++;
  if (!NUBE) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* sin espacio: sigue en memoria */ }
  subs.forEach((f) => f());
}
function cargar() {
  if (S) return S;
  try { const t = localStorage.getItem(KEY); if (t) S = JSON.parse(t); } catch { S = null; }
  if (!S || S.v !== 1) { S = sembrar(hoy()); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* memoria */ } }
  return S;
}
export const st = () => cargar();
export const suscribir = (f) => { subs.add(f); return () => subs.delete(f); };
export const versionOps = () => version;
export function reiniciarDatos() { if (NUBE) return; S = sembrar(hoy()); guardar(); }
const nid = () => (NUBE ? nuevoId() : (S.seq = (S.seq || 1000) + 1));

// ---------- modo Supabase ----------
const COLECCIONES = ['oficinas', 'personas', 'asignaciones', 'brigadas', 'produccion', 'memorandos', 'nacional', 'asistencias', 'monitoreo', 'material', 'documentos'];
export function hidratar(datos) { S = { v: 1, ...Object.fromEntries(COLECCIONES.map((c) => [c, datos[c] || []])), params: datos.params || {} }; version++; }
// base vacia: solo el catalogo de oficinas y un primer usuario administrador
export function estadoInicial() {
  const f = hoy(), id = nuevoId();
  return {
    oficinas: OFICINAS_BASE.map((o) => ({ ...o, activa: true, extranjeria: o.dep === 'EXT', direcciones: [], habilitados: o.dep === 'EXT' ? ['CI'] : Object.keys(TIPOS) })),
    personas: [{ id, nombre: 'Administrador inicial', ci: '', genero: '' }],
    asignaciones: [{ id: id + 1, personaId: id, puesto: 'dno', dep: null, oficinaId: null, desde: f, hasta: null }],
    params: { ...PARAMS_BASE },
  };
}

export function editarAsignacion(id, d) {
  const a = st().asignaciones.find((x) => x.id === Number(id));
  if (!a) return 'No existe';
  const nivel = (ACCESOS[d.puesto] || {}).nivel;
  if (!nivel) return 'Puesto no valido';
  if (!d.desde) return 'Falta la fecha de inicio';
  if (d.hasta && d.hasta < d.desde) return 'La fecha final es anterior a la inicial';
  if (nivel === 'Oficina' && !d.oficinaId) return 'Elige la oficina';
  if (nivel === 'Departamental' && !d.dep) return 'Elige el departamento';
  const o = nivel === 'Oficina' ? oficina(d.oficinaId) : null;
  Object.assign(a, { puesto: d.puesto, oficinaId: o ? o.id : null, dep: o ? o.dep : nivel === 'Departamental' ? d.dep : nivel === 'Exterior' ? 'EXT' : null, desde: d.desde, hasta: d.hasta || null });
  guardar(); return null;
}

// ---------- datos de prueba ----------
const NOMBRES = ['Rosa', 'Juan', 'Carmen', 'Luis', 'Ana', 'Marco', 'Lidia', 'Jorge', 'Paola', 'Edwin', 'Sonia', 'Ramiro', 'Gabriela', 'Hugo', 'Veronica', 'Wilber', 'Norma', 'Diego', 'Reyna', 'Erika', 'Ivan', 'Celia', 'Fabian', 'Julia'];
const APELLIDOS = ['Quispe', 'Mamani', 'Choque', 'Flores', 'Gutierrez', 'Vargas', 'Rojas', 'Condori', 'Apaza', 'Torrez', 'Cruz', 'Limachi', 'Suarez', 'Ortiz', 'Nina', 'Huanca', 'Arce', 'Salas', 'Yapu', 'Copa'];

export function sembrar(f0) {
  const rnd = azarDe(20261218);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const s = { v: 1, seq: 1000, memorandos: [], nacional: [], oficinas: [], personas: [], asignaciones: [], brigadas: [], asistencias: [], produccion: [], monitoreo: [], material: [], documentos: [], params: { ...PARAMS_BASE } };
  const desdeBase = sumarDias(f0, -400);
  const persona = (genero) => { const p = { id: ++s.seq, nombre: pick(NOMBRES) + ' ' + pick(APELLIDOS) + ' ' + pick(APELLIDOS), ci: String(3000000 + Math.floor(rnd() * 9000000)), genero: genero || (rnd() < 0.5 ? 'F' : 'M') }; s.personas.push(p); return p; };
  const asignar = (p, puesto, dep, oficinaId, desde, hasta, extra) => s.asignaciones.push({ id: ++s.seq, personaId: p.id, puesto, dep, oficinaId: oficinaId || null, desde, hasta: hasta || null, ...extra });

  OFICINAS_BASE.forEach((o) => {
    const dir = o.principal ? 'Av. 20 de Octubre (ejemplo)' : 'Direccion por registrar';
    s.oficinas.push({ ...o, activa: true, extranjeria: o.principal || o.dep === 'EXT', direcciones: [{ direccion: dir, desde: desdeBase, hasta: null, por: 'Carga inicial' }] });
  });
  // un cambio de direccion de ejemplo para ver el historico
  const lp = s.oficinas.find((o) => o.nombre === 'Principal La Paz');
  lp.direcciones = [{ direccion: 'Calle Mercado (ejemplo)', desde: desdeBase, hasta: sumarDias(f0, -120), por: 'Carga inicial' }, { direccion: 'Av. 20 de Octubre (ejemplo)', desde: sumarDias(f0, -119), hasta: null, por: 'Responsable de oficina' }];

  // DNO
  asignar(persona(), 'dno', null, null, desdeBase);
  ['dge', 'dnbm', 'jefe_undci', 'jefe_undlc', 'jefe_une', 'jefe_unbm', 'resp_valores', 'oficial_monitoreo'].forEach((pu) => asignar(persona(), pu, null, null, desdeBase));
  asignar(persona(), 'enlace_exterior', 'EXT', null, desdeBase);
  const deps = Object.keys(DEPTOS).filter((d) => d !== 'EXT');
  deps.forEach((d) => {
    const ofs = s.oficinas.filter((o) => o.dep === d);
    const nDir = ['LP', 'SC', 'CB'].includes(d) ? 2 : 1;
    for (let i = 0; i < nDir; i++) asignar(persona(), 'director', d, null, desdeBase);
    const ro = persona();
    asignar(ro, 'resp_operaciones', d, null, desdeBase);
    if (d === 'BE' || d === 'PD') asignar(ro, 'resp_oficina', d, ofs.find((o) => o.principal).id, desdeBase, null, { dobleCargo: true });
    if (ofs.length > 6) {
      const sup = persona();
      asignar(sup, 'supervisor', d, null, desdeBase, null, { oficinas: ofs.slice(0, Math.ceil(ofs.length / 2)).map((o) => o.id) });
      const sup2 = persona();
      asignar(sup2, 'supervisor', d, null, desdeBase, null, { oficinas: ofs.slice(Math.ceil(ofs.length / 2)).map((o) => o.id) });
    }
  });
  s.oficinas.forEach((o) => {
    const yaResp = s.asignaciones.some((a) => a.puesto === 'resp_oficina' && a.oficinaId === o.id);
    if (!yaResp) {
      // cambio de encargado hace 60 dias en las oficinas principales, para ver el historico
      if (o.principal) { asignar(persona(), 'resp_oficina', o.dep, o.id, desdeBase, sumarDias(f0, -61)); asignar(persona(), 'resp_oficina', o.dep, o.id, sumarDias(f0, -60)); }
      else asignar(persona(), 'resp_oficina', o.dep, o.id, desdeBase);
    }
    const n = o.dep === 'EXT' ? 1 : o.principal ? 6 : 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) asignar(persona(), 'operador', o.dep, o.id, desdeBase);
    if (o.dep !== 'EXT') {
      asignar(persona(), 'tec_admin', o.dep, o.id, desdeBase);
      if (o.principal) { asignar(persona(), 'oficial_operaciones', o.dep, o.id, desdeBase); asignar(persona(), 'aux_operaciones', o.dep, o.id, desdeBase); }
    }
  });
  // traslados de ejemplo: algunos operadores cambian de oficina hace 20 dias
  const ops = s.asignaciones.filter((a) => a.puesto === 'operador' && a.dep !== 'EXT');
  for (let i = 0; i < 12; i++) {
    const a = ops[Math.floor(rnd() * ops.length)];
    if (a.hasta) continue;
    const destino = pick(s.oficinas.filter((o) => o.dep === a.dep && o.id !== a.oficinaId));
    if (!destino) continue;
    a.hasta = sumarDias(f0, -21);
    asignar({ id: a.personaId }, 'operador', a.dep, destino.id, sumarDias(f0, -20), null, { motivo: 'Traslado' });
  }
  // brigadas: un operador sale de su oficina unos dias
  const brig = [
    { nombre: 'Brigada Achacachi rural', dep: 'LP', lugar: 'Comunidades de Omasuyos', lat: -16.0, lng: -68.6, desde: sumarDias(f0, -3), hasta: sumarDias(f0, 1) },
    { nombre: 'Brigada Chiquitania', dep: 'SC', lugar: 'San Rafael de Velasco', lat: -16.79, lng: -60.67, desde: sumarDias(f0, -8), hasta: sumarDias(f0, -4) },
    { nombre: 'Brigada Tropico', dep: 'CB', lugar: 'Shinahota', lat: -16.99, lng: -65.24, desde: f0, hasta: sumarDias(f0, 2) },
  ];
  brig.forEach((b) => {
    const bid = ++s.seq;
    const cand = s.asignaciones.filter((a) => a.puesto === 'operador' && a.dep === b.dep && vigente(a, b.desde));
    const sel = [cand[0], cand[3]].filter(Boolean);
    s.brigadas.push({ id: bid, ...b, estado: b.hasta < f0 ? 'Cerrada' : 'Activa' });
    sel.forEach((a) => asignar({ id: a.personaId }, 'comision_brigada', b.dep, a.oficinaId, b.desde, b.hasta, { brigadaId: bid }));
  });

  s.oficinas.forEach((o) => { o.habilitados = o.dep === 'EXT' ? ['CI'] : ['LC', 'CI', 'CIE', 'DIG', 'CERT', 'BIOM']; });
  brig.push({ nombre: 'Brigada Buenos Aires', dep: 'EXT', lugar: 'Buenos Aires, Argentina', lat: -34.6, lng: -58.4, desde: f0, hasta: sumarDias(f0, 3) });
  { const b = brig[brig.length - 1]; s.brigadas.push({ id: ++s.seq, ...b, estado: 'Activa' }); }
  // produccion de los ultimos 10 dias
  for (let k = 9; k >= 0; k--) {
    const f = sumarDias(f0, -k);
    const dow = new Date(f + 'T12:00:00').getDay();
    if (dow === 0) continue;
    s.asignaciones.filter((a) => a.puesto === 'operador' && vigente(a, f)).forEach((a) => {
      if (rnd() < 0.08) return; // falto
      if (k === 0 && rnd() < 0.35) return; // hoy aun no envio
      const o = s.oficinas.find((x) => x.id === a.oficinaId);
      const com = s.asignaciones.find((c) => c.puesto === 'comision_brigada' && c.personaId === a.personaId && vigente(c, f));
      const fac = dow === 6 ? 0.5 : 1;
      const n = (m) => Math.floor(rnd() * m * fac);
      const ext = o.dep === 'EXT';
      const reg = {
        id: ++s.seq, fecha: f, personaId: a.personaId, oficinaId: a.oficinaId,
        brigadaId: com ? com.brigadaId : null, origen: com ? 'BRIGADA' : 'OFICINA',
        LC: ext ? { nuevo: 0, renovado: 0, duplicado: 0, ascenso: 0 } : { nuevo: n(10), renovado: n(18), duplicado: n(4), ascenso: n(3) },
        CI: { nuevo: n(8), renovado: n(22), duplicado: n(6) },
        CIE: o.extranjeria && !ext ? { nuevo: n(3), renovado: n(3), duplicado: n(1) } : { nuevo: 0, renovado: 0, duplicado: 0 },
        DIG: ext ? { ci: 0, lc: 0 } : { ci: n(5), lc: n(6) },
        CERT: { digital: 0, datos: ext ? 0 : n(6) },
        BIOM: { primera: ext ? 0 : n(4), actualizacion: ext ? 0 : n(9) },
        demo: true,
        enProceso: rnd() < 0.15 ? 1 : 0, cancelados: rnd() < 0.08 ? 1 : 0,
        hora: '18:' + dos(Math.floor(rnd() * 59)),
        estado: k >= 2 ? 'consolidado' : k === 1 ? 'aprobado' : rnd() < 0.15 ? 'observado' : 'enviado',
        notas: [], cambios: [],
      };
      if (reg.estado === 'observado') reg.notas.push({ por: 'Responsable de oficina', texto: 'Revisa el total de renovaciones, no cuadra con el AV-10', fecha: f });
      s.produccion.push(reg);
    });
  }

  // asistencia de hoy
  s.asignaciones.filter((a) => PERSONAL_OFICINA.includes(a.puesto) && vigente(a, f0)).forEach((a) => {
    if (rnd() < 0.12) return;
    const com = s.asignaciones.find((c) => c.puesto === 'comision_brigada' && c.personaId === a.personaId && vigente(c, f0));
    const base = com ? s.brigadas.find((b) => b.id === com.brigadaId) : s.oficinas.find((o) => o.id === a.oficinaId);
    const lejos = rnd() < 0.1;
    const lat = base.lat + (lejos ? 0.004 : (rnd() - 0.5) * 0.0008), lng = base.lng + (lejos ? 0.003 : (rnd() - 0.5) * 0.0008);
    const d = distanciaM(base, { lat, lng });
    s.asistencias.push({ id: ++s.seq, personaId: a.personaId, fecha: f0, hora: '07:' + dos(Math.floor(rnd() * 50)), lat, lng, distanciaM: d, dentro: d <= s.params.radioGeocercaM, oficinaId: a.oficinaId, brigadaId: com ? com.brigadaId : null });
  });

  // monitoreo de atencion: ayer completo, hoy inicio y parte de medio dia
  [sumarDias(f0, -1), f0].forEach((f, idx) => {
    s.oficinas.forEach((o) => {
      CORTES.forEach((c, ci) => {
        if (idx === 1 && ci === 2) return;
        if (rnd() < (idx === 1 && ci === 1 ? 0.5 : 0.15)) return;
        const op = 1 + Math.floor(rnd() * (o.principal ? 6 : 3));
        const est = rnd() < 0.08 ? 'MALO' : rnd() < 0.3 ? 'REGULAR' : 'BUENO';
        const fila = Math.floor(rnd() * (o.principal ? 60 : 15)), sala = Math.floor(rnd() * 20), mesa = Math.min(op, Math.floor(rnd() * 6));
        s.monitoreo.push({ id: ++s.seq, fecha: f, oficinaId: o.id, corte: c.id, hora: c.desde.slice(0, 2) === '06' ? '07:' + dos(Math.floor(rnd() * 59)) : c.desde.slice(0, 3) + dos(Math.floor(rnd() * 50)), fila, sala, mesa, operadores: op, estadoSistema: est, obsPersonal: rnd() < 0.2 ? ['Licencias medicas'] : ['Ninguna'], contingencias: est === 'MALO' ? ['Caida de internet'] : rnd() < 0.05 ? ['Clima'] : ['Ninguna'], observacion: est === 'MALO' ? 'Sin sistema desde las 10:00' : '', por: 'Responsable de oficina' });
      });
    });
  });

  // material valorado de hoy (AV-10): correlativos por operador
  let serieCI = 284000, serieLP = 1156700;
  s.asignaciones.filter((a) => a.puesto === 'operador' && vigente(a, f0) && a.dep === 'LP').slice(0, 12).forEach((a, i) => {
    const lotes = [{ tipo: 'CI', serie: 'BO-2', desde: serieCI }, { tipo: 'LAMINA', serie: 'LP-1', desde: serieLP }];
    serieCI += 40; serieLP += 40;
    lotes.forEach((l) => {
      const items = [];
      for (let k = 0; k < 40; k++) {
        const usado = k < 22 + (i % 6);
        const estado = usado ? (k === 5 && i % 3 === 0 ? 'ANULADO' : k === 9 && i % 4 === 0 ? 'EN PROCESO' : 'UTILIZADO') : 'SIN UTILIZAR';
        items.push({ numero: l.desde + k, estado, ci: usado ? String(4000000 + Math.floor(rnd() * 9000000)) : '', nombre: usado ? pick(NOMBRES) + ' ' + pick(APELLIDOS) : '', boleta: usado ? '2026120' + Math.floor(rnd() * 1e9) : '', tipoBoleta: usado ? (rnd() < 0.5 ? 'Fisica' : 'Digital') : '' });
      }
      s.material.push({ id: ++s.seq, fecha: f0, personaId: a.personaId, oficinaId: a.oficinaId, tipo: l.tipo, serie: l.serie, desde: l.desde, hasta: l.desde + 39, items, estado: 'En llenado', revisadoPor: null });
    });
  });

  // documentos (reportes del sistema) para el historico con genero y edad cuando el documento los trae
  const DOCS = [
    { doc: 'Reporte DNO - Cedulas', tipo: 'CI', genero: true, edad: true },
    { doc: 'Produccion nacional de licencias', tipo: 'LC', genero: false, edad: false },
    { doc: 'Licencia digital', tipo: 'LC', genero: true, edad: true },
    { doc: 'Cedula digital', tipo: 'CI', genero: true, edad: true },
    { doc: 'Produccion de extranjeria', tipo: 'CIE', genero: true, edad: true },
    { doc: 'Reporte nacional por operador', tipo: 'CI', genero: false, edad: false },
  ];
  const RANGOS = ['0-17', '18-29', '30-44', '45-59', '60+'];
  for (let k = 6; k >= 1; k--) {
    const f = sumarDias(f0, -k);
    DOCS.forEach((d) => {
      s.oficinas.filter((o) => o.principal || o.dep === 'EXT').forEach((o) => {
        if (d.tipo === 'LC' && o.dep === 'EXT') return;
        if (d.tipo === 'CIE' && o.dep === 'EXT') return;
        const filas = d.genero ? ['F', 'M'].flatMap((g) => (d.edad ? RANGOS : [null]).map((r) => [g, r])) : [[null, null]];
        filas.forEach(([g, r]) => s.documentos.push({ doc: d.doc, tipo: d.tipo, desde: f, hasta: f, oficinaId: o.id, genero: g, edad: r, cantidad: Math.floor(rnd() * (g ? 12 : 60)) }));
      });
    });
  }
  return s;
}

// ---------- consultas de estructura ----------
export const getParams = () => ({ ...PARAMS_BASE, ...st().params, tiposActivos: { ...PARAMS_BASE.tiposActivos, ...(st().params.tiposActivos || {}) } });
export function guardarParams(p) {
  const n = { ...getParams(), ...p };
  for (const k of ['metaOperador', 'umbralCumple', 'umbralParcial', 'umbralBajo', 'saturacion', 'radioGeocercaM']) { n[k] = Number(n[k]); if (!Number.isFinite(n[k]) || n[k] <= 0) return 'El valor de ' + k + ' debe ser mayor que cero'; }
  if (!(n.umbralCumple > n.umbralParcial && n.umbralParcial > n.umbralBajo)) return 'Los umbrales deben ir de mayor a menor';
  if (!Object.values(n.tiposActivos).some(Boolean)) return 'Debe quedar al menos un tipo de documento activo';
  st().params = n; guardar(); return null;
}
export const tiposActivos = () => { const p = getParams(); const t = Object.keys(TIPOS).filter((k) => p.tiposActivos[k]); return t.sort((a, b) => (a === p.enfasis ? -1 : b === p.enfasis ? 1 : 0)); };

export const oficinas = () => st().oficinas;
export const oficina = (id) => st().oficinas.find((o) => o.id === Number(id));
export const persona = (id) => st().personas.find((p) => p.id === Number(id));
export const nombreDe = (id) => (persona(id) || {}).nombre || '-';
export const direccionVigente = (o, f = hoy()) => ((o.direcciones || []).find((d) => vigente(d, f)) || (o.direcciones || [])[0] || {}).direccion || '';
export const paises = () => [...new Set(st().oficinas.map((o) => o.pais))];

// filtro de ambito comun: { ambito: ''|'nacional'|'exterior', pais, dep, oficinaId }
export function filtrarOficinas(f = {}) {
  return st().oficinas.filter((o) =>
    (!f.ambito || (f.ambito === 'nacional' ? o.pais === 'Bolivia' : o.pais !== 'Bolivia')) &&
    (!f.pais || o.pais === f.pais) && (!f.dep || o.dep === f.dep) && (!f.oficinaId || o.id === Number(f.oficinaId)) &&
    (!f.ids || f.ids.includes(o.id)));
}

export const asignacionesDe = (personaId) => st().asignaciones.filter((a) => a.personaId === Number(personaId)).sort((a, b) => a.desde.localeCompare(b.desde));
export const asignacionesVigentes = (f = hoy()) => st().asignaciones.filter((a) => vigente(a, f));
export function encargadoDe(oficinaId, f = hoy()) {
  const a = st().asignaciones.find((x) => x.puesto === 'resp_oficina' && x.oficinaId === Number(oficinaId) && vigente(x, f));
  return a ? persona(a.personaId) : null;
}
export const operadoresDe = (oficinaId, f = hoy()) => st().asignaciones.filter((a) => a.puesto === 'operador' && a.oficinaId === Number(oficinaId) && vigente(a, f)).map((a) => persona(a.personaId));
export const comisionDe = (personaId, f = hoy()) => st().asignaciones.find((a) => a.puesto === 'comision_brigada' && a.personaId === Number(personaId) && vigente(a, f)) || null;

// Quien trabajo en que oficina entre dos fechas
export function quienTrabajo({ desde, hasta, oficinaId, personaId, puesto, ...amb }) {
  const ids = new Set(filtrarOficinas(amb).map((o) => o.id));
  return st().asignaciones
    .filter((a) => a.oficinaId && ids.has(a.oficinaId) && cruza(a, desde, hasta) && (!oficinaId || a.oficinaId === Number(oficinaId)) && (!personaId || a.personaId === Number(personaId)) && (!puesto || a.puesto === puesto))
    .map((a) => ({ ...a, persona: persona(a.personaId), oficina: oficina(a.oficinaId), brigada: a.brigadaId ? st().brigadas.find((b) => b.id === a.brigadaId) : null }))
    .sort((a, b) => a.oficina.nombre.localeCompare(b.oficina.nombre) || a.desde.localeCompare(b.desde));
}

// Perfil de quien inicio sesion: puesto, alcance y accesos segun el MOF
export function perfil(personaId, f = hoy()) {
  const asg = st().asignaciones.filter((a) => a.personaId === Number(personaId) && vigente(a, f) && a.puesto !== 'comision_brigada');
  if (!asg.length) return null;
  asg.sort((a, b) => ORDEN_PUESTO.indexOf(a.puesto) - ORDEN_PUESTO.indexOf(b.puesto));
  const p = asg[0];
  const todas = st().oficinas;
  const ofIds = [];
  asg.forEach((a) => {
    const nivel = (ACCESOS[a.puesto] || {}).nivel;
    if (nivel === 'Nacional') ofIds.push(...todas.map((o) => o.id));
    else if (nivel === 'Exterior') ofIds.push(...todas.filter((o) => o.dep === 'EXT').map((o) => o.id));
    else if (a.puesto === 'director' || a.puesto === 'resp_operaciones') ofIds.push(...todas.filter((o) => o.dep === a.dep).map((o) => o.id));
    else if (a.puesto === 'supervisor') ofIds.push(...(a.oficinas || []));
    else if (a.oficinaId) ofIds.push(a.oficinaId);
  });
  const tiposAcc = asg.map((a) => (ACCESOS[a.puesto] || {}).tipos);
  return {
    persona: persona(personaId), puesto: p.puesto, puestos: asg.map((a) => a.puesto), dep: p.dep,
    oficinaIds: [...new Set(ofIds)],
    nacional: asg.some((a) => (ACCESOS[a.puesto] || {}).nivel === 'Nacional'),
    tipos: tiposAcc.every(Boolean) ? [...new Set(tiposAcc.flat())] : null,
    rutas: [...new Set(asg.flatMap((a) => (ACCESOS[a.puesto] || {}).rutas || []))],
    comision: comisionDe(personaId, f),
  };
}
export const puede = (pf, accion) => !!pf && pf.puestos.some((x) => ((ACCESOS[x] || {}).acciones || []).includes(accion));
export const puedeVer = (pf, clave) => !!pf && pf.rutas.includes(clave);
export const claveDeRuta = (path) => Object.keys(RUTAS_OPS).find((k) => path === RUTAS_OPS[k] || path.startsWith(RUTAS_OPS[k] + '/')) || null;
export const tiposDe = (pf) => tiposActivos().filter((t) => !pf || !pf.tipos || pf.tipos.includes(t));
// la sesion guarda la persona con la que se ingreso
export const actorId = () => { try { return Number(localStorage.getItem('ops_actor')) || null; } catch { return null; } };
export const actorActual = () => { const id = actorId(); return id ? perfil(id) : null; };
export const rutaPermitida = (path) => { const k = claveDeRuta(path); if (!k) return true; const pf = actorActual(); return !!pf && puedeVer(pf, k); };
// rol del sistema anterior (paginas viejas): nacional = admin, oficina = operador, el resto = jefe
export const rolAntiguo = (puesto) => ((ACCESOS[puesto] || {}).nivel === 'Nacional' ? 'admin' : ['operador', 'aux_operaciones', 'oficial_operaciones', 'tec_admin'].includes(puesto) ? 'operador' : 'jefe');
// puestos que quien administra puede dar de alta
export const puestosAsignables = (pf) => ORDEN_PUESTO.filter((p) => (pf && pf.nacional) ? true : ['Oficina'].includes(ACCESOS[p].nivel) || ['supervisor', 'resp_operaciones'].includes(p));
export const personasConPuesto = (f = hoy()) => {
  const vis = new Map();
  st().asignaciones.filter((a) => vigente(a, f) && a.puesto !== 'comision_brigada').forEach((a) => { if (!vis.has(a.personaId) || ORDEN_PUESTO.indexOf(a.puesto) < ORDEN_PUESTO.indexOf(vis.get(a.personaId).puesto)) vis.set(a.personaId, a); });
  return [...vis.values()].map((a) => ({ id: a.personaId, nombre: nombreDe(a.personaId), puesto: a.puesto, dep: a.dep, oficina: a.oficinaId ? oficina(a.oficinaId).nombre : '' })).sort((a, b) => ORDEN_PUESTO.indexOf(a.puesto) - ORDEN_PUESTO.indexOf(b.puesto) || a.dep?.localeCompare?.(b.dep || '') || a.nombre.localeCompare(b.nombre));
};

// ---------- cambios de estructura ----------
export function editarDireccion(oficinaId, direccion, por, desde = hoy()) {
  const o = oficina(oficinaId);
  if (!o || !direccion.trim()) return 'Escribe la direccion';
  const act = o.direcciones.find((d) => !d.hasta);
  if (act && act.direccion === direccion.trim()) return 'Es la misma direccion';
  if (act) act.hasta = sumarDias(desde, -1);
  o.direcciones.push({ direccion: direccion.trim(), desde, hasta: null, por });
  guardar(); return null;
}
export function editarUbicacion(oficinaId, lat, lng) {
  const o = oficina(oficinaId); lat = Number(lat); lng = Number(lng);
  if (!o || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'Coordenadas no validas';
  o.lat = lat; o.lng = lng; guardar(); return null;
}
export function nuevaAsignacion({ personaId, nombre, ci, genero, puesto, dep, oficinaId, desde, hasta, oficinasSup }) {
  if (!puesto || !desde) return 'Falta el puesto o la fecha de inicio';
  if (hasta && hasta < desde) return 'La fecha final es anterior a la inicial';
  const nivel = (ACCESOS[puesto] || {}).nivel;
  if (!nivel) return 'Puesto no valido';
  if (nivel === 'Oficina' && !oficinaId) return 'Elige la oficina';
  if (nivel === 'Departamental' && !dep && !oficinaId) return 'Elige el departamento';
  let pid = Number(personaId);
  if (!pid) { if (!nombre?.trim()) return 'Elige una persona o escribe el nombre'; if (ci && st().personas.some((p) => p.ci === ci)) return 'Ya existe una persona con ese CI: buscala por su CI'; pid = nid(); st().personas.push({ id: pid, nombre: nombre.trim(), ci: ci || '', genero: genero || '' }); }
  const ofi = oficinaId ? oficina(oficinaId) : null;
  st().asignaciones.push({ id: nid(), personaId: pid, puesto, dep: ofi ? ofi.dep : nivel === 'Exterior' ? 'EXT' : nivel === 'Nacional' ? null : dep || null, oficinaId: ofi ? ofi.id : null, desde, hasta: hasta || null, ...(puesto === 'supervisor' ? { oficinas: (oficinasSup || []).map(Number) } : {}) });
  guardar(); return null;
}
export function cerrarAsignacion(id, hasta) {
  const a = st().asignaciones.find((x) => x.id === Number(id));
  if (!a) return 'No existe';
  if (hasta < a.desde) return 'La fecha final es anterior al inicio';
  a.hasta = hasta; guardar(); return null;
}

// ---------- brigadas ----------
export const brigadas = () => st().brigadas;
export function nuevaBrigada({ nombre, dep, lugar, lat, lng, desde, hasta, operadores }) {
  if (!nombre?.trim() || !dep || !desde || !hasta) return 'Completa nombre, departamento y fechas';
  if (hasta < desde) return 'La fecha final es anterior a la inicial';
  const id = nid();
  st().brigadas.push({ id, nombre: nombre.trim(), dep, lugar: lugar || '', lat: Number(lat) || null, lng: Number(lng) || null, desde, hasta, estado: 'Activa' });
  (operadores || []).forEach((pid) => comisionar(id, pid, true));
  guardar(); return null;
}
export function comisionar(brigadaId, personaId, silencioso) {
  const b = st().brigadas.find((x) => x.id === Number(brigadaId));
  const base = st().asignaciones.find((a) => a.puesto === 'operador' && a.personaId === Number(personaId) && vigente(a, b.desde));
  if (!base) return 'La persona no es operador vigente en esas fechas';
  if (st().asignaciones.some((a) => a.puesto === 'comision_brigada' && a.personaId === Number(personaId) && cruza(a, b.desde, b.hasta))) return 'Ya esta comisionado a otra brigada en esas fechas';
  st().asignaciones.push({ id: nid(), personaId: Number(personaId), puesto: 'comision_brigada', dep: b.dep, oficinaId: base.oficinaId, brigadaId: b.id, desde: b.desde, hasta: b.hasta });
  if (!silencioso) guardar();
  return null;
}
export function cerrarBrigada(id) { const b = st().brigadas.find((x) => x.id === Number(id)); if (b) { b.estado = 'Cerrada'; guardar(); } }
export const comisionadosDe = (brigadaId) => st().asignaciones.filter((a) => a.puesto === 'comision_brigada' && a.brigadaId === Number(brigadaId));

// ---------- asistencia ----------
export function marcarAsistencia(personaId, pos, f = hoy()) {
  if (st().asistencias.some((a) => a.personaId === Number(personaId) && a.fecha === f)) return { error: 'Ya registraste tu entrada hoy' };
  const com = comisionDe(personaId, f);
  const base = com ? st().brigadas.find((b) => b.id === com.brigadaId) : (() => { const a = st().asignaciones.find((x) => PERSONAL_OFICINA.includes(x.puesto) && x.personaId === Number(personaId) && vigente(x, f)); return a ? oficina(a.oficinaId) : null; })();
  if (!base) return { error: 'No tienes oficina asignada hoy' };
  const sinUbic = !pos || !Number.isFinite(pos.lat);
  const d = sinUbic || !Number.isFinite(base.lat) ? null : distanciaM(base, pos);
  const r = { id: nid(), personaId: Number(personaId), fecha: f, hora: horaAhora(), lat: sinUbic ? null : pos.lat, lng: sinUbic ? null : pos.lng, distanciaM: d, dentro: d !== null && d <= getParams().radioGeocercaM, oficinaId: com ? com.oficinaId : base.id, brigadaId: com ? com.brigadaId : null };
  st().asistencias.push(r); guardar(); return { registro: r };
}
export function asistenciaDia(f = hoy(), amb = {}) {
  const ids = new Set(filtrarOficinas(amb).map((o) => o.id));
  const p = getParams();
  return st().asignaciones.filter((a) => PERSONAL_OFICINA.includes(a.puesto) && ids.has(a.oficinaId) && vigente(a, f)).map((a) => {
    const r = st().asistencias.find((x) => x.personaId === a.personaId && x.fecha === f);
    const com = comisionDe(a.personaId, f);
    return { personaId: a.personaId, nombre: nombreDe(a.personaId), puesto: a.puesto, oficina: oficina(a.oficinaId), brigada: com ? st().brigadas.find((b) => b.id === com.brigadaId) : null, registro: r || null, tarde: r ? r.hora > p.horaEntrada : false };
  });
}

// ---------- produccion ----------
export const totalTipo = (r, t) => Object.values(r[t] || {}).reduce((s, x) => s + (Number(x) || 0), 0);
export const totalReg = (r, tipos = tiposActivos()) => tipos.reduce((s, t) => s + totalTipo(r, t), 0);
const vacio = () => Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, Object.fromEntries(v.campos.map((c) => [c, 0]))]));
export const registroVacio = () => ({ ...vacio(), enProceso: 0, cancelados: 0 });
export const produccionDe = (personaId, f) => st().produccion.find((r) => r.personaId === Number(personaId) && r.fecha === f) || null;

function limpiar(datos) {
  const out = {};
  for (const [t, v] of Object.entries(TIPOS)) {
    out[t] = {};
    for (const c of v.campos) { const n = Number(datos?.[t]?.[c] ?? 0); if (!Number.isInteger(n) || n < 0) return null; out[t][c] = n; }
  }
  for (const c of ['enProceso', 'cancelados']) { const n = Number(datos?.[c] ?? 0); if (!Number.isInteger(n) || n < 0) return null; out[c] = n; }
  return out;
}
export function enviarProduccion(personaId, f, datos) {
  const d = limpiar(datos);
  if (!d) return 'Las cantidades deben ser enteros de 0 o mas';
  const a = st().asignaciones.find((x) => x.puesto === 'operador' && x.personaId === Number(personaId) && vigente(x, f));
  if (!a) return 'No eres operador vigente en esa fecha';
  const com = comisionDe(personaId, f);
  const ex = produccionDe(personaId, f);
  if (ex) {
    if (ex.estado === 'consolidado') return 'Ese dia ya esta en el reporte final; pide al responsable de operaciones que lo subsane';
    ex.cambios.push({ por: nombreDe(personaId), fecha: hoy(), hora: horaAhora(), antes: totalReg(ex, Object.keys(TIPOS)), despues: totalReg(d, Object.keys(TIPOS)) });
    Object.assign(ex, d, { estado: 'enviado', hora: horaAhora() });
  } else st().produccion.push({ id: nid(), fecha: f, personaId: Number(personaId), oficinaId: a.oficinaId, brigadaId: com ? com.brigadaId : null, origen: com ? 'BRIGADA' : 'OFICINA', ...d, hora: horaAhora(), estado: 'enviado', notas: [], cambios: [] });
  guardar(); return null;
}
export function revisarProduccion(id, accion, por, texto) {
  const r = st().produccion.find((x) => x.id === Number(id));
  if (!r) return 'No existe';
  if (accion === 'aprobar') { if (r.estado === 'consolidado') return 'Ya esta en el reporte final'; r.estado = 'aprobado'; }
  else if (accion === 'observar') { if (!texto?.trim()) return 'Escribe que debe corregir'; r.estado = 'observado'; r.notas.push({ por, texto: texto.trim(), fecha: hoy() }); }
  guardar(); return null;
}
// el responsable de operaciones corrige directamente (subsana) y queda registrado
export function subsanarProduccion(id, datos, por, motivo) {
  const r = st().produccion.find((x) => x.id === Number(id));
  const d = limpiar(datos);
  if (!r || !d) return 'Datos no validos';
  if (!motivo?.trim()) return 'Escribe el motivo de la correccion';
  r.cambios.push({ por, fecha: hoy(), hora: horaAhora(), antes: totalReg(r, Object.keys(TIPOS)), despues: totalReg(d, Object.keys(TIPOS)), motivo: motivo.trim() });
  Object.assign(r, d); r.notas.push({ por, texto: 'Subsanado: ' + motivo.trim(), fecha: hoy() });
  guardar(); return null;
}
// el responsable "jala" el reporte del dia: suma automatica de lo aprobado
export function reporteDia(oficinaIds, f) {
  const ids = new Set(oficinaIds.map(Number));
  const regs = st().produccion.filter((r) => r.fecha === f && ids.has(r.oficinaId));
  const esperados = st().asignaciones.filter((a) => a.puesto === 'operador' && ids.has(a.oficinaId) && vigente(a, f)).length;
  const suma = registroVacio();
  regs.filter((r) => ['aprobado', 'consolidado'].includes(r.estado)).forEach((r) => {
    for (const [t, v] of Object.entries(TIPOS)) v.campos.forEach((c) => { suma[t][c] += r[t][c]; });
    suma.enProceso += r.enProceso; suma.cancelados += r.cancelados;
  });
  return { regs, esperados, enviados: regs.length, pendientes: regs.filter((r) => ['enviado', 'observado'].includes(r.estado)).length, aprobados: regs.filter((r) => ['aprobado', 'consolidado'].includes(r.estado)).length, suma };
}
export function consolidar(oficinaIds, f, por) {
  const rep = reporteDia(oficinaIds, f);
  if (!rep.aprobados) return 'No hay registros aprobados para incluir';
  rep.regs.filter((r) => r.estado === 'aprobado').forEach((r) => { r.estado = 'consolidado'; r.notas.push({ por, texto: 'Incluido en el reporte final', fecha: hoy() }); });
  guardar(); return null;
}

// agregacion para el tablero: agrupa por operador, oficina, departamento o pais
export function agregarProduccion({ desde, hasta, agrupar = 'oficina', soloAprobado = false, ...amb }) {
  const ofs = new Map(filtrarOficinas(amb).map((o) => [o.id, o]));
  const tipos = tiposActivos();
  const g = new Map();
  st().produccion.forEach((r) => {
    if (r.fecha < desde || r.fecha > hasta || !ofs.has(r.oficinaId)) return;
    if (soloAprobado && !['aprobado', 'consolidado'].includes(r.estado)) return;
    if (amb.origen && r.origen !== amb.origen) return;
    const o = ofs.get(r.oficinaId);
    const key = { operador: r.personaId, oficina: o.id, dep: o.dep, pais: o.pais, fecha: r.fecha }[agrupar];
    const nom = { operador: nombreDe(r.personaId), oficina: o.nombre, dep: DEPTOS[o.dep], pais: o.pais, fecha: r.fecha }[agrupar];
    if (!g.has(key)) g.set(key, { clave: key, nombre: nom, extra: agrupar === 'operador' ? o.nombre : agrupar === 'oficina' ? DEPTOS[o.dep] : '', dias: new Set(), total: 0, ...Object.fromEntries(tipos.map((t) => [t, 0])), detalle: Object.fromEntries(tipos.map((t) => [t, {}])), brigada: 0 });
    const x = g.get(key);
    x.dias.add(r.fecha + '|' + r.personaId);
    tipos.forEach((t) => { const v = totalTipo(r, t); x[t] += v; x.total += v; Object.entries(r[t]).forEach(([c, n]) => { x.detalle[t][c] = (x.detalle[t][c] || 0) + n; }); });
    if (r.origen === 'BRIGADA') x.brigada += totalReg(r, tipos);
  });
  const meta = getParams().metaOperador;
  return [...g.values()].map((x) => ({ ...x, jornadas: x.dias.size, cumplimiento: x.dias.size ? Math.round((x.total / (x.dias.size * meta)) * 100) : 0 })).sort((a, b) => b.total - a.total);
}

// ---------- monitoreo de atencion (3 cortes) ----------
export const corteActual = (h = horaAhora()) => CORTES.find((c) => h >= c.desde && h <= c.hasta) || null;
export function guardarCorte(r) {
  const nums = ['fila', 'sala', 'mesa', 'operadores'].map((k) => Number(r[k]));
  if (!r.oficinaId || !CORTES.some((c) => c.id === r.corte)) return 'Elige oficina y corte';
  if (nums.some((n) => !Number.isInteger(n) || n < 0)) return 'Las cantidades deben ser enteros de 0 o mas';
  if (!ESTADOS_SISTEMA.includes(r.estadoSistema)) return 'Elige el estado del sistema';
  const f = r.fecha || hoy();
  const resto = st().monitoreo.filter((x) => !(x.fecha === f && x.oficinaId === Number(r.oficinaId) && x.corte === r.corte));
  resto.push({ id: nid(), fecha: f, oficinaId: Number(r.oficinaId), corte: r.corte, hora: horaAhora(), fila: nums[0], sala: nums[1], mesa: nums[2], operadores: nums[3], estadoSistema: r.estadoSistema, obsPersonal: r.obsPersonal?.length ? r.obsPersonal : ['Ninguna'], contingencias: r.contingencias?.length ? r.contingencias : ['Ninguna'], observacion: r.observacion || '', por: r.por || '' });
  st().monitoreo = resto; guardar(); return null;
}
export const usuariosCorte = (m) => m.fila + m.sala + m.mesa;
export function alertasCorte(m, p = getParams()) {
  const a = [];
  const u = usuariosCorte(m);
  if (m.estadoSistema === 'MALO') a.push({ nivel: 'Critico', texto: 'Sistema caido: avisar a DNTIC' });
  if (m.contingencias.includes('Conflictos sociales')) a.push({ nivel: 'Critico', texto: 'Conflicto social: resguardo del personal' });
  if (m.contingencias.some((c) => c === 'Cortes de energia' || c === 'Caida de internet')) a.push({ nivel: 'Alto', texto: 'Contingencia externa: ' + m.contingencias.join(', ') });
  if (m.operadores === 0 && u > 0) a.push({ nivel: 'Alto', texto: 'Usuarios esperando sin operadores' });
  else if (m.operadores > 0 && u / m.operadores > p.saturacion) a.push({ nivel: 'Alto', texto: 'Saturacion: ' + (u / m.operadores).toFixed(1) + ' usuarios por operador' });
  if (m.obsPersonal.some((o) => o !== 'Ninguna')) a.push({ nivel: 'Medio', texto: 'Personal: ' + m.obsPersonal.join(', ') });
  if (m.estadoSistema === 'REGULAR') a.push({ nivel: 'Medio', texto: 'Sistema lento o intermitente' });
  return a;
}
export function nivelCumplimiento(pct, p = getParams()) { return pct >= p.umbralCumple ? 'Cumple' : pct >= p.umbralParcial ? 'Parcial' : pct >= p.umbralBajo ? 'Bajo' : 'Critico'; }
export function monitoreoResumen({ desde, hasta, corte, ...amb }) {
  const ofs = filtrarOficinas(amb);
  const ids = new Set(ofs.map((o) => o.id));
  const regs = st().monitoreo.filter((m) => m.fecha >= desde && m.fecha <= hasta && ids.has(m.oficinaId) && (!corte || m.corte === corte));
  const dias = Math.max(1, Math.round((new Date(hasta) - new Date(desde)) / 864e5) + 1);
  const esperado = ofs.length * dias * (corte ? 1 : CORTES.length);
  const sum = (arr) => ({ reportes: arr.length, usuarios: arr.reduce((s, m) => s + usuariosCorte(m), 0), fila: arr.reduce((s, m) => s + m.fila, 0), sala: arr.reduce((s, m) => s + m.sala, 0), mesa: arr.reduce((s, m) => s + m.mesa, 0), operadores: arr.reduce((s, m) => s + m.operadores, 0), incidencias: arr.filter((m) => m.estadoSistema !== 'BUENO').length });
  const conRatio = (x) => ({ ...x, porOperador: x.operadores ? +(x.usuarios / x.operadores).toFixed(2) : 0 });
  const porDep = [...new Set(ofs.map((o) => o.dep))].map((d) => conRatio({ dep: d, nombre: DEPTOS[d], ...sum(regs.filter((m) => oficina(m.oficinaId).dep === d)) }));
  const porCorte = CORTES.map((c) => conRatio({ corte: c.id, nombre: c.nombre + ' (' + c.desde + (c.id === 'cierre' ? '+' : ' - ' + c.hasta) + ')', ...sum(regs.filter((m) => m.corte === c.id)) }));
  const estados = ESTADOS_SISTEMA.map((e) => ({ estado: e, cantidad: regs.filter((m) => m.estadoSistema === e).length }));
  const usuariosOficina = ofs.map((o) => ({ oficina: o, usuarios: regs.filter((m) => m.oficinaId === o.id).reduce((s, m) => s + usuariosCorte(m), 0) })).filter((x) => x.usuarios).sort((a, b) => b.usuarios - a.usuarios).slice(0, 10);
  const incidencias = regs.filter((m) => m.estadoSistema !== 'BUENO').sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora)).map((m) => ({ ...m, oficina: oficina(m.oficinaId) }));
  const alertas = regs.flatMap((m) => alertasCorte(m).map((a) => ({ ...a, m, oficina: oficina(m.oficinaId) }))).sort((a, b) => ['Critico', 'Alto', 'Medio'].indexOf(a.nivel) - ['Critico', 'Alto', 'Medio'].indexOf(b.nivel));
  const total = conRatio(sum(regs));
  const cumplimiento = esperado ? Math.round((regs.length / esperado) * 100) : 0;
  // matriz por oficina para saber quien no reporto
  const matriz = ofs.map((o) => { const porC = {}; CORTES.forEach((c) => { porC[c.id] = regs.filter((m) => m.oficinaId === o.id && m.corte === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0] || null; }); const hechos = regs.filter((m) => m.oficinaId === o.id).length; const pct = Math.round((hechos / (dias * (corte ? 1 : CORTES.length))) * 100); return { oficina: o, porC, hechos, pct, nivel: nivelCumplimiento(pct) }; });
  return { total, porDep, porCorte, estados, usuariosOficina, incidencias, alertas, cumplimiento, esperado, matriz };
}
export const cortePendiente = (oficinaId, f = hoy(), h = horaAhora()) => { const c = corteActual(h); if (!c) return null; return st().monitoreo.some((m) => m.fecha === f && m.oficinaId === Number(oficinaId) && m.corte === c.id) ? null : c; };

// ---------- material valorado (AV-10) ----------
export const materialDe = (filtro) => st().material.filter((l) => (!filtro.personaId || l.personaId === Number(filtro.personaId)) && (!filtro.oficinaIds || filtro.oficinaIds.includes(l.oficinaId)) && (!filtro.fecha || l.fecha === filtro.fecha));
export function asignarLote({ personaId, tipo, serie, desde, cantidad, fecha }) {
  const n = Number(cantidad), ini = Number(desde);
  if (!personaId || !Number.isInteger(n) || n <= 0 || n > 500 || !Number.isInteger(ini) || ini <= 0) return 'Revisa operador, numero inicial y cantidad (1 a 500)';
  const fin = ini + n - 1;
  if (st().material.some((l) => l.serie === serie && !(fin < l.desde || ini > l.hasta))) return 'Ese rango de numeros ya esta asignado';
  const a = st().asignaciones.find((x) => x.puesto === 'operador' && x.personaId === Number(personaId) && vigente(x, fecha || hoy()));
  if (!a) return 'La persona no es operador vigente';
  st().material.push({ id: nid(), fecha: fecha || hoy(), personaId: Number(personaId), oficinaId: a.oficinaId, tipo, serie, desde: ini, hasta: fin, items: Array.from({ length: n }, (_, k) => ({ numero: ini + k, estado: 'SIN UTILIZAR', ci: '', nombre: '', boleta: '', tipoBoleta: '' })), estado: 'En llenado', revisadoPor: null });
  guardar(); return null;
}
export function editarItem(loteId, numero, cambios) {
  const l = st().material.find((x) => x.id === Number(loteId));
  if (!l) return 'No existe';
  if (l.estado === 'Aprobado') return 'El formulario ya fue aprobado';
  const it = l.items.find((i) => i.numero === Number(numero));
  if (cambios.estado && !ESTADOS_MATERIAL.includes(cambios.estado)) return 'Estado no valido';
  // correlativo: no se puede usar un numero si hay anteriores sin utilizar
  if (cambios.estado === 'UTILIZADO' && l.items.some((i) => i.numero < it.numero && i.estado === 'SIN UTILIZAR')) return 'Debe seguir el correlativo: hay numeros anteriores sin utilizar';
  Object.assign(it, cambios);
  if (l.estado === 'Observado') l.estado = 'En llenado';
  guardar(); return null;
}
export const totalesLote = (l) => Object.fromEntries(ESTADOS_MATERIAL.map((e) => [e, l.items.filter((i) => i.estado === e).length]));
export function revisarLote(id, accion, por, texto) {
  const l = st().material.find((x) => x.id === Number(id));
  if (!l) return 'No existe';
  if (accion === 'enviar') l.estado = 'Enviado';
  else if (accion === 'aprobar') { l.estado = 'Aprobado'; l.revisadoPor = por; }
  else if (accion === 'observar') { if (!texto?.trim()) return 'Escribe la observacion'; l.estado = 'Observado'; l.obs = texto.trim(); }
  guardar(); return null;
}
// cruce: cedulas utilizadas en AV-10 contra lo declarado en produccion
export function cruceMaterial(l) {
  const r = produccionDe(l.personaId, l.fecha);
  if (!r || l.tipo !== 'CI') return null;
  const usados = l.items.filter((i) => i.estado === 'UTILIZADO').length;
  const declarados = totalTipo(r, 'CI') + totalTipo(r, 'CIE');
  return { usados, declarados, cuadra: usados === declarados };
}

// ---------- historico de documentos (genero y edad solo si el documento los trae) ----------
export function historicoDocs({ desde, hasta, doc, genero, edad, ...amb }) {
  const ids = new Set(filtrarOficinas(amb).map((o) => o.id));
  const filas = st().documentos.filter((d) => d.desde <= hasta && d.hasta >= desde && ids.has(d.oficinaId) && (!doc || d.doc === doc) && (!genero || d.genero === genero) && (!edad || d.edad === edad));
  return filas;
}
export const docsDisponibles = () => { const m = new Map(); st().documentos.forEach((d) => { if (!m.has(d.doc)) m.set(d.doc, { doc: d.doc, tipo: d.tipo, genero: false, edad: false }); const x = m.get(d.doc); if (d.genero) x.genero = true; if (d.edad) x.edad = true; }); return [...m.values()]; };

// ---------- altas y ediciones ----------
export const transaccion = (f) => { const r = f(st(), nid); guardar(); return r; };
const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
export function guardarOficina(id, d) {
  const nombre = limpio(d.nombre);
  if (!nombre) return 'Escribe el nombre';
  if (!d.dep) return 'Elige el departamento';
  if (oficinas().some((o) => o.id !== id && o.dep === d.dep && o.nombre.toLowerCase() === nombre.toLowerCase())) return 'Ya existe una oficina con ese nombre';
  const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const lat = num(d.lat), lng = num(d.lng);
  if (lat !== null && Math.abs(lat) > 90) return 'Latitud no valida';
  if (lng !== null && Math.abs(lng) > 180) return 'Longitud no valida';
  let o = id ? oficina(id) : null;
  if (!o) { o = { id: (NUBE ? nuevoId() : Math.max(0, ...oficinas().map((x) => x.id)) + 1), activa: true, principal: false, direcciones: [], habilitados: ['CI', 'LC'] }; st().oficinas.push(o); }
  Object.assign(o, { nombre, dep: d.dep, pais: d.dep === 'EXT' ? limpio(d.pais) || 'Exterior' : 'Bolivia', lat, lng, ...(d.habilitados ? { habilitados: d.habilitados } : {}), ...(d.tipoOficina ? { tipoOficina: d.tipoOficina } : {}) });
  const dir = limpio(d.direccion);
  if (dir && dir !== direccionVigente(o)) {
    const act = o.direcciones.find((x) => !x.hasta);
    if (act) act.hasta = sumarDias(hoy(), -1);
    o.direcciones.push({ direccion: dir, desde: hoy(), hasta: null, por: d.por || '' });
  }
  guardar(); return null;
}
export const asignacionOperador = (personaId) => st().asignaciones.find((a) => a.puesto === 'operador' && a.personaId === Number(personaId) && vigente(a, hoy()));
export function guardarOperador(id, d) {
  const nombre = limpio(d.nombre), ci = limpio(d.ci);
  if (!nombre) return 'Escribe el nombre completo';
  if (!d.oficinaId) return 'Elige la oficina';
  if (ci && st().personas.some((p) => p.ci === ci && p.id !== id)) return 'Ya existe una persona con ese CI';
  let p = id ? persona(id) : null;
  if (!p) { p = { id: nid(), genero: '' }; st().personas.push(p); }
  // el nombre anterior queda como alias para reconocerlo en reportes futuros
  if (p.nombre && p.nombre !== nombre) p.alias = [...new Set([...(p.alias || []), p.nombre.toUpperCase()])];
  Object.assign(p, { nombre, ci });
  const act = asignacionOperador(p.id), o = oficina(d.oficinaId);
  if (!act || act.oficinaId !== o.id) {
    if (act) act.hasta = sumarDias(hoy(), -1);
    st().asignaciones.push({ id: nid(), personaId: p.id, puesto: 'operador', dep: o.dep, oficinaId: o.id, desde: hoy(), hasta: null, ...(act ? { motivo: 'Traslado' } : {}) });
  }
  guardar(); return null;
}
// eliminar = baja: deja de figurar como operador y su produccion historica se conserva
export function bajaOperador(id) {
  const act = asignacionOperador(id);
  if (!act) return 'No tiene una asignacion vigente';
  act.hasta = sumarDias(hoy(), -1); guardar(); return null;
}
export function editarBrigada(id, d) {
  const b = st().brigadas.find((x) => x.id === id);
  if (!b || !limpio(d.nombre)) return 'Escribe el nombre';
  if (d.hasta < d.desde) return 'La fecha final es anterior a la inicial';
  Object.assign(b, { nombre: limpio(d.nombre), lugar: d.lugar, lat: Number(d.lat) || null, lng: Number(d.lng) || null, desde: d.desde, hasta: d.hasta, estado: d.hasta >= hoy() ? 'Activa' : 'Cerrada' });
  comisionadosDe(id).forEach((c) => { c.desde = b.desde; c.hasta = b.hasta; });
  guardar(); return null;
}
export function agregarMemorando(personaId, m) {
  st().memorandos.filter((x) => x.personaId === Number(personaId)).forEach((x) => { x.vigente = false; });
  st().memorandos.push({ id: nid(), personaId: Number(personaId), vigente: true, ...m }); guardar();
}
export const memorandosDe = (personaId) => (st().memorandos || []).filter((x) => x.personaId === Number(personaId)).sort((a, b) => b.id - a.id);
