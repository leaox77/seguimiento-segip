// Datos de prueba INVENTADOS (nombres, CI y produccion). Las oficinas son el catalogo publico del SEGIP;
// los operadores, brigadas y cifras no son reales. Generador determinista: misma semilla, mismos datos.
import { DEPTOS, OFICINAS_BASE, PUESTOS_BASE, HABILITADOS_BASE, HABILITADOS_EXT, PARAMS_BASE } from '../lib/catalogo.js';
import { hoy, sumarDias, diaSemana, norm } from '../lib/util.js';

const NOMBRES = ['Rosa', 'Juan', 'Carmen', 'Luis', 'Ana', 'Marco', 'Lidia', 'Jorge', 'Paola', 'Edwin', 'Sonia', 'Ramiro', 'Gabriela', 'Hugo', 'Veronica', 'Wilber', 'Norma', 'Diego', 'Reyna', 'Erika', 'Ivan', 'Celia', 'Fabian', 'Julia', 'Mirian', 'Oscar', 'Teresa', 'Cesar', 'Alicia', 'Nelson', 'Patricia', 'Rolando', 'Silvia', 'Franz', 'Doris', 'Mauricio'];
const APELLIDOS = ['Quispe', 'Mamani', 'Choque', 'Flores', 'Gutierrez', 'Vargas', 'Rojas', 'Condori', 'Apaza', 'Torrez', 'Cruz', 'Limachi', 'Suarez', 'Ortiz', 'Nina', 'Huanca', 'Arce', 'Salas', 'Yapu', 'Copa', 'Callisaya', 'Aliaga', 'Poma', 'Colque', 'Villca', 'Zeballos', 'Montano', 'Camacho', 'Soliz', 'Terrazas'];

// brigadas moviles inventadas (para probar indicadores de brigadas en Bolivia y exterior)
const BRIGADAS = [
  ['Brigada Movil El Alto Norte', 'LP', 'Bolivia', -16.48, -68.17], ['Brigada Movil Altiplano', 'LP', 'Bolivia', -16.9, -68.4],
  ['Brigada Movil Valle Alto', 'CB', 'Bolivia', -17.5, -65.9], ['Brigada Movil Chiquitania', 'SC', 'Bolivia', -17.2, -61.8],
  ['Brigada Movil Chaco', 'TJ', 'Bolivia', -21.8, -63.6], ['Brigada Movil Norte Potosi', 'PT', 'Bolivia', -18.5, -66.4],
  ['Brigada Movil Amazonia', 'BE', 'Bolivia', -12.5, -66.0], ['Brigada Movil Buenos Aires Sur', 'EXT', 'Argentina', -34.7, -58.4],
  ['Brigada Movil Madrid Sur', 'EXT', 'España', 40.35, -3.7],
];

