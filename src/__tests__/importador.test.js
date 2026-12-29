import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { leerLibro, analizarLibro, extraer, resolver, fechaDeNombre } from '../lib/importador.js';
import { sembrar } from '../data/semilla.js';
import { tipoFecha, hoy, ayer, parecido } from '../lib/util.js';

const libro = (filas, nombre = 'Reporte') => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), nombre); return leerLibro(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })); };
const detecta = (filas, archivo = 'x.xlsx') => { const c = analizarLibro(libro(filas), archivo); return c[0] && c[0].formato; };
const SERIE = 46379; // 2026-12-23

describe('deteccion de formato por encabezados', () => {
  it('reconoce los 7 formatos de reporte', () => {
    expect(detecta([['departamento', 'regional', 'modulo', 'funcionario', 'fecha', 'hora_inicio_tramite', 'hora_fin_tramite', 'cedula', 'tipo_tramite', 'valorada', 'serie', 'nro_boleta', 'total'], ['LA PAZ', 'ED10', 'F1', 'EDA2', SERIE, '08:00:00', '08:03:00', '123', 'DUPLICADO', '1', 'SE', '2026x', 1]])).toBe('eda_cedulas');
    expect(detecta([['Departamento', 'Oficina', 'Funcionario', 'Cedula', 'Categoria', 'tipo_tramite', 'fecha_emision', 'hora_inicio_tramite', 'hora_fin_tramite', 'nro_tramite', 'Total'], ['BENI', 'ED10 BENI', 'EDA9', '1', 'B', 'DUPLICADO', SERIE, '08:00:00', '08:03:00', '2026', 1]])).toBe('eda_licencias');
    expect(detecta([['fecha', 'pais', 'departamento', 'oficina', 'funcionario', 'tipo_documento', 'numero_transaccion'], [SERIE, 'BOLIVIA', 'ORURO', 'PRINCIPAL ORURO', 'ANA LIMA', 'CERTIFICACION NACIONAL', 'GRATUITO']])).toBe('cert_datos');
    expect(detecta([['País', 'Departamento', 'Oficina', 'Funcionario', 'Primera vez', 'Actualización', 'Total'], ['BOLIVIA', 'BENI', 'RIBERALTA', 'ANA LIMA', 3, 2, 5]])).toBe('biometrizados');
    expect(detecta([['fecha_hora_solicitud', 'numero_solicitud', 'codigo_solicitud', 'departamento_impresion', 'regional_impresion', 'modulo', 'funcionario_impresion', 'fecha_impresion', 'fecha_entrega', 'tipo_tramite', 'numero_documento', 'numero_boleta', 'valorado', 'serie'], [SERIE, 1, 'x', 'LA PAZ', 'EL ALTO', 'F1', 'ANA LIMA', SERIE, '', 'DUPLICADO', '123', '2026', '1', 'BO']])).toBe('dup_cedula_digital');
    expect(detecta([['fecha_hora_solicitud', 'numero_solicitud', 'codigo_solicitud', 'departamento', 'oficina', 'usuario_impresion', 'fecha_impresion', 'usuario_entrega', 'fecha_entrega', 'tipo_tramite', 'numero_documento', 'numero_boleta', 'nro_deposito', 'total'], [SERIE, 1, 'x', 'La Paz', 'EL ALTO', 'jperez', SERIE, 'jperez', '', 'DUPLICADO', '123', '2026', '2026', 1]])).toBe('dup_licencia_digital');
    expect(detecta([['fecha_solicitud', 'numero_solicitud', 'codigo_solicitud', 'fecha_impresion', 'tipo_tramite', 'numero_cedula', 'numero_boleta'], [SERIE, 1, 'x', SERIE, 'CERTIFICACION', '123', '2026']])).toBe('cert_digital');
  });
  it('encuentra los encabezados aunque haya titulo arriba', () => {
    const c = analizarLibro(libro([['REPORTE DE BIOMETRIZADOS DEL 23/12/2026'], [], ['Pais', 'Departamento', 'Oficina', 'Funcionario', 'Primera vez', 'Actualizacion'], ['BOLIVIA', 'LA PAZ', 'X', 'ANA LIMA', 1, 1]]), 'a.xlsx');
    expect(c[0].formato).toBe('biometrizados'); expect(c[0].fechaTitulo).toBe('2026-12-23'); expect(c[0].filas).toHaveLength(1);
  });
  it('reconoce listas maestras y rechaza lo desconocido', () => {
    expect(detecta([['nombre', 'departamento', 'latitud', 'longitud'], ['X', 'LP', -16, -68]])).toBe('oficinas');
    expect(detecta([['ci', 'nombre', 'oficina'], ['1', 'ANA', 'X']])).toBe('operadores');
    expect(detecta([['a', 'b', 'c'], [1, 2, 3]])).toBeFalsy();
  });
});

