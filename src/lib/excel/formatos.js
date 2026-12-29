// Formatos de Excel que el sistema sabe leer. Para sumar un formato nuevo basta con agregar un objeto a FORMATOS:
//   id, nombre, grupo, columnas (obligatorias; una lista interna = "cualquiera de estos nombres"), opcionales,
//   titulo (texto que suele aparecer en el titulo o el nombre del archivo) y extraer(fila, ctx) -> registros.
import { norm, soloCI, num } from './util.js';

export const clave = (h) => norm(h).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const txt = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

// ---- fechas de Excel: numero de serie, texto AAAA-MM-DD o DD/MM/AAAA ----
export function aFecha(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null;
    const d = new Date(Math.round((Math.floor(v) - 25569) * 86400000));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  const s = txt(v); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return null;
}
export function aHora(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') { const seg = Math.round((v % 1) * 86400); return [Math.floor(seg / 3600), Math.floor(seg / 60) % 60, seg % 60].map((x) => String(x).padStart(2, '0')).join(':'); }
  const m = txt(v).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  return m ? m[1].padStart(2, '0') + ':' + m[2] + ':' + (m[3] || '00') : '';
}
// toma el primer campo que exista entre varios nombres posibles
const campo = (f, ...nombres) => { for (const n of nombres) if (f[n] !== undefined && f[n] !== '') return f[n]; return ''; };
const esTotal = (s) => /^TOTAL(ES)?$/.test(norm(s));

