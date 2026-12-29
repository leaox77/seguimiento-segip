// Correspondencia entre los objetos de la app y las tablas, y calculo de cambios a enviar.
const T = (llave, campos) => ({ llave, campos: campos.split(' ').map((c) => c.split(':')).map(([js, col]) => [js, col || js]) });
export const TABLAS = {
  oficinas: T('id', 'id nombre dep pais lat lng principal activa extranjeria direcciones habilitados alias porValidar:por_validar'),
  personas: T('id', 'id nombre ci genero alias porValidar:por_validar'),
  brigadas: T('id', 'id nombre dep lugar lat lng desde hasta estado'),
  asignaciones: T('id', 'id personaId:persona_id puesto dep oficinaId:oficina_id brigadaId:brigada_id desde hasta motivo oficinas'),
  produccion: T('id', 'id fecha personaId:persona_id oficinaId:oficina_id brigadaId:brigada_id origen LC:lc CI:ci CIE:cie DIG:dig CERT:cert BIOM:biom enProceso:en_proceso cancelados hora estado notas cambios'),
  memorandos: T('id', 'id personaId:persona_id nro fecha detalle archivo clave vigente'),
  nacional: T('id', 'id fecha tipo cantidad oficinaId:oficina_id'),
  eda_emisiones: T('clave', 'clave doc depto oficina operador fecha hora dur tramite categoria cedula trans boleta valorada serie regional modulo'),
  eda_cargas: T('clave', 'clave archivo fecha nuevas repetidas'),
  configuracion: T('clave', 'clave valor'),
};
// estos campos pueden ser null con significado propio
const NULOS = ['hasta', 'oficinaId', 'brigadaId', 'lat', 'lng', 'dur'];

export function aFila(tabla, obj) {
  const fila = {}, conocidos = new Set();
  for (const [js, col] of TABLAS[tabla].campos) { conocidos.add(js); fila[col] = obj[js] === undefined ? null : obj[js]; }
  if (tabla !== 'configuracion') fila.extra = Object.fromEntries(Object.entries(obj).filter(([k]) => !conocidos.has(k)));
  return fila;
}
export function aObjeto(tabla, fila) {
  const obj = { ...(fila.extra || {}) };
  for (const [js, col] of TABLAS[tabla].campos) if (fila[col] !== null && fila[col] !== undefined) obj[js] = fila[col]; else if (NULOS.includes(js)) obj[js] = null;
  return obj;
}
// foto = Map(llave -> JSON de la fila) de lo que ya esta guardado
export const foto = (tabla, objs) => new Map(objs.map((o) => { const f = aFila(tabla, o); return [f[TABLAS[tabla].llave], JSON.stringify(f)]; }));
export function cambios(antes, ahora) {
  const subir = [], borrar = [];
  for (const [k, v] of ahora) if (antes.get(k) !== v) subir.push(JSON.parse(v));
  for (const k of antes.keys()) if (!ahora.has(k)) borrar.push(k);
  return { subir, borrar };
}