const azarDe = (semilla) => { let s = semilla >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

export function sembrar({ vacio = false } = {}) {
  const rnd = azarDe(20261229);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const h = hoy();
  const S = { v: 1, seq: 0, oficinas: [], personas: [], puestos: [], asignaciones: [], memorandos: [], importaciones: [], produccion: [], eda_tramites: [], config: [] };
  const id = () => ++S.seq;
  S.puestos = PUESTOS_BASE.map((p) => ({ ...p }));
  S.config = [{ clave: 'params', valor: JSON.parse(JSON.stringify(PARAMS_BASE)) }];

  const base = sumarDias(h, -500);
  OFICINAS_BASE.forEach((o) => S.oficinas.push({
    id: id(), nombre: o.nombre, dep: o.dep, pais: o.pais, tipo: 'oficina', lat: o.lat, lng: o.lng, direccion: '',
    principal: !!o.principal, activa: true, habilitados: o.dep === 'EXT' ? HABILITADOS_EXT : HABILITADOS_BASE, alias: [],
  }));
  BRIGADAS.forEach(([nombre, dep, pais, lat, lng]) => S.oficinas.push({
    id: id(), nombre, dep, pais, tipo: 'brigada', lat, lng, direccion: '', principal: false, activa: true,
    habilitados: dep === 'EXT' ? HABILITADOS_EXT : ['CI', 'LC', 'BIOM_1', 'BIOM_ACT'], alias: [],
  }));
  if (vacio) { S.oficinas = []; return S; }

  const usados = new Set();
  const persona = (sinCI) => {
    let ci; do ci = String(2000000 + Math.floor(rnd() * 11000000)); while (usados.has(ci)); usados.add(ci);
    const p = { id: id(), ci: sinCI ? '' : ci, nombre: (pick(NOMBRES) + ' ' + pick(APELLIDOS) + ' ' + pick(APELLIDOS)).toUpperCase(), alias: [], telefono: '', activo: true };
    S.personas.push(p); return p;
  };
  const asignar = (p, puesto, dep, oficinaId, desde, hasta) => {
    const a = { id: id(), persona_id: p.id, puesto, dep: dep || null, oficina_id: oficinaId || null, desde, hasta: hasta || null, vigente: !hasta, memorando_id: null };
    S.asignaciones.push(a); return a;
  };
  const memo = (p, a, nro, fecha, estado) => {
    const m = { id: id(), persona_id: p.id, asignacion_id: a.id, nro, fecha, puesto: a.puesto, oficina_id: a.oficina_id, estado, archivo_nombre: '', archivo_tipo: '', archivo_ruta: '' };
    S.memorandos.push(m); a.memorando_id = m.id; return m;
  };

  // direccion nacional
  asignar(persona(), 'dno', null, null, base);
  asignar(persona(), 'dnbm', null, null, base);
  asignar(persona(), 'oficial_monitoreo', null, null, base);
  Object.keys(DEPTOS).filter((d) => d !== 'EXT').forEach((d) => {
    asignar(persona(), 'director', d, null, base);
    asignar(persona(), 'resp_operaciones', d, null, base);
  });
  let nMemo = 100;
  S.oficinas.forEach((o) => {
    asignar(persona(), 'resp_oficina', o.dep, o.id, base);
    const n = o.dep === 'EXT' ? 2 : o.tipo === 'brigada' ? 3 : o.principal ? 5 : 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const p = persona(rnd() < 0.15);
      const a = asignar(p, 'operador', o.dep, o.id, base);
      if (i === 0) memo(p, a, 'MEMO-' + (nMemo++) + '/2026', base, 'vigente');
    }
  });
  // traslados: se ve el historial y el memorandum anterior queda como "no vigente"
  const ops = S.asignaciones.filter((a) => a.puesto === 'operador' && a.vigente);
  for (let i = 0; i < 14; i++) {
    const a = ops[Math.floor(rnd() * ops.length)];
    if (!a.vigente) continue;
    const destino = pick(S.oficinas.filter((o) => o.dep === a.dep && o.id !== a.oficina_id));
    if (!destino) continue;
    const fecha = sumarDias(h, -(15 + Math.floor(rnd() * 120)));
    a.vigente = false; a.hasta = sumarDias(fecha, -1);
    const antes = S.memorandos.find((m) => m.asignacion_id === a.id); if (antes) antes.estado = 'no_vigente';
    const p = S.personas.find((x) => x.id === a.persona_id);
    const nueva = asignar(p, 'operador', destino.dep, destino.id, fecha);
    memo(p, nueva, 'MEMO-' + (nMemo++) + '/2026', fecha, 'vigente');
  }
  // ayudantes: algunos operadores pasaron a ser responsables de oficina
  S.oficinas.filter((o) => o.principal).slice(0, 4).forEach((o) => {
    const a = S.asignaciones.find((x) => x.puesto === 'operador' && x.vigente && x.oficina_id === o.id);
    if (!a) return;
    const f = sumarDias(h, -60);
    a.vigente = false; a.hasta = sumarDias(f, -1);
    const p = S.personas.find((x) => x.id === a.persona_id);
    const nueva = asignar(p, 'oficial_operaciones', o.dep, o.id, f);
    memo(p, nueva, 'MEMO-' + (nMemo++) + '/2026', f, 'vigente');
  });

  // produccion de los ultimos 8 dias (ayer incluido). Hoy queda vacio para probar la carga del dia.
  const vigentes = S.asignaciones.filter((a) => a.puesto === 'operador' && a.vigente);
  const cerradas = new Set(S.oficinas.filter((o) => !o.principal && o.tipo === 'oficina').slice(5, 8).map((o) => o.id)); // sin produccion ayer
  for (let k = 8; k >= 1; k--) {
    const f = sumarDias(h, -k);
    const dow = diaSemana(f);
    if (dow === 0) continue;
    const factor = dow === 6 ? 0.5 : 1;
    vigentes.forEach((a) => {
      const o = S.oficinas.find((x) => x.id === a.oficina_id);
      if (k === 1 && cerradas.has(o.id)) return;
      if (rnd() < 0.06) return; // falto
      o.habilitados.forEach((t) => {
        const tope = { CI: 38, LC: 22, CIE: 6, DUP_CI_DIG: 8, DUP_LC_DIG: 5, CERT_DIG: 4, CERT_DATOS: 10, BIOM_1: 9, BIOM_ACT: 8 }[t] || 5;
        const c = Math.floor(rnd() * tope * factor * (o.principal ? 1.5 : 1));
        if (c > 0) S.produccion.push({ id: id(), fecha: f, oficina_id: o.id, persona_id: a.persona_id, tipo: t, cantidad: c, origen: k === 1 && rnd() < 0.3 ? 'INGRESO' : 'EXCEL', importacion_id: null });
      });
    });
  }
  S.importaciones.push({ id: id(), formato: 'datos_de_prueba', fecha_desde: sumarDias(h, -8), fecha_hasta: sumarDias(h, -1), archivo: '(datos de prueba)', filas: S.produccion.length, usuario: 'sistema', creado: new Date().toISOString() });
  S.produccion.filter((p) => p.origen === 'EXCEL').forEach((p) => { p.importacion_id = S.importaciones[0].id; });

  // EDA de ayer
  const f1 = sumarDias(h, -1);
  const cajeros = [['LA PAZ', 'ED10 NACIONAL', 'F1216-01', 'EDA2 SEGIP2'], ['COCHABAMBA', 'ED10 COCHABAMBA', 'F1217-01', 'EDA6 SEGIP6'], ['SANTA CRUZ', 'ED10 SANTA CRUZ', 'F1218-01', 'EDA3 SEGIP3'], ['TARIJA', 'ED10 TARIJA', 'F1219-2', 'EDA5 SEGIP5'], ['BENI', 'ED10 BENI', 'F1220-1', 'EDA9 SEGIP9']];
  for (let i = 0; i < 90; i++) {
    const c = pick(cajeros); const doc = rnd() < 0.7 ? 'CI' : 'LC';
    const hh = 7 + Math.floor(rnd() * 11), mm = Math.floor(rnd() * 59);
    const ini = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':10';
    const fin = String(hh).padStart(2, '0') + ':' + String(Math.min(59, mm + 3)).padStart(2, '0') + ':40';
    S.eda_tramites.push({ id: id(), fecha: f1, hora_inicio: ini, hora_fin: fin, documento: doc, depto: c[0], regional: c[1], modulo: c[2], cajero: c[3], cedula: String(3000000 + Math.floor(rnd() * 9000000)), categoria: doc === 'LC' ? pick(['A', 'B', 'C', 'M', 'P']) : '', tipo_tramite: pick(['DUPLICADO', 'DUPLICADO', 'RENOVACION']), nro_tramite: '2026' + String(Math.floor(rnd() * 1e14)), valorada: '', serie: '', importacion_id: S.importaciones[0].id });
  }
  return S;
}
