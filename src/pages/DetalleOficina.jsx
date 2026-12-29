import { NUBE } from '../lib/modoDatos';
import { Pag } from '../components/ui';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useOps } from '../operaciones/ui';
import { actorActual, puede, oficina, direccionVigente } from '../operaciones/store';
import EditarOficina from '../operaciones/editarOficina';
import '../operaciones/ops.css';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { getOficina, detalleOficina, ultimaFecha, estado, SLOTS, META } from '../lib/datos';
import OtrosTramites from '../operaciones/otros';
export default function DetalleOficina() {
  useOps();
  const [editar, setEditar] = useState(false); const pf = actorActual();
  const { id } = useParams(); const of = getOficina(id); const f = ultimaFecha();
  if (!of) return <p>Oficina no encontrada.</p>;
  const ops = detalleOficina(id, f);
  const serie = SLOTS.map(([h], i) => ({ hora: h, acumulado: ops.reduce((a, o) => a + o.slots[i].acumulado, 0), meta: ops.filter(o => o.presente).length * META }));
  return (
    <div>
      <p><Link className="lnk" to="/oficinas">Volver a oficinas</Link></p>
      <h1>{of.nombre}</h1><p className="sub">{of.departamento} - {of.tipo} - datos del {f}</p>
      <div className="card" style={{ marginBottom: 16 }}>
        <b>Direccion:</b> {direccionVigente(oficina(id)) || '-'}<br /><b>Ubicacion:</b> {of.lat ?? '-'}, {of.lng ?? '-'}
        {puede(pf, 'editarOficina') && pf.oficinaIds.includes(of.id) && <div style={{ marginTop: 8 }}><button className="btn sec" onClick={() => setEditar(true)}>Editar oficina</button> <Link className="btn sec" to={'/red/' + of.id}>Ver en el mapa</Link></div>}
      </div>
      {editar && <EditarOficina oficina={oficina(id)} por={pf.persona.nombre} onCerrar={() => setEditar(false)} />}
      <div className="grid2">
        {!NUBE && <div className="card"><h3 style={{ marginTop: 0 }}>Avance por horario de reporte</h3>
          <div style={{ width: '100%', height: 260 }}><ResponsiveContainer><LineChart data={serie}>
            <CartesianGrid stroke="#e6ebf0" strokeDasharray="3 3" /><XAxis dataKey="hora" /><YAxis /><Tooltip />
            <Line type="monotone" dataKey="acumulado" name="Acumulado" stroke="#044C7E" strokeWidth={3} />
            <Line type="monotone" dataKey="meta" name="Meta" stroke="#F18624" strokeDasharray="6 4" dot={false} />
          </LineChart></ResponsiveContainer></div></div>}
        <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginTop: 0 }}>Operadores</h3><Pag><table>
          <thead><tr><th>Operador</th><th>Subio</th><th>CI</th><th>LC</th>{!NUBE && SLOTS.map(([h]) => <th key={h}>{h}</th>)}<th>Total</th><th>%</th></tr></thead>
          <tbody>{ops.map(o => <tr key={o.id}><td><Link className="lnk" to={"/operadores/" + o.id}>{o.nombre}</Link></td><td>{o.presente ? 'Si' : 'No'}</td><td>{o.ci}</td><td>{o.lc}</td>{!NUBE && o.slots.map(s => <td key={s.hora}>{s.acumulado}</td>)}<td>{o.produccion}</td><td><span className={'tag ' + estado(o.cumplimiento)}>{o.cumplimiento}%</span></td></tr>)}</tbody>
        </table></Pag></div>
      </div>
      <OtrosTramites oficinaIds={[of.id]} por="operador" />
    </div>
  );
}
