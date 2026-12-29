import { Pag } from '../components/ui';
import { Select } from '../components/ui';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resumenOficinas, ultimaFecha, estado, DEPARTAMENTOS, TIPOS } from '../lib/datos';
import { useOps, Chip, COL, Tabla } from '../operaciones/ui';
import { actorActual, puede, brigadas, comisionadosDe, oficinas as todasOfs, hoy } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import EditarOficina from '../operaciones/editarOficina';
import '../operaciones/ops.css';
import OtrosTramites from '../operaciones/otros';
const q = (s) => String(s || '').toLowerCase();
export default function Oficinas() {
  useOps();
  const f = ultimaFecha(); const todas = resumenOficinas(f);
  const pf = actorActual(); const crea = puede(pf, 'editarOficina') && (pf.nacional || pf.puesto === 'director' || pf.puesto === 'resp_operaciones');
  const [ver, setVer] = useState('oficinas'); const [nueva, setNueva] = useState(false);
  const brig = brigadas().filter((x) => pf && (pf.nacional || x.dep === pf.dep));
  const ofs = todasOfs().filter((o) => pf && (pf.nacional || pf.oficinaIds.includes(o.id)));
  const [b, setB] = useState(''); const [dep, setDep] = useState(''); const [tipo, setTipo] = useState('');
  const [est, setEst] = useState(''); const [doc, setDoc] = useState(''); const [ord, setOrd] = useState('nombre');
  const filas = todas.filter(o => (!b || q(o.nombre).includes(q(b))) && (!dep || o.departamento === dep) && (!tipo || o.tipo === tipo) && (!est || estado(o.cumplimiento) === est) && (!doc || o[doc] > 0))
    .sort((a, c) => ord === 'nombre' ? String(a.nombre).localeCompare(String(c.nombre)) : (c[ord] || 0) - (a[ord] || 0));
  const sum = (k) => filas.reduce((a, o) => a + (o[k] || 0), 0);
  const limpiar = () => { setB(''); setDep(''); setTipo(''); setEst(''); setDoc(''); setOrd('nombre'); };
  return (
    <div>
      <h1>Oficinas</h1>
      <div className="kpis">
        <div className="card kpi"><b>{ofs.filter((o) => o.dep !== 'EXT').length}</b><span>Oficinas en Bolivia</span></div>
        <div className="card kpi"><b>{ofs.filter((o) => o.dep === 'EXT').length}</b><span>Oficinas en el exterior</span></div>
        <div className="card kpi"><b>{brig.filter((x) => x.dep !== 'EXT').length}</b><span>Brigadas en Bolivia</span></div>
        <div className="card kpi"><b>{brig.filter((x) => x.dep === 'EXT').length}</b><span>Brigadas en el exterior</span></div>
      </div>
      <div className="fila tabs"><button className={ver === 'oficinas' ? 'on' : ''} onClick={() => setVer('oficinas')}>Oficinas</button><button className={ver === 'brigadas' ? 'on' : ''} onClick={() => setVer('brigadas')}>Solo brigadas</button>
        {crea && ver === 'oficinas' && <button className="btn" onClick={() => setNueva(true)}>Nueva oficina</button>}
        {ver === 'brigadas' && <Link className="btn" to="/brigadas">Crear o gestionar brigadas</Link>}
      </div>
      {nueva && <EditarOficina depFijo={pf.nacional ? '' : pf.dep} por={pf.persona.nombre} onCerrar={() => setNueva(false)} />}
      {ver === 'brigadas' && <div className="card"><Tabla filas={brig} cols={[['Brigada', (x) => x.nombre], ['Departamento', (x) => DEPTOS[x.dep]], ['Lugar', (x) => x.lugar], ['Desde', (x) => x.desde], ['Hasta', (x) => x.hasta], ['Operadores', (x) => comisionadosDe(x.id).length], ['Estado', (x) => <Chip t={x.estado === 'Activa' && x.hasta >= hoy() ? 'Activa' : 'Cerrada'} c={x.estado === 'Activa' && x.hasta >= hoy() ? COL.verde : COL.gris} />]]} /></div>}
      {ver === 'oficinas' && <><p className="sub">Produccion del {f}. Filtre por nombre, departamento, tipo, estado o documento.</p>
      <div className="fila form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 200px))', alignItems: 'end' }}>
        <label>Buscar oficina<input value={b} onChange={e => setB(e.target.value)} placeholder="Nombre" /></label>
        <label>Departamento<Select value={dep} onChange={e => setDep(e.target.value)}><option value="">Todos</option>{DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}</Select></label>
        <label>Tipo de oficina<Select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos</option>{TIPOS.map(t => <option key={t} value={t}>{t}</option>)}</Select></label>
        <label>Estado<Select value={est} onChange={e => setEst(e.target.value)}><option value="">Todos</option><option>Alto</option><option>Medio</option><option>Bajo</option></Select></label>
        <label>Documento emitido<Select value={doc} onChange={e => setDoc(e.target.value)}><option value="">Cualquiera</option><option value="ci">Con CI</option><option value="cie">Con CIE</option><option value="lc">Con LC</option></Select></label>
        <label>Ordenar por<Select value={ord} onChange={e => setOrd(e.target.value)}><option value="nombre">Nombre</option><option value="produccion">Total</option><option value="ci">CI</option><option value="cie">CIE</option><option value="lc">LC</option><option value="cumplimiento">Cumplimiento</option></Select></label>
        <div><button className="btn sec" onClick={limpiar}>Limpiar filtros</button></div>
      </div>
      <div className="kpis">
        <div className="card kpi"><b>{filas.length}</b><span>de {todas.length} oficinas</span></div>
        <div className="card kpi"><b>{sum('produccion').toLocaleString()}</b><span>Total emitido</span></div>
        <div className="card kpi"><b>{sum('ci').toLocaleString()}</b><span>CI</span></div>
        <div className="card kpi"><b>{sum('cie').toLocaleString()}</b><span>CIE</span></div>
        <div className="card kpi"><b>{sum('lc').toLocaleString()}</b><span>LC</span></div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}><Pag><table>
        <thead><tr><th>Oficina</th><th>Dpto.</th><th>Tipo</th><th>Total</th><th>CI</th><th>CIE</th><th>LC</th><th>Meta</th><th>%</th><th>Estado</th></tr></thead>
        <tbody>{filas.map(o => <tr key={o.id}><td><Link className="lnk" to={'/oficinas/' + o.id}>{o.nombre}</Link></td><td>{o.departamento}</td><td>{o.tipo}</td><td><b>{o.produccion}</b></td><td>{o.ci}</td><td>{o.cie}</td><td>{o.lc}</td><td>{o.meta}</td><td>{o.cumplimiento}%</td><td><span className={'tag ' + estado(o.cumplimiento)}>{estado(o.cumplimiento)}</span></td></tr>)}
        {!filas.length && <tr><td colSpan="10">Sin resultados con estos filtros.</td></tr>}</tbody>
      </table></Pag></div>
      <OtrosTramites oficinaIds={filas.map((o) => o.id)} />
      </>}
    </div>
  );
}
