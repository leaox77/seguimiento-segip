import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../data/index.js';
import * as sv from '../lib/servicios.js';
import { resolver } from '../lib/importador.js';
import { sinProduccion, indicadoresRed, efectiva } from '../lib/calculos.js';
import { puede, puedeEnDep, oficinasVisibles } from '../lib/permisos.js';
import { ayer, hoy } from '../lib/util.js';

beforeEach(() => db.reiniciar());

describe('indicadores y produccion en cero', () => {
  it('cuenta oficinas y brigadas de Bolivia y del exterior', async () => {
    const b = await sv.cargarBase(); const r = indicadoresRed(b.oficinas);
    expect(r).toEqual({ oficinasBolivia: 110, oficinasExterior: 8, brigadasBolivia: 7, brigadasExterior: 2 });
  });
  it('detecta oficinas y operadores sin produccion', async () => {
    const b = await sv.cargarBase(); const prod = await sv.produccionRango(ayer(), ayer());
    const r = sinProduccion({ fecha: ayer(), oficinas: b.oficinas, asignaciones: b.asignaciones, personas: b.personas, produccion: prod });
    expect(r.oficinas.length).toBe(3); expect(r.operadores.length).toBeGreaterThan(5);
    const hoyP = sinProduccion({ fecha: hoy(), oficinas: b.oficinas, asignaciones: b.asignaciones, personas: b.personas, produccion: [] });
    expect(hoyP.oficinas.length).toBeGreaterThan(100);
  });
});

describe('operadores, traslados y memorandums', () => {
  it('crea un operador con CI y rechaza CI repetido', async () => {
    const b = await sv.cargarBase(); const of = b.oficinas.find((o) => o.principal);
    const id = await sv.guardarPersona({ nombre: 'ana de prueba lima', ci: '8888888' }, { oficinaId: of.id });
    const a = (await db.list('asignaciones', { donde: { persona_id: id, vigente: true } }));
    expect(a).toHaveLength(1); expect(a[0].oficina_id).toBe(of.id);
    await expect(sv.guardarPersona({ nombre: 'otra', ci: '8888888' }, { oficinaId: of.id })).rejects.toThrow(/Ya existe/);
  });
  it('al trasladar, la asignacion y el memorandum anteriores quedan no vigentes y el nuevo vigente', async () => {
    const b = await sv.cargarBase();
    const a0 = b.asignaciones.find((a) => a.vigente && a.puesto === 'operador' && b.memorandos.some((m) => m.asignacion_id === a.id));
    const destino = b.oficinas.find((o) => o.id !== a0.oficina_id && o.dep === a0.dep);
    const nueva = await sv.trasladar(a0.persona_id, { puesto: 'operador', oficinaId: destino.id, desde: hoy(), memo: { nro: 'MEMO-NUEVO/2026' } });
    const todas = await db.list('asignaciones', { donde: { persona_id: a0.persona_id } });
    expect(todas.find((a) => a.id === a0.id).vigente).toBe(false);
    expect(nueva.vigente).toBe(true);
    const memos = await db.list('memorandos', { donde: { persona_id: a0.persona_id } });
    expect(memos.find((m) => m.asignacion_id === a0.id).estado).toBe('no_vigente');
    expect(memos.find((m) => m.nro === 'MEMO-NUEVO/2026').estado).toBe('vigente');
    expect(memos.filter((m) => m.estado === 'vigente')).toHaveLength(1);
  });
  it('no deja eliminar una oficina con personal', async () => {
    const b = await sv.cargarBase();
    await expect(sv.eliminarOficina(b.oficinas.find((o) => o.principal).id)).rejects.toThrow(/asignada/);
  });
  it('crea una oficina manualmente y evita duplicados', async () => {
    const id = await sv.guardarOficina({ nombre: 'Oficina Nueva Prueba', dep: 'LP', tipo: 'oficina', lat: -16.5, lng: -68.1 });
    expect(id).toBeTruthy();
    await expect(sv.guardarOficina({ nombre: 'oficina nueva prueba', dep: 'LP' })).rejects.toThrow(/Ya existe/);
  });
});

