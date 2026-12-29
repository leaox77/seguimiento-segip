import { createContext, useContext, useState } from 'react';
const Ctx = createContext(null);
export const ROLES = { admin: 'Administrador', jefe: 'Jefe de oficina', operador: 'Operador' };
export function AuthProvider({ children }) {
  const [rol, setRol] = useState(() => { try { return localStorage.getItem('rol'); } catch { return null; } });
  const entrar = (r) => { setRol(r); try { localStorage.setItem('rol', r); } catch {} };
  const salir = () => { try { localStorage.removeItem('rol'); } catch {} window.location.hash = '/login'; window.location.reload(); };
  return <Ctx.Provider value={{ rol, entrar, salir }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
