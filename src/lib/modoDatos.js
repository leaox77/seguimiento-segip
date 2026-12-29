// demo = datos inventados en el navegador. supabase = base de datos real (ver .env.example).
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
export const NUBE = env.VITE_DATOS === 'supabase' && !!env.VITE_SUPABASE_URL && !!env.VITE_SUPABASE_ANON_KEY;
export const nuevoId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
