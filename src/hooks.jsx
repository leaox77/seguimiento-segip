import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { db } from './data/index.js';
import { cargarBase } from './lib/servicios.js';

// ---- sesion y base compartida ----
export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

// vuelve a leer cuando algo cambia en la base
export function useBase() {
  const [base, setBase] = useState(null);
  const [v, setV] = useState(0);
  useEffect(() => db.suscribir(() => setV((x) => x + 1)), []);
  useEffect(() => { let vivo = true; cargarBase().then((b) => vivo && setBase(b)).catch((e) => vivo && setBase({ error: e.message })); return () => { vivo = false; }; }, [v]);
  return base;
}

// carga asincrona con estado; se repite si cambian las dependencias o la base
export function useDatos(fn, deps = []) {
  const [estado, setEstado] = useState({ cargando: true, datos: null, error: null });
  const [v, setV] = useState(0);
  const ref = useRef(0);
  useEffect(() => db.suscribir(() => setV((x) => x + 1)), []);
  useEffect(() => {
    const n = ++ref.current;
    setEstado((e) => ({ ...e, cargando: true }));
    Promise.resolve().then(fn).then((d) => { if (n === ref.current) setEstado({ cargando: false, datos: d, error: null }); }).catch((e) => { if (n === ref.current) setEstado({ cargando: false, datos: null, error: e.message || String(e) }); });
  }, [...deps, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return estado;
}

// avisos breves
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [lista, setLista] = useState([]);
  const poner = useCallback((texto, tipo = 'ok') => {
    const id = Math.random();
    setLista((l) => [...l, { id, texto, tipo }]);
    setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), 4200);
  }, []);
  return <ToastCtx.Provider value={poner}>{children}<div className="toasts">{lista.map((t) => <div key={t.id} className={'toast ' + t.tipo}>{t.texto}</div>)}</div></ToastCtx.Provider>;
}

// ejecuta una accion con aviso de exito o error
export function useAccion() {
  const toast = useToast();
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = async (fn, ok) => {
    setOcupado(true);
    try { const r = await fn(); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); return r === undefined ? true : r; } catch (e) { toast(e.message || String(e), 'error'); return undefined; } finally { setOcupado(false); }
  };
  return [ejecutar, ocupado];
}
