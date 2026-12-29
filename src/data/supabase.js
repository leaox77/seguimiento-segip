// Adaptador Supabase: misma interfaz que demo.js. Se activa con VITE_DATOS=supabase (ver .env.example).
import { createClient } from '@supabase/supabase-js';

const PAGINA = 1000;
const subs = new Set();

export function crearSupabase(cliente) {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const llave = import.meta.env.VITE_SUPABASE_ANON_KEY; // llave publica (anon/publishable); nunca la service_role
  const sb = cliente || createClient(url, llave);
  const avisar = () => subs.forEach((f) => f());

  // convierte { campo: valor | {gte,lte,in,...} } en filtros de supabase-js
  function condiciones(q, donde) {
    Object.entries(donde || {}).forEach(([k, c]) => {
      if (c !== null && typeof c === 'object' && !Array.isArray(c)) {
        if ('gte' in c) q = q.gte(k, c.gte);
        if ('lte' in c) q = q.lte(k, c.lte);
        if ('gt' in c) q = q.gt(k, c.gt);
        if ('lt' in c) q = q.lt(k, c.lt);
        if ('in' in c) q = q.in(k, c.in);
        if ('neq' in c) q = q.neq(k, c.neq);
        if ('nulo' in c) q = c.nulo ? q.is(k, null) : q.not(k, 'is', null);
      } else if (c === null) q = q.is(k, null);
      else q = q.eq(k, c);
    });
    return q;
  }
  const fallo = (e) => { throw new Error(e.message || String(e)); };

  return {
    nombre: 'supabase',
    async list(tabla, { donde, orden, desc, limite } = {}) {
      const salida = [];
      for (let desde = 0; ; desde += PAGINA) {
        let q = condiciones(sb.from(tabla).select('*'), donde);
        q = q.order(orden || (tabla === 'puestos' || tabla === 'config' ? 'codigo' : 'id'), { ascending: !desc });
        const { data, error } = await q.range(desde, desde + PAGINA - 1);
        if (error) fallo(error);
        salida.push(...data);
        if (data.length < PAGINA || (limite && salida.length >= limite)) break;
      }
      return limite ? salida.slice(0, limite) : salida;
    },
    async insert(tabla, filas) {
      const lista = Array.isArray(filas) ? filas : [filas]; const out = [];
      for (let i = 0; i < lista.length; i += 500) {
        const { data, error } = await sb.from(tabla).insert(lista.slice(i, i + 500)).select();
        if (error) fallo(error);
        out.push(...data);
      }
      avisar();
      return out;
    },
    async update(tabla, donde, cambios) {
      const w = typeof donde === 'object' ? donde : { id: donde };
      const { data, error } = await condiciones(sb.from(tabla).update(cambios), w).select();
      if (error) fallo(error);
      avisar();
      return data.length;
    },
    async upsert(tabla, fila, clave) {
      const { error } = await sb.from(tabla).upsert(fila, { onConflict: clave });
      if (error) fallo(error);
      avisar();
    },
    async remove(tabla, donde) {
      const w = typeof donde === 'object' ? donde : { id: donde };
      const { data, error } = await condiciones(sb.from(tabla).delete(), w).select();
      if (error) fallo(error);
      avisar();
      return data.length;
    },
    archivo: {
      async guardar(file) {
        const ruta = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + file.name.replace(/[^\w.-]+/g, '_');
        const { error } = await sb.storage.from('memorandos').upload(ruta, file);
        if (error) fallo(error);
        return ruta;
      },
      async url(ruta) {
        const { data, error } = await sb.storage.from('memorandos').createSignedUrl(ruta, 600);
        if (error) fallo(error);
        return data.signedUrl;
      },
      async borrar(ruta) { await sb.storage.from('memorandos').remove([ruta]); },
    },
    suscribir(f) { subs.add(f); return () => subs.delete(f); },
    reiniciar() { throw new Error('Solo disponible en modo demo'); },
    vaciar() { throw new Error('Solo disponible en modo demo'); },
  };
}
