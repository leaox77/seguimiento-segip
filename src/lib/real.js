// Lectura de las tablas real_* de Supabase. Independiente del modo demo.
const env = import.meta.env || {};
const URL_BASE = env.VITE_SUPABASE_URL;
const CLAVE = env.VITE_SUPABASE_ANON_KEY;
export const configurado = !!(URL_BASE && CLAVE);

async function pedir(ruta, opciones = {}, token) {
  const r = await fetch(URL_BASE + ruta, { ...opciones, headers: { apikey: CLAVE, Authorization: 'Bearer ' + (token || CLAVE), 'Content-Type': 'application/json' } });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error_description || e.msg || e.message || 'Error ' + r.status);
  }
  return r.json();
}
export const entrar = async (correo, clave) =>
  (await pedir('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: correo.trim().toLowerCase(), password: clave }) })).access_token;
export async function cargar(token) {
  const leer = (t) => pedir(`/rest/v1/${t}?select=*&limit=1000`, {}, token);
  const [oficinas, personas, inventario] = await Promise.all([leer('real_oficina'), leer('real_persona'), leer('real_inventario')]);
  return { oficinas, personas, inventario };
}
