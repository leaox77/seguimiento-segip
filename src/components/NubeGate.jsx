// En modo Supabase pide iniciar sesion y carga los datos antes de mostrar la app.
import { useEffect, useState } from 'react';
import { NUBE } from '../lib/modoDatos';

export default function NubeGate({ children }) {
  const [estado, setEstado] = useState(NUBE ? 'cargando' : 'listo');
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const abrir = async () => {
    setEstado('cargando');
    try { const { conectar } = await import('../lib/conectar'); await conectar(setAviso); setEstado('listo'); }
    catch (e) { setError(e.message); setEstado('sesion'); }
  };
  useEffect(() => {
    if (!NUBE) return;
    import('../lib/nube').then(async ({ supa }) => { const { data } = await supa().auth.getSession(); if (data.session) abrir(); else setEstado('sesion'); });
  }, []);
  const entrar = async (ev) => {
    ev.preventDefault(); setError('');
    const { supa } = await import('../lib/nube');
    const { error: e } = await supa().auth.signInWithPassword(f);
    if (e) setError(e.message); else abrir();
  };

  if (estado === 'cargando') return <p style={{ padding: 40 }}>Cargando datos...</p>;
  if (estado === 'sesion') return (
    <form onSubmit={entrar} className="card" style={{ maxWidth: 360, margin: '80px auto', display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>SEGIP Operaciones</h2>
      <label>Correo<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
      <label>Contrasena<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></label>
      {error && <p style={{ color: '#b91c1c', margin: 0 }}>{error}</p>}
      <button className="btn">Entrar</button>
    </form>
  );
  return <>{aviso && <div role="alert" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000, background: '#b91c1c', color: '#fff', padding: 8, textAlign: 'center' }}>{aviso}</div>}{children}</>;
}
