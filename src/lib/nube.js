// Sincronizacion con Supabase: al entrar se lee todo; cada cambio envia solo las filas que variaron.
import { createClient } from '@supabase/supabase-js';
import { TABLAS, aObjeto, foto, cambios } from './tablas.js';

let cliente = null;
export const supa = () => cliente || (cliente = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY));

export async function leerTabla(db, tabla) {
  const filas = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(tabla).select('*').order(TABLAS[tabla].llave).range(i, i + 999);
    if (error) throw new Error(tabla + ': ' + error.message);
    filas.push(...data);
    if (data.length < 1000) return filas.map((f) => aObjeto(tabla, f));
  }
}
export async function leerTodo(db) {
  const datos = {}, fotos = {};
  for (const t of Object.keys(TABLAS)) { datos[t] = await leerTabla(db, t); fotos[t] = foto(t, datos[t]); }
  return { datos, fotos };
}
// primero se crean/actualizan (en orden de dependencias) y luego se borra (en orden inverso)
export async function enviar(db, fotos, datos) {
  const tablas = Object.keys(TABLAS).filter((t) => datos[t]);
  const plan = tablas.map((t) => { const ahora = foto(t, datos[t]); return { t, ahora, ...cambios(fotos[t] || new Map(), ahora) }; });
  for (const { t, subir } of plan) for (let i = 0; i < subir.length; i += 500) {
    const { error } = await db.from(t).upsert(subir.slice(i, i + 500));
    if (error) throw new Error(t + ': ' + error.message);
  }
  for (const { t, borrar } of [...plan].reverse()) for (let i = 0; i < borrar.length; i += 200) {
    const { error } = await db.from(t).delete().in(TABLAS[t].llave, borrar.slice(i, i + 200));
    if (error) throw new Error(t + ': ' + error.message);
  }
  for (const { t, ahora } of plan) fotos[t] = ahora;
}
