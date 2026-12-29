// Escribe supabase/seed.sql con los mismos datos de prueba (inventados) que usa el modo demo.
// Uso: npm run seed
import fs from 'fs';
import { sembrar } from '../src/data/semilla.js';

const S = sembrar();
const q = (v) => (v === null || v === undefined || v === '' ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'");
const j = (v) => "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";
const out = ['-- Datos de prueba INVENTADOS (generado por scripts/generar-seed.mjs). No usar en produccion.', 'begin;'];
function insertar(tabla, cols, filas, { identidad = true, texto = {} } = {}) {
  for (let i = 0; i < filas.length; i += 400) {
    const trozo = filas.slice(i, i + 400);
    out.push('insert into ' + tabla + ' (' + cols.join(', ') + ')' + (identidad ? ' overriding system value' : '') + ' values\n' + trozo.map((r) => '(' + cols.map((c) => (texto[c] ? j(r[c] || []) : q(r[c]))).join(', ') + ')').join(',\n') + ';');
  }
}
insertar('oficinas', ['id', 'nombre', 'dep', 'pais', 'tipo', 'lat', 'lng', 'direccion', 'principal', 'activa', 'habilitados', 'alias'], S.oficinas, { texto: { habilitados: 1, alias: 1 } });
insertar('personas', ['id', 'ci', 'nombre', 'alias', 'telefono', 'activo'], S.personas, { texto: { alias: 1 } });
insertar('puestos', ['codigo', 'nombre', 'rol', 'orden'], S.puestos, { identidad: false });
insertar('asignaciones', ['id', 'persona_id', 'puesto', 'dep', 'oficina_id', 'desde', 'hasta', 'vigente'], S.asignaciones);
insertar('importaciones', ['id', 'formato', 'fecha_desde', 'fecha_hasta', 'archivo', 'filas', 'usuario'], S.importaciones);
insertar('memorandos', ['id', 'persona_id', 'asignacion_id', 'nro', 'fecha', 'puesto', 'oficina_id', 'estado', 'archivo_nombre', 'archivo_tipo', 'archivo_ruta'], S.memorandos);
out.push('update asignaciones a set memorando_id = m.id from memorandos m where m.asignacion_id = a.id and m.estado = \'vigente\';');
insertar('produccion', ['id', 'fecha', 'oficina_id', 'persona_id', 'tipo', 'cantidad', 'origen', 'importacion_id'], S.produccion);
insertar('eda_tramites', ['id', 'fecha', 'hora_inicio', 'hora_fin', 'documento', 'depto', 'regional', 'modulo', 'cajero', 'cedula', 'categoria', 'tipo_tramite', 'nro_tramite', 'valorada', 'serie', 'importacion_id'], S.eda_tramites);
out.push("insert into config (clave, valor) values ('params', " + j(S.config[0].valor) + ');');
['oficinas', 'personas', 'asignaciones', 'memorandos', 'importaciones', 'produccion', 'eda_tramites'].forEach((t) => out.push("select setval(pg_get_serial_sequence('" + t + "', 'id'), (select coalesce(max(id), 1) from " + t + "));"));
out.push('commit;');
fs.writeFileSync(new URL('../supabase/seed.sql', import.meta.url), out.join('\n') + '\n');
console.log('supabase/seed.sql escrito:', Math.round(out.join('\n').length / 1024), 'KB');