describe('fechas', () => {
  it('toma la fecha de la columna, del nombre del archivo o ayer', () => {
    const base = [['Pais', 'Departamento', 'Oficina', 'Funcionario', 'Primera vez', 'Actualizacion'], ['BOLIVIA', 'LA PAZ', 'X', 'ANA LIMA', 1, 1]];
    const c = analizarLibro(libro(base), 'RPT_20261223_20261223.xlsx')[0];
    expect(extraer(c).fechas).toEqual(['2026-12-23']); expect(extraer(c).origenFecha).toBe('nombre del archivo');
    expect(extraer(analizarLibro(libro(base), 'sin_fecha.xlsx')[0]).fechas).toEqual([ayer()]);
    expect(extraer(c, { fechaForzada: '2026-01-05' }).fechas).toEqual(['2026-01-05']);
    const col = analizarLibro(libro([['fecha', 'pais', 'departamento', 'oficina', 'funcionario', 'tipo_documento', 'numero_transaccion'], [SERIE, 'BOLIVIA', 'ORURO', 'P', 'ANA', 'C', 'G'], [SERIE + 1, 'BOLIVIA', 'ORURO', 'P', 'ANA', 'C', 'G']]), 'x.xlsx')[0];
    expect(extraer(col).fechas).toEqual(['2026-12-23', '2026-12-24']);
  });
  it('clasifica ayer, hoy e historica', () => {
    expect(tipoFecha(ayer()).clave).toBe('ayer'); expect(tipoFecha(hoy()).clave).toBe('hoy'); expect(tipoFecha('2020-01-01').clave).toBe('historica');
    expect(fechaDeNombre('a_20261223_20261224.xlsx')).toEqual({ desde: '2026-12-23', hasta: '2026-12-24' });
  });
  it('biometrizados genera dos tipos por fila', () => {
    const c = analizarLibro(libro([['Pais', 'Departamento', 'Oficina', 'Funcionario', 'Primera vez', 'Actualizacion'], ['BOLIVIA', 'LA PAZ', 'X', 'ANA LIMA', 3, 0]]), 'a_20261223_20261223.xlsx')[0];
    const r = extraer(c).registros; expect(r.map((x) => x.tipo)).toEqual(['BIOM_1', 'BIOM_ACT']); expect(r[1].cantidad).toBe(0);
  });
});

describe('cruce con oficinas y personas', () => {
  const base = sembrar();
  const op = base.asignaciones.find((a) => a.puesto === 'operador' && a.vigente);
  const persona = base.personas.find((p) => p.id === op.persona_id); const of = base.oficinas.find((o) => o.id === op.oficina_id);
  const reg = (extra) => ({ fecha: '2026-12-23', tipo: 'CERT_DATOS', cantidad: 1, oficina: of.nombre.toUpperCase(), dep: base.oficinas.length ? { BE: 'BENI', CH: 'CHUQUISACA', CB: 'COCHABAMBA', LP: 'LA PAZ', OR: 'ORURO', PD: 'PANDO', PT: 'POTOSI', SC: 'SANTA CRUZ', TJ: 'TARIJA', EXT: '' }[of.dep] : '', pais: of.pais.toUpperCase(), persona: persona.nombre, ...extra });
  it('ubica por nombre exacto o con el orden cambiado', () => {
    const r = resolver([reg(), reg({ persona: persona.nombre.split(' ').reverse().join(' ') })], base);
    expect(r.sinPersona).toHaveLength(0); expect(r.sinOficina).toHaveLength(0);
    expect(r.grupos.every((g) => g.personaId === persona.id && g.oficinaId === of.id)).toBe(true);
  });
  it('ubica por CI aunque el nombre sea otro', () => {
    const conCI = base.personas.find((p) => p.ci);
    const r = resolver([reg({ persona: 'NOMBRE TOTALMENTE DISTINTO', ci: conCI.ci })], base);
    expect(r.sinPersona).toHaveLength(0); expect(r.grupos[0].personaId).toBe(conCI.id);
  });
  it('lo desconocido queda pendiente y se resuelve con decisiones', () => {
    const rs = [reg({ persona: 'PERSONA NUEVA SIN REGISTRO' }), reg({ oficina: 'OFICINA INEXISTENTE XYZ', persona: 'OTRA PERSONA NUEVA' })];
    const r = resolver(rs, base);
    expect(r.sinOficina).toHaveLength(1); expect(r.sinPersona.length).toBeGreaterThan(0); expect(r.grupos.some((g) => g.pendiente)).toBe(true);
    const d = { ['o:' + r.sinOficina[0].clave]: { accion: 'crear' } };
    const r2 = resolver(rs, base, d);
    const dec = { ...d }; r2.sinPersona.forEach((p) => { dec['p:' + p.clave] = { accion: 'crear' }; });
    const r3 = resolver(rs, base, dec);
    expect(r3.sinOficina).toHaveLength(0); expect(r3.sinPersona).toHaveLength(0); expect(r3.grupos.some((g) => g.pendiente)).toBe(false);
  });
  it('N/A como oficina no se pide identificar', () => {
    const r = resolver([{ fecha: '2026-12-23', tipo: 'CERT_DATOS', cantidad: 1, oficina: 'N/A (SEGIP Digital)', dep: 'N/A', pais: 'BOLIVIA', persona: '' }], base);
    expect(r.sinOficina).toHaveLength(0); expect(r.grupos).toHaveLength(1);
  });
  it('nombres parecidos', () => { expect(parecido('JUAN PEREZ MAMANI', 'MAMANI PEREZ JUAN')).toBe(1); expect(parecido('JUAN PEREZ', 'ANA LIMA')).toBe(0); });
});
