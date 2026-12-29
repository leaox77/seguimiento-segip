import { useState } from 'react';
import { DEPTOS } from '../lib/catalogo.js';
import { modoDatos } from '../data/index.js';

// Ingreso de demostracion: se elige con que puesto probar. Con Supabase aqui va el inicio de sesion real.
const ROLES = [
  ['dno', 'Director Nacional de Operaciones', 'Ve todo el pais, crea y edita operadores, oficinas y configuracion'],
  ['director', 'Director departamental', 'Administra operadores y oficinas de su departamento'],
  ['resp_oficina', 'Responsable de oficina', 'Registra y revisa la produccion de su oficina'],
  ['operador', 'Operador', 'Declara su produccion diaria y ve la suya'],
];

export default function Login({ base, entrar }) {
  const [puesto, setPuesto] = useState('');
  const [dep, setDep] = useState('');
  const [q, setQ] = useState('');
  const ofi = new Map(base.oficinas.map((o) => [o.id, o]));
  const per = new Map(base.personas.map((p) => [p.id, p]));
  const candidatas = puesto ? base.asignaciones.filter((a) => a.vigente && a.puesto === puesto && (!dep || a.dep === dep) && (!q || (per.get(a.persona_id) || {}).nombre.includes(q.toUpperCase()) || ((ofi.get(a.oficina_id) || {}).nombre || '').toUpperCase().includes(q.toUpperCase()))) : [];
  return (
    <div className="login">
      <div className="tarjeta">
        <img src="./segip-logo.png" alt="SEGIP" />
        <h1 style={{ textAlign: 'center' }}>Control de operaciones</h1>
        <p className="sub" style={{ textAlign: 'center' }}>Modo {modoDatos}: los datos son de prueba. Elige con que puesto quieres entrar.</p>
        {!puesto ? ROLES.map(([k, t, d]) => <button key={k} className="opcion-rol" onClick={() => setPuesto(k)}>{t}<small>{d}</small></button>) : (
          <>
            <p><button className="enlace" onClick={() => { setPuesto(''); setDep(''); setQ(''); }}>&larr; otro puesto</button></p>
            {puesto !== 'dno' && <div className="filtros"><label>Departamento<select value={dep} onChange={(e) => setDep(e.target.value)}><option value="">Todos</option>{Object.entries(DEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label className="ancho">Buscar<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre u oficina" /></label></div>}
            <div style={{ maxHeight: 320, overflow: 'auto' }}>
              {candidatas.slice(0, 60).map((a) => <button key={a.id} className="opcion-rol" onClick={() => entrar(a.persona_id, a.id)}>{(per.get(a.persona_id) || {}).nombre}<small>{a.oficina_id ? (ofi.get(a.oficina_id) || {}).nombre + ' · ' : ''}{DEPTOS[a.dep] || 'Nacional'}</small></button>)}
              {!candidatas.length && <p className="sub">No hay personas con ese puesto.</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
