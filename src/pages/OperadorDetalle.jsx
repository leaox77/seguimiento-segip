import { Pag } from '../components/ui';
import { useParams, Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts';
import { getOperador, serieOperador, getOficina, estado, META } from '../lib/datos';
import { useAuth } from '../lib/auth';
import { st, actorActual, puede, totalReg } from '../operaciones/store';
import Memorandos from '../operaciones/memorandos';
import '../operaciones/ops.css';
import OtrosTramites from '../operaciones/otros';
export default function OperadorDetalle({ propio }) {
  const params = useParams(); const { rol } = useAuth();
  const pf = actorActual();
  const id = propio ? pf && pf.persona.id : Number(params.id); const op = getOperador(id);
  if (!op) return <p>Operador no encontrado.</p>;
  const enBrigada = st().produccion.filter((r) => r.personaId === id && r.brigadaId).map((r) => ({ ...r, brigada: (st().brigadas.find((b) => b.id === r.brigadaId) || {}).nombre, total: totalReg(r) }));
  const s = serieOperador(id); const of = getOficina(op.oficinaId);
  const suma = s.reduce((a, x) => a + x.produccion, 0); const prom = s.length ? Math.round(suma / s.length) : 0;
  const mejor = s.reduce((m, x) => (x.produccion > m.produccion ? x : m), { produccion: 0, dia: '-' });
  const bajo = s.filter(x => x.produccion < META).length;
  return (
    <div>
      {!propio && rol !== 'operador' && <p><Link className="lnk" to={'/oficinas/' + op.oficinaId}>Volver a {of.nombre}</Link></p>}
      <h1>{propio ? 'Mi produccion' : op.nombre}</h1><p className="sub">{propio ? op.nombre + ' - ' : ''}{of.nombre} - CI {op.carnet || 'sin registrar'}</p>
      <div className="kpis">
        <div className="card kpi"><b>{prom}</b><span>Promedio por dia (meta {META})</span></div>
        <div className="card kpi"><b>{Math.round(prom * 100 / META)}%</b><span>Cumplimiento promedio</span></div>
        <div className="card kpi"><b>{mejor.produccion}</b><span>Mejor dia ({mejor.dia})</span></div>
        <div className="card kpi"><b>{bajo}</b><span>Dias bajo la meta de {s.length}</span></div>
        <div className="card kpi"><b>{s.reduce((a, x) => a + (x.ci || 0), 0)}</b><span>CI emitidas en el periodo</span></div>
        <div className="card kpi"><b>{s.reduce((a, x) => a + (x.cie || 0), 0)}</b><span>CIE emitidas en el periodo</span></div>
        <div className="card kpi"><b>{s.reduce((a, x) => a + (x.lc || 0), 0)}</b><span>LC emitidas en el periodo</span></div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}><h3 style={{ marginTop: 0 }}>Produccion diaria</h3>
        <div style={{ width: '100%', height: 300 }}><ResponsiveContainer><LineChart data={s}>
          <CartesianGrid stroke="#e6ebf0" strokeDasharray="3 3" /><XAxis dataKey="dia" tick={{ fontSize: 12 }} /><YAxis /><Tooltip /><Legend />
          <Line type="monotone" dataKey="produccion" name="Total" stroke="#044C7E" strokeWidth={3} dot={false} />
          <Line type="monotone" dataKey="ci" name="CI" stroke="#1E9E6A" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="lc" name="LC" stroke="#9673A6" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="meta" name="Meta" stroke="#F18624" strokeDasharray="6 4" dot={false} />
        </LineChart></ResponsiveContainer></div></div>
      {enBrigada.length > 0 && <div className="card" style={{ marginBottom: 16 }}><h3 style={{ marginTop: 0 }}>Produccion en brigadas</h3><Pag><table><thead><tr><th>Fecha</th><th>Brigada</th><th>Total</th></tr></thead><tbody>{enBrigada.map((r) => <tr key={r.id}><td>{r.fecha}</td><td>{r.brigada}</td><td>{r.total}</td></tr>)}</tbody></table></Pag></div>}
      {!propio && <Memorandos personaId={id} edita={puede(pf, 'gestionarPersonal')} />}
      <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginTop: 0 }}>Detalle por dia</h3><Pag><table>
        <thead><tr><th>Fecha</th><th>CI</th><th>LC</th><th>Total</th><th>%</th><th>Estado</th></tr></thead>
        <tbody>{[...s].reverse().map(x => <tr key={x.fecha}><td>{x.fecha}</td><td>{x.ci}</td><td>{x.lc}</td><td>{x.produccion}</td><td>{x.cumplimiento}%</td><td><span className={'tag ' + estado(x.cumplimiento)}>{estado(x.cumplimiento)}</span></td></tr>)}</tbody>
      </table></Pag></div>
      <OtrosTramites personaId={id} por="fecha" />
    </div>
  );
}
