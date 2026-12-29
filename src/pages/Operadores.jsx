import { Pag } from '../components/ui';
import { Select } from '../components/ui';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resumenOperadores, estado, getOficinas, DEPARTAMENTOS } from '../lib/datos';
import { useOps, Modal } from '../operaciones/ui';
import { actorActual, puede, guardarOperador, bajaOperador, st, totalReg } from '../operaciones/store';
import '../operaciones/ops.css';
import OtrosTramites from '../operaciones/otros';
const q = (s) => String(s || '').toLowerCase();
export default function Operadores() {
  useOps();
  const pf = actorActual(); const edita = puede(pf, 'gestionarPersonal');
  const [ed, setEd] = useState(null); const [baja, setBaja] = useState(null); const [err, setErr] = useState('');
  const abrir = (o) => { setErr(''); setEd(o ? { id: o.id, nombre: o.nombre, ci: o.carnet || '', oficinaId: o.oficinaId } : { nombre: '', ci: '', oficinaId: '' }); };
  const guardar = () => { const e = guardarOperador(ed.id, ed); if (e) setErr(e); else setEd(null); };
  const enBrigada = (id) => {
    const por = new Map();
    st().produccion.filter((r) => r.personaId === id && r.brigadaId).forEach((r) => por.set(r.brigadaId, (por.get(r.brigadaId) || 0) + totalReg(r)));
    return [...por].map(([b, n]) => ((st().brigadas.find((x) => x.id === b) || {}).nombre || 'Brigada') + ': ' + n).join(', ') || '-';
  };
  const ofs = getOficinas(); const depDe = {}; ofs.forEach(o => { depDe[o.id] = o.departamento; });
  const todos = resumenOperadores();
  const [b, setB] = useState(''); const [dep, setDep] = useState(''); const [of, setOf] = useState('');
  const [est, setEst] = useState(''); const [doc, setDoc] = useState(''); const [ord, setOrd] = useState('cumplimiento');
  const ofsLista = ofs.filter(o => !dep || o.departamento === dep);
  const filas = todos.filter(o => (!b || q(o.nombre + ' ' + o.oficina + ' ' + (o.carnet || '')).includes(q(b))) && (!dep || depDe[o.oficinaId] === dep) && (!of || o.oficinaId === Number(of)) && (!est || estado(o.cumplimiento) === est) && (!doc || o[doc] > 0))
    .sort((a, c) => ord === 'nombre' ? String(a.nombre).localeCompare(String(c.nombre)) : (c[ord] || 0) - (a[ord] || 0));
  const sum = (k) => filas.reduce((a, o) => a + (o[k] || 0), 0);
  const limpiar = () => { setB(''); setDep(''); setOf(''); setEst(''); setDoc(''); setOrd('cumplimiento'); };
  return (
    <div>
      <h1>Operadores</h1><p className="sub">Rendimiento promedio diario de cada operador contra la meta. Filtre por nombre, departamento, oficina, estado o documento.</p>
      {edita && <p><button className="btn" onClick={() => abrir(null)}>Nuevo operador</button> <Link className="btn sec" to="/cargar">Cargar lista por Excel</Link></p>}
      <Modal abierto={!!ed} titulo={ed && ed.id ? 'Editar operador' : 'Nuevo operador'} ancho={520} onCerrar={() => setEd(null)} pie={<><button className="btn sec" onClick={() => setEd(null)}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></>}>
        {ed && <div className="ops-form">
          <label className="ancho">Nombre completo<input value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} /></label>
          <label>CI<input value={ed.ci} onChange={(e) => setEd({ ...ed, ci: e.target.value })} placeholder="Si aun no lo tienes, deja vacio" /></label>
          <label>Oficina<select value={ed.oficinaId} onChange={(e) => setEd({ ...ed, oficinaId: Number(e.target.value) })}><option value="">Elige</option>{ofs.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
          {err && <p className="ops-msg err">{err}</p>}
        </div>}
      </Modal>
      <Modal abierto={!!baja} titulo="Eliminar operador" ancho={440} onCerrar={() => setBaja(null)} pie={<><button className="btn sec" onClick={() => setBaja(null)}>Cancelar</button><button className="btn peligro" onClick={() => { bajaOperador(baja.id); setBaja(null); }}>Eliminar</button></>}>
        {baja && <p><b>{baja.nombre}</b> deja de figurar como operador. Su produccion anterior se conserva.</p>}
      </Modal>
      <div className="fila form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 200px))', alignItems: 'end' }}>
        <label>Buscar por nombre, CI u oficina<input value={b} onChange={e => setB(e.target.value)} placeholder="Nombre" /></label>
        <label>Departamento<Select value={dep} onChange={e => { setDep(e.target.value); setOf(''); }}><option value="">Todos</option>{DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}</Select></label>
        <label>Oficina<Select value={of} onChange={e => setOf(e.target.value)}><option value="">Todas</option>{ofsLista.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</Select></label>
        <label>Estado<Select value={est} onChange={e => setEst(e.target.value)}><option value="">Todos</option><option>Alto</option><option>Medio</option><option>Bajo</option></Select></label>
        <label>Documento emitido<Select value={doc} onChange={e => setDoc(e.target.value)}><option value="">Cualquiera</option><option value="ci">Con CI</option><option value="cie">Con CIE</option><option value="lc">Con LC</option></Select></label>
        <label>Ordenar por<Select value={ord} onChange={e => setOrd(e.target.value)}><option value="cumplimiento">Cumplimiento</option><option value="total">Total emitido</option><option value="ci">CI</option><option value="cie">CIE</option><option value="lc">LC</option><option value="nombre">Nombre</option></Select></label>
        <div><button className="btn sec" onClick={limpiar}>Limpiar filtros</button></div>
      </div>
      <div className="kpis">
        <div className="card kpi"><b>{filas.length}</b><span>de {todos.length} operadores</span></div>
        <div className="card kpi"><b>{sum('total').toLocaleString()}</b><span>Total emitido</span></div>
        <div className="card kpi"><b>{sum('ci').toLocaleString()}</b><span>CI</span></div>
        <div className="card kpi"><b>{sum('cie').toLocaleString()}</b><span>CIE</span></div>
        <div className="card kpi"><b>{sum('lc').toLocaleString()}</b><span>LC</span></div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}><Pag><table>
        <thead><tr><th>Operador</th><th>CI</th><th>Oficina</th><th>Produccion en brigada</th><th>Dias</th><th>Total</th><th>CI</th><th>CIE</th><th>LC</th><th>Promedio/dia</th><th>%</th><th>Estado</th>{edita && <th />}</tr></thead>
        <tbody>{filas.map(o => <tr key={o.id}><td><Link className="lnk" to={'/operadores/' + o.id}>{o.nombre}</Link></td><td>{o.carnet || '-'}</td><td>{o.oficina}</td><td>{enBrigada(o.id)}</td><td>{o.dias}</td><td><b>{o.total}</b></td><td>{o.ci}</td><td>{o.cie}</td><td>{o.lc}</td><td>{o.promedio}</td><td>{o.cumplimiento}%</td><td><span className={'tag ' + estado(o.cumplimiento)}>{estado(o.cumplimiento)}</span></td>{edita && <td style={{ whiteSpace: 'nowrap' }}><button className="btn sec chico" onClick={() => abrir(o)}>Editar</button> <button className="btn sec chico" onClick={() => setBaja(o)}>Eliminar</button></td>}</tr>)}
        {!filas.length && <tr><td colSpan="13">Sin resultados con estos filtros.</td></tr>}</tbody>
      </table></Pag></div>
      <OtrosTramites oficinaIds={[...new Set(filas.map((o) => o.oficinaId))]} por="operador" />
    </div>
  );
}
