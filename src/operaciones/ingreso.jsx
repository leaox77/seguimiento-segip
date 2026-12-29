import { useState } from 'react';
import { personasConPuesto, PUESTOS, ORDEN_PUESTO, ACCESOS, NOMBRE_RUTA, rolAntiguo } from './store';
import { DEPTOS } from './catalogo';
import { useAuth } from '../lib/auth';
import './ops.css';

const NIVELES = [['Nacional', 'Nivel nacional'], ['Exterior', 'Oficinas del exterior'], ['Departamental', 'Direccion departamental'], ['Oficina', 'Oficina']];

// Ingreso (simulado, prototipo): se elige el puesto y la persona; el sistema muestra solo lo que ese puesto puede ver.
export default function IngresoOps() {
  const { entrar } = useAuth();
  const gente = personasConPuesto();
  const [nivel, setNivel] = useState('Nacional');
  const puestos = ORDEN_PUESTO.filter((p) => ACCESOS[p].nivel === nivel && gente.some((g) => g.puesto === p));
  const [puesto, setPuesto] = useState('dno');
  const pu = puestos.includes(puesto) ? puesto : puestos[0];
  const deDelPuesto = gente.filter((g) => g.puesto === pu);
  const deps = [...new Set(deDelPuesto.map((g) => g.dep).filter(Boolean))];
  const [dep, setDep] = useState('');
  const depSel = deps.includes(dep) ? dep : deps[0] || '';
  const delDep = deDelPuesto.filter((g) => !deps.length || g.dep === depSel);
  const ofis = [...new Set(delDep.map((g) => g.oficina).filter(Boolean))];
  const [ofi, setOfi] = useState('');
  const ofiSel = ofis.includes(ofi) ? ofi : ofis[0] || '';
  const lista = delDep.filter((g) => !ofis.length || g.oficina === ofiSel);
  const [per, setPer] = useState('');
  const perSel = lista.some((g) => String(g.id) === String(per)) ? per : lista[0] ? lista[0].id : '';
  const a = ACCESOS[pu] || {};
  const ir = () => {
    try { localStorage.setItem('ops_actor', String(perSel)); } catch { /* sin almacenamiento */ }
    entrar(rolAntiguo(pu));
    window.location.hash = { admin: '/panel', jefe: '/oficinas', operador: '/produccion-diaria' }[rolAntiguo(pu)];
    window.location.reload();
  };
  return (
    <div className="ops-ingreso">
      <label>Donde trabajas
        <select value={nivel} onChange={(e) => { setNivel(e.target.value); setPuesto(''); setDep(''); setOfi(''); setPer(''); }}>{NIVELES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      </label>
      <label>Puesto
        <select value={pu} onChange={(e) => { setPuesto(e.target.value); setDep(''); setOfi(''); setPer(''); }}>{puestos.map((p) => <option key={p} value={p}>{PUESTOS[p]}</option>)}</select>
      </label>
      {deps.length > 0 && <label>Departamento
        <select value={depSel} onChange={(e) => { setDep(e.target.value); setOfi(''); setPer(''); }}>{deps.map((d) => <option key={d} value={d}>{DEPTOS[d]}</option>)}</select>
      </label>}
      {ofis.length > 0 && <label>Oficina
        <select value={ofiSel} onChange={(e) => { setOfi(e.target.value); setPer(''); }}>{ofis.map((o) => <option key={o}>{o}</option>)}</select>
      </label>}
      <label>Persona
        <select value={perSel} onChange={(e) => setPer(e.target.value)}>{lista.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select>
      </label>
      <div className="ops-acceso"><b>Con este puesto:</b> {a.resumen}<br />Secciones: {(a.rutas || []).map((r) => NOMBRE_RUTA[r]).join(', ')}.</div>
      <button className="btn grande" disabled={!perSel} onClick={ir}>Ingresar al panel</button>
    </div>
  );
}