describe('ingresos y cargas', () => {
  it('el ingreso del operador se reemplaza y el Excel tiene prioridad', async () => {
    const b = await sv.cargarBase(); const a = b.asignaciones.find((x) => x.vigente && x.puesto === 'operador');
    const f = '2026-01-10';
    await sv.registrarIngreso({ fecha: f, personaId: a.persona_id, oficinaId: a.oficina_id, valores: { CI: 10, LC: 5 } });
    await sv.registrarIngreso({ fecha: f, personaId: a.persona_id, oficinaId: a.oficina_id, valores: { CI: 12 } });
    let p = await sv.produccionRango(f, f); expect(p.map((x) => x.cantidad)).toEqual([12]);
    await db.insert('produccion', { fecha: f, oficina_id: a.oficina_id, persona_id: a.persona_id, tipo: 'CI', cantidad: 20, origen: 'EXCEL', importacion_id: null });
    p = await sv.produccionRango(f, f); expect(p).toHaveLength(1); expect(p[0].cantidad).toBe(20);
  });
  it('confirmar una carga crea lo que falta y recargar el mismo dia no duplica', async () => {
    const b = await sv.cargarBase(); const of = b.oficinas.find((o) => o.principal && o.dep === 'LP');
    const regs = [
      { fecha: '2026-01-05', tipo: 'BIOM_1', cantidad: 4, oficina: of.nombre, dep: 'LA PAZ', pais: 'BOLIVIA', persona: 'FULANO NUEVO DE PRUEBA' },
      { fecha: '2026-01-05', tipo: 'BIOM_1', cantidad: 2, oficina: 'OFICINA CREADA POR CARGA', dep: 'ORURO', pais: 'BOLIVIA', persona: 'ZUTANO NUEVO DE PRUEBA' },
    ];
    const decidir = (r0) => { const d = {}; r0.sinOficina.forEach((o) => { d['o:' + o.clave] = { accion: 'crear' }; }); const r1 = resolver(regs, b, d); r1.sinPersona.forEach((p) => { d['p:' + p.clave] = { accion: 'crear' }; }); return d; };
    const cargar = async () => { const base = await sv.cargarBase(); const d = decidir(resolver(regs, base)); const res = resolver(regs, base, d); return sv.confirmarImportacion({ formato: 'biometrizados', archivo: 'x.xlsx', resolucion: res, decisiones: d }); };
    const r = await cargar();
    expect(r.oficinasNuevas).toBe(1); expect(r.personasNuevas).toBe(2); expect(r.produccion).toBe(2);
    const despues = await sv.cargarBase();
    expect(despues.oficinas.find((o) => o.nombre === 'Oficina Creada Por Carga')).toBeTruthy();
    expect(despues.personas.filter((p) => p.nombre.includes('DE PRUEBA'))).toHaveLength(2);
    const r2 = await cargar(); // misma carga otra vez
    const prod = await sv.produccionRango('2026-01-05', '2026-01-05');
    expect(prod.reduce((s, x) => s + x.cantidad, 0)).toBe(6); expect(r2.personasNuevas).toBe(0); expect(r2.oficinasNuevas).toBe(0);
  });
  it('una carga real reemplaza los datos de prueba de esa fecha y tipo', async () => {
    const b = await sv.cargarBase(); const a = b.asignaciones.find((x) => x.vigente && x.puesto === 'operador');
    const of = b.oficinas.find((o) => o.id === a.oficina_id); const per = b.personas.find((p) => p.id === a.persona_id);
    const antes = (await sv.produccionRango(ayer(), ayer())).filter((p) => p.tipo === 'CERT_DATOS' && p.origen === 'EXCEL').length;
    expect(antes).toBeGreaterThan(50);
    const regs = [{ fecha: ayer(), tipo: 'CERT_DATOS', cantidad: 7, oficina: of.nombre, dep: '', pais: 'BOLIVIA', persona: per.nombre }];
    await sv.confirmarImportacion({ formato: 'cert_datos', archivo: 'y.xlsx', resolucion: resolver(regs, b), decisiones: {} });
    const despues = (await sv.produccionRango(ayer(), ayer())).filter((p) => p.tipo === 'CERT_DATOS' && p.origen === 'EXCEL');
    expect(despues).toHaveLength(1); expect(despues[0].cantidad).toBe(7);
  });
});

describe('permisos', () => {
  const dno = { rol: 'nacional', dep: null }, dir = { rol: 'departamental', dep: 'LP' }, op = { rol: 'operador', oficinaId: 5 };
  it('directores crean, editan y eliminan operadores', () => {
    expect(puede(dno, 'operadores.editar')).toBe(true); expect(puede(dir, 'operadores.editar')).toBe(true); expect(puede(op, 'operadores.editar')).toBe(false);
    expect(puedeEnDep(dir, 'operadores.editar', 'LP')).toBe(true); expect(puedeEnDep(dir, 'operadores.editar', 'CB')).toBe(false); expect(puedeEnDep(dno, 'operadores.editar', 'CB')).toBe(true);
  });
  it('cada rol ve su ambito', () => {
    const of = [{ id: 5, dep: 'LP' }, { id: 6, dep: 'CB' }, { id: 7, dep: 'LP' }];
    expect(oficinasVisibles(dir, of)).toHaveLength(2); expect(oficinasVisibles(op, of)).toEqual([{ id: 5, dep: 'LP' }]); expect(oficinasVisibles(dno, of)).toHaveLength(3);
  });
  it('efectiva no duplica ingreso y excel', () => {
    expect(efectiva([{ fecha: 'a', persona_id: 1, tipo: 'CI', cantidad: 5, origen: 'INGRESO' }, { fecha: 'a', persona_id: 1, tipo: 'CI', cantidad: 9, origen: 'EXCEL' }, { fecha: 'a', persona_id: 1, tipo: 'LC', cantidad: 2, origen: 'INGRESO' }]).map((x) => x.cantidad).sort()).toEqual([2, 9]);
  });
});