export const FORMATOS = [
  // ---------- EDA (cajeros de emision automatizada) ----------
  {
    id: 'eda_cedulas', grupo: 'eda', nombre: 'EDA - Emision de cedulas', codigos: ['RPT-003'], titulo: /CEDULAS?/,
    descripcion: 'Una fila por cedula emitida en un cajero EDA (sin operador).',
    columnas: ['regional', 'modulo', 'funcionario', 'cedula', 'tipo_tramite', 'nro_boleta'], opcionales: ['fecha', 'hora_inicio_tramite', 'hora_fin_tramite', 'valorada', 'serie', 'departamento'],
    extraer: (f) => ({ fecha: aFecha(f.fecha), tipo: 'EDA_CI', cantidad: num(f.total) || 1, eda: { documento: 'CI', depto: txt(f.departamento), regional: txt(f.regional), modulo: txt(f.modulo), cajero: txt(f.funcionario), cedula: txt(f.cedula), categoria: '', tipo_tramite: txt(f.tipo_tramite), nro_tramite: txt(f.nro_boleta), valorada: txt(f.valorada), serie: txt(f.serie), hora_inicio: aHora(f.hora_inicio_tramite), hora_fin: aHora(f.hora_fin_tramite) } }),
  },
  {
    id: 'eda_licencias', grupo: 'eda', nombre: 'EDA - Emision de licencias', codigos: ['RPT-003-2'], titulo: /LICENCIAS?/,
    descripcion: 'Una fila por licencia emitida en un cajero EDA (sin operador).',
    columnas: ['oficina', 'funcionario', 'cedula', 'categoria', 'tipo_tramite', 'nro_tramite'], opcionales: ['fecha_emision', 'hora_inicio_tramite', 'hora_fin_tramite', 'departamento', 'total'],
    extraer: (f) => ({ fecha: aFecha(f.fecha_emision), tipo: 'EDA_LC', cantidad: num(f.total) || 1, eda: { documento: 'LC', depto: txt(f.departamento), regional: txt(f.oficina), modulo: '', cajero: txt(f.funcionario), cedula: txt(f.cedula), categoria: txt(f.categoria), tipo_tramite: txt(f.tipo_tramite), nro_tramite: txt(f.nro_tramite), valorada: '', serie: '', hora_inicio: aHora(f.hora_inicio_tramite), hora_fin: aHora(f.hora_fin_tramite) } }),
  },
  // ---------- tramites por operador ----------
  {
    id: 'cert_datos', grupo: 'operador', nombre: 'Certificacion de datos', codigos: ['RPT-002'], titulo: /CERTIFICACION DE DATOS/,
    descripcion: 'Una fila por certificacion, con el funcionario que la emitio.',
    columnas: ['pais', 'oficina', 'funcionario', 'tipo_documento', 'numero_transaccion'], opcionales: ['fecha', 'departamento'],
    extraer: (f) => ({ fecha: aFecha(f.fecha), tipo: 'CERT_DATOS', cantidad: 1, oficina: txt(f.oficina), dep: txt(f.departamento), pais: txt(f.pais), persona: txt(f.funcionario) }),
  },
  {
    id: 'biometrizados', grupo: 'operador', nombre: 'Biometrizados (primera vez y actualizaciones)', codigos: ['RPT-010'], titulo: /BIOMETRIZ/,
    descripcion: 'Un total por funcionario del dia (la fecha suele venir solo en el nombre del archivo).',
    columnas: ['oficina', 'funcionario', 'primera_vez', 'actualizacion'], opcionales: ['pais', 'departamento', 'total'],
    extraer: (f) => (esTotal(f.funcionario) ? [] : [
      { fecha: aFecha(f.fecha), tipo: 'BIOM_1', cantidad: num(f.primera_vez), oficina: txt(f.oficina), dep: txt(f.departamento), pais: txt(f.pais), persona: txt(f.funcionario) },
      { fecha: aFecha(f.fecha), tipo: 'BIOM_ACT', cantidad: num(f.actualizacion), oficina: txt(f.oficina), dep: txt(f.departamento), pais: txt(f.pais), persona: txt(f.funcionario) },
    ]),
  },
  {
    id: 'dup_cedula_digital', grupo: 'operador', nombre: 'SEGIP Digital - Duplicado de cedula', codigos: ['RPT-007'], titulo: /DUPLICADO.*CEDULA/,
    descripcion: 'Una fila por cedula digital impresa; la fecha que cuenta es la de impresion.',
    columnas: ['departamento_impresion', 'regional_impresion', 'funcionario_impresion', 'numero_documento', 'tipo_tramite'], opcionales: ['fecha_impresion', 'fecha_hora_solicitud', 'modulo'],
    extraer: (f) => ({ fecha: aFecha(campo(f, 'fecha_impresion', 'fecha_hora_solicitud')), tipo: 'DUP_CI_DIG', cantidad: 1, oficina: txt(f.regional_impresion), dep: txt(f.departamento_impresion), pais: 'BOLIVIA', persona: txt(f.funcionario_impresion) }),
  },
  {
    id: 'dup_licencia_digital', grupo: 'operador', nombre: 'SEGIP Digital - Duplicado de licencia', codigos: ['RPT-007-2'], titulo: /DUPLICADO.*LICENCIA/,
    descripcion: 'Una fila por licencia digital; el operador viene como usuario del sistema (ej. mcartagena).',
    columnas: ['usuario_impresion', 'oficina', 'numero_documento', 'numero_boleta', 'nro_deposito'], opcionales: ['fecha_impresion', 'fecha_hora_solicitud', 'departamento', 'total'],
    extraer: (f) => ({ fecha: aFecha(campo(f, 'fecha_impresion', 'fecha_hora_solicitud')), tipo: 'DUP_LC_DIG', cantidad: num(f.total) || 1, oficina: txt(f.oficina), dep: txt(f.departamento), pais: 'BOLIVIA', persona: txt(f.usuario_impresion), usuario: txt(f.usuario_impresion) }),
  },
  {
    id: 'cert_digital', grupo: 'nacional', nombre: 'SEGIP Digital - Certificacion', codigos: ['RPT-007'], titulo: /CERTIFICACION/,
    descripcion: 'Certificaciones digitales: el reporte no trae oficina ni funcionario, se cuentan a nivel nacional.',
    columnas: ['numero_solicitud', 'codigo_solicitud', 'fecha_impresion', 'tipo_tramite', 'numero_cedula'], opcionales: ['fecha_solicitud', 'numero_boleta'],
    extraer: (f) => ({ fecha: aFecha(campo(f, 'fecha_impresion', 'fecha_solicitud')), tipo: 'CERT_DIG', cantidad: 1 }),
  },
  // ---------- listas maestras (se cargan para crear oficinas / operadores) ----------
  {
    id: 'oficinas', grupo: 'maestro', nombre: 'Lista de oficinas y brigadas', codigos: [], titulo: /OFICINAS/,
    descripcion: 'Para crear o actualizar oficinas y brigadas. Usa la plantilla.',
    columnas: ['nombre', ['departamento', 'dep'], ['latitud', 'lat'], ['longitud', 'lng', 'lon']], opcionales: ['pais', 'tipo', 'direccion'],
    extraer: (f) => ({ maestro: 'oficina', nombre: txt(f.nombre), dep: txt(campo(f, 'departamento', 'dep')), pais: txt(f.pais) || 'Bolivia', tipo: /BRIGADA/i.test(txt(f.tipo)) ? 'brigada' : 'oficina', lat: num(campo(f, 'latitud', 'lat')) || null, lng: num(campo(f, 'longitud', 'lng', 'lon')) || null, direccion: txt(f.direccion) }),
  },
  {
    id: 'operadores', grupo: 'maestro', nombre: 'Lista de operadores', codigos: [], titulo: /OPERADORES/,
    descripcion: 'Para crear operadores y destinarlos a una oficina o brigada. Usa la plantilla.',
    columnas: ['ci', ['nombre', 'nombre_completo'], 'oficina'], opcionales: ['departamento', 'puesto', 'telefono', 'desde'],
    extraer: (f) => ({ maestro: 'operador', ci: soloCI(f.ci), nombre: txt(campo(f, 'nombre', 'nombre_completo')), oficina: txt(f.oficina), dep: txt(f.departamento), puesto: txt(f.puesto) || 'operador', telefono: txt(f.telefono), desde: aFecha(f.desde) }),
  },
];

export const formatoPorId = (id) => FORMATOS.find((f) => f.id === id);
const tiene = (cab, req) => (Array.isArray(req) ? req.some((r) => cab.includes(r)) : cab.includes(req));

// puntaje de un formato para una fila de encabezados; 0 = no sirve
export function puntaje(fmt, cab, texto = '') {
  if (!fmt.columnas.every((r) => tiene(cab, r))) return 0;
  let p = fmt.columnas.length + (fmt.opcionales || []).filter((o) => cab.includes(o)).length * 0.5;
  if (fmt.titulo && fmt.titulo.test(norm(texto))) p += 1.5;
  if ((fmt.codigos || []).some((c) => norm(texto).replace(/[^A-Z0-9]/g, '').includes(c.replace(/[^A-Z0-9]/g, '')))) p += 2;
  return p;
}
