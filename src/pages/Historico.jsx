import { Pag } from '../components/ui';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartPro from '../components/ChartPro';
import FiltrosBar from '../components/FiltrosBar';
import { serieHistorica, getOficinas } from '../lib/datos';
export default function Historico() {
  const [f, setF] = useState({}); const [agr, setAgr] = useState('anio');
  const serie = serieHistorica(f, agr);
  const ofs = getOficinas().filter(o => (!f.dep || o.departamento === f.dep) && (!f.tipo || o.tipo === f.tipo) && (!f.oficinaId || o.id === Number(f.oficinaId)) && (!f.q || String(o.nombre).toLowerCase().includes(String(f.q).toLowerCase()))).sort((a, b) => (a.fechaApertura || "").localeCompare(b.fechaApertura || ""));
  return (
    <div>
      <h1>Historico de produccion</h1><p className="sub">Por anio o por mes desde 2011. Cada periodo cuenta solo las oficinas que ya estaban abiertas.</p>
      <FiltrosBar f={f} set={setF} anios />
      <div className="fila tabs"><button className={agr === 'anio' ? 'on' : ''} onClick={() => setAgr('anio')}>Por anio</button><button className={agr === 'mes' ? 'on' : ''} onClick={() => setAgr('mes')}>Por mes</button></div>
      {serie.length === 0 ? <p className="sub">Sin datos para este filtro.</p> : <ChartPro titulo={'Produccion ' + (agr === 'anio' ? 'anual' : 'mensual')} data={serie} xKey="periodo" series={[
        { key: 'produccion', name: 'Produccion' }, { key: 'meta', name: 'Meta', color: '#F18624', dash: true },
        { key: 'oficinas', name: 'Oficinas activas', eje: 'der' }, { key: 'porOficina', name: 'Emisiones por oficina', on: false },
        { key: 'porOperador', name: 'Emisiones por operador', on: false }, { key: 'cumplimiento', name: 'Cumplimiento %', eje: 'der', on: false, sufijo: '%' }]} />}
      <div className="card" style={{ overflowX: 'auto' }}><h3 style={{ marginTop: 0 }}>Apertura y ubicacion de oficinas</h3><Pag><table>
        <thead><tr><th>Oficina</th><th>Dpto.</th><th>Apertura</th><th>Cambios de ubicacion</th><th>Coordenadas actuales</th></tr></thead>
        <tbody>{ofs.map(o => <tr key={o.id}><td><Link className="lnk" to={'/oficinas/' + o.id}>{o.nombre}</Link></td><td>{o.departamento}</td><td>{o.fechaApertura}</td><td>{Math.max(0, (o.historial || []).length - 1)}</td><td>{o.lat}, {o.lng}</td></tr>)}</tbody>
      </table></Pag></div>
    </div>
  );
}
