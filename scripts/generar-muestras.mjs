// Genera Excel de muestra (datos INVENTADOS) en los 7 formatos de reporte, con los operadores de la base demo.
// Uso: npm run muestras   -> escribe en ./muestras  (fecha por defecto: ayer)
import * as XLSX from 'xlsx';
import fs from 'fs';
import { sembrar } from '../src/data/semilla.js';
import { ayer, norm } from '../src/lib/util.js';
import { DEPTOS } from '../src/lib/catalogo.js';

const S = sembrar();
const f = ayer(); const comp = f.replace(/-/g, '');
const dir = new URL('../muestras/', import.meta.url).pathname;
fs.mkdirSync(dir, { recursive: true });
let semilla = 7; const rnd = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const escribir = (nombre, filas) => { const ws = XLSX.utils.json_to_sheet(filas); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Reporte'); XLSX.writeFile(wb, dir + nombre); console.log(nombre, filas.length, 'filas'); };
const serie = (iso) => Math.floor(new Date(iso + 'T12:00:00Z').getTime() / 86400000) + 25569;
const ofi = new Map(S.oficinas.map((o) => [o.id, o]));
const per = new Map(S.personas.map((p) => [p.id, p]));
const ops = S.asignaciones.filter((a) => a.vigente && a.puesto === 'operador').map((a) => ({ p: per.get(a.persona_id), o: ofi.get(a.oficina_id) })).filter((x) => x.o.tipo === 'oficina' && x.o.dep !== 'EXT');
const mayus = (d) => norm(DEPTOS[d]);
const muestra = ops.filter((_, i) => i % 3 === 0).slice(0, 40);
const nombreIrregular = (p, i) => (i % 5 === 1 ? p.nombre.split(' ').reverse().join(' ') : p.nombre); // algunos vienen con el orden cambiado

// 1. certificacion de datos (una fila por tramite)
const cert = [];
muestra.forEach((x, i) => { const n = 1 + Math.floor(rnd() * 6); for (let k = 0; k < n; k++) cert.push({ fecha: serie(f), pais: 'BOLIVIA', departamento: mayus(x.o.dep), oficina: x.o.nombre.toUpperCase(), funcionario: nombreIrregular(x.p, i), tipo_documento: rnd() < 0.9 ? 'CERTIFICACION NACIONAL' : 'CERTIFICACION EXTRANJERO', numero_transaccion: 'GRATUITO' }); });
cert.push({ fecha: serie(f), pais: 'BOLIVIA', departamento: 'LA PAZ', oficina: 'OFICINA NUEVA DE PRUEBA', funcionario: 'MARIA DE PRUEBA SIN REGISTRAR', tipo_documento: 'CERTIFICACION NACIONAL', numero_transaccion: 'GRATUITO' });
escribir('UNBD-RPT-002_certificacion_de_datos_' + comp + '_' + comp + '.xlsx', cert);

// 2. biometrizados (sin fecha en el archivo: viene en el nombre)
escribir('UNBD-RPT-010_Biometrizados_por_primera_vez_y_actualizaciones_' + comp + '_' + comp + '.xlsx', muestra.map((x, i) => { const a = Math.floor(rnd() * 9), b = Math.floor(rnd() * 9); return { 'País': 'BOLIVIA', Departamento: mayus(x.o.dep), Oficina: x.o.nombre.toUpperCase(), Funcionario: nombreIrregular(x.p, i), 'Primera vez': a, 'Actualización': b, Total: a + b }; }));

// 3 y 4. EDA cedulas y licencias
const cajeros = [['LA PAZ', 'ED10 NACIONAL', 'F1216-01', 'EDA2 SEGIP2'], ['COCHABAMBA', 'ED10 COCHABAMBA', 'F1217-01', 'EDA6 SEGIP6'], ['SANTA CRUZ', 'ED10 SANTA CRUZ', 'F1218-01', 'EDA3 SEGIP3'], ['TARIJA', 'ED10 TARIJA', 'F1219-2', 'EDA5 SEGIP5']];
const hh = () => { const h = 7 + Math.floor(rnd() * 10), m = Math.floor(rnd() * 56); const t = (x) => String(x).padStart(2, '0'); return [t(h) + ':' + t(m) + ':10', t(h) + ':' + t(m + 3) + ':40']; };
const ced = [], lic = [];
for (let i = 0; i < 60; i++) { const c = cajeros[i % 4]; const [a, b] = hh(); ced.push({ departamento: c[0], regional: c[1], modulo: c[2], funcionario: c[3] + ' ', fecha: serie(f) + 0.4, hora_inicio_tramite: a, hora_fin_tramite: b, cedula: String(3000000 + Math.floor(rnd() * 9000000)), tipo_tramite: 'DUPLICADO', valorada: String(20000 + i), serie: 'SE', nro_boleta: '2026' + String(Math.floor(rnd() * 1e14)), total: 1 }); }
for (let i = 0; i < 40; i++) { const c = cajeros[i % 4]; const [a, b] = hh(); lic.push({ Departamento: c[0], Oficina: c[1], Funcionario: c[3] + ' ', Cedula: String(3000000 + Math.floor(rnd() * 9000000)), Categoria: 'ABCMP'[i % 5], tipo_tramite: 'DUPLICADO', fecha_emision: serie(f), hora_inicio_tramite: a, hora_fin_tramite: b, nro_tramite: '2026' + String(Math.floor(rnd() * 1e14)), Total: 1 }); }
escribir('UNBD-RPT-003_eda_emision_cedulas_' + comp + '_' + comp + '.xlsx', ced);
escribir('UNBD-RPT-003-2_eda_emision_licencias_' + comp + '_' + comp + '.xlsx', lic);

// 5. duplicado de cedula digital (operador por nombre)
const elAlto = ops.find((x) => /Metropolitana/.test(x.o.nombre)) || ops[0];
escribir('UNBD-RPT-007_segip_digital_duplicado_cedula_' + comp + '_' + comp + '.xlsx', [0, 1, 2].map((k) => ({ fecha_hora_solicitud: serie(f) + 0.3, numero_solicitud: 900 + k, codigo_solicitud: 'DCI-' + k, departamento_impresion: mayus(elAlto.o.dep), regional_impresion: elAlto.o.nombre.toUpperCase(), modulo: 'F1199-9', funcionario_impresion: elAlto.p.nombre, fecha_impresion: serie(f) + 0.35, fecha_entrega: '', tipo_tramite: 'DUPLICADO', numero_documento: String(5000000 + k), numero_boleta: '2026' + k, valorado: String(179960 + k), serie: 'BO-2' })));
// 6. duplicado de licencia digital (el operador viene como usuario del sistema)
escribir('UNBD-RPT-007-2_segip_digital_duplicado_licencias_' + comp + '_' + comp + '.xlsx', [0, 1].map((k) => ({ fecha_hora_solicitud: serie(f) + 0.3, numero_solicitud: 898 + k, codigo_solicitud: 'M-' + k, departamento: DEPTOS[elAlto.o.dep], oficina: elAlto.o.nombre.toUpperCase(), usuario_impresion: 'jquispe', fecha_impresion: serie(f) + 0.6, usuario_entrega: 'jquispe', fecha_entrega: '', tipo_tramite: 'DUPLICADO', numero_documento: String(7000000 + k), numero_boleta: '2026' + k, nro_deposito: '2026' + k, total: 1 })));
// 7. certificacion digital (sin oficina ni funcionario)
escribir('UNBD-RPT-007_segip_digital_certificacion_' + comp + '_' + comp + '.xlsx', [0, 1, 2, 3].map((k) => ({ fecha_solicitud: serie(f) + 0.5, numero_solicitud: 129000 + k, codigo_solicitud: 'abc' + k, fecha_impresion: serie(f) + 0.5, tipo_tramite: 'CERTIFICACION', numero_cedula: String(3100000 + k), numero_boleta: '2026' + k })));

// listas maestras (para probar la carga de oficinas y operadores)
const wbO = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wbO, XLSX.utils.aoa_to_sheet([['nombre', 'departamento', 'pais', 'tipo', 'latitud', 'longitud', 'direccion'], ['Oficina Muestra Norte', 'LP', 'Bolivia', 'oficina', -16.48, -68.14, 'Av. de prueba 100'], ['Brigada Movil Muestra', 'CB', 'Bolivia', 'brigada', -17.45, -66.2, '']]), 'Oficinas'); XLSX.writeFile(wbO, dir + 'lista_oficinas_muestra.xlsx');
const wbP = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wbP, XLSX.utils.aoa_to_sheet([['ci', 'nombre', 'oficina', 'departamento', 'puesto', 'telefono'], ['9000001', 'LUIS DE PRUEBA MAMANI', 'Oficina Principal Trinidad', 'BE', 'operador', '70000001'], ['', 'ROSA DE PRUEBA QUISPE', 'Brigada Movil Altiplano', 'LP', 'operador', '']]), 'Operadores'); XLSX.writeFile(wbP, dir + 'lista_operadores_muestra.xlsx');
console.log('Listo en', dir);
