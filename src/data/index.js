// Punto unico de acceso a los datos. Cambiar de demo a Supabase = cambiar una variable en .env (VITE_DATOS).
import { demo } from './demo.js';
import { crearSupabase } from './supabase.js';

const modo = (import.meta.env && import.meta.env.VITE_DATOS) || 'demo';
export const db = modo === 'supabase' ? crearSupabase() : demo;
export const modoDatos = db.nombre;
