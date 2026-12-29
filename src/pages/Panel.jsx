import { NUBE } from '../lib/modoDatos';
import Indicadores from '../components/Indicadores';
import { Pag } from '../components/ui';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartPro from '../components/ChartPro';
import FiltrosBar from '../components/FiltrosBar';
import ProduccionCero from '../operaciones/cero';
import { serieFiltrada, resumenOficinas, getOficinas, ultimaFecha, estado, META } from '../lib/datos';
import OtrosTramites from '../operaciones/otros';
import { actorActual } from '../operaciones/store';
export default function Panel() {
  const [f, setF] = useState({});
  const serie = serieFiltrada(f); const ult = serie[serie.length - 1]; const fecha = ultimaFecha();
  const ok = (o) => (!f.dep || o.departamento === f.dep) && (!f.tipo || o.tipo === f.tipo) && (!f.oficinaId || o.id === Number(f.oficinaId)) && (!f.q || String(o.nombre).toLowerCase().includes(String(f.q).toLowerCase()));
  const ranking = resumenOficinas(fecha).filter(o => ok(o) && o.meta > 0).sort((a, b) => b.cumplimiento - a.cumplimiento);
  const nOf = getOficinas().filter(ok).length;
  const fila = (o) => <tr key={o.id}><td><Link className="lnk" to={'/oficinas/' + o.id}>{o.nombre}</Link></td><td>{o.produccion}</td><td>{o.cumplimiento}%</td><td><span className={'tag ' + estado(o.cumplimiento)}>{estado(o.cumplimiento)}</span></td></tr>;
  return (
    <div>
      <h1>Panel nacional</h1><p className="sub">{NUBE ? 'Datos al ' + (fecha || 'dia de hoy') : 'Datos de prueba al ' + fecha}. Meta: {META} emisiones por operador por dia.</p>
      <FiltrosBar f={f} set={setF} conDoc />
      {!ult ? <p className="sub">Sin datos para este filtro.</p> : <>
        <Indicadores />
<div className="kpis">
          <div className="card kpi"><b>{nOf}</b><span>Oficinas</span></div>
          <div className="card kpi"><b>{ult.operadores}</b><span>Operadores activos el ultimo dia</span></div>
        </div>
        <OtrosTramites oficinaIds={(actorActual() || {}).oficinaIds || []} />
        <ProduccionCero />
        <ChartPro titulo="Produccion diaria vs meta" data={serie} xKey="dia" series={[
          { key: 'produccion', name: 'Produccion' }, { key: 'meta', name: 'Meta', color: '#F18624', dash: true },
          { key: 'operadores', name: 'Operadores activos', eje: 'der', on: false }, { key: 'cumplimiento', name: 'Cumplimiento %', eje: 'der', on: false, sufijo: '%' }]} />
        <div className="grid3">
          <div className="card"><h3 style={{ marginTop: 0 }}>Mejores oficinas</h3><Pag><table><thead><tr><th>Oficina</th><th>Emis.</th><th>%</th><th>Estado</th></tr></thead><tbody>{ranking.slice(0, 5).map(fila)}</tbody></table></Pag></div>
          <div className="card"><h3 style={{ marginTop: 0 }}>Oficinas a reforzar</h3><Pag><table><thead><tr><th>Oficina</th><th>Emis.</th><th>%</th><th>Estado</th></tr></thead><tbody>{ranking.slice(-5).reverse().map(fila)}</tbody></table></Pag></div>
        </div></>}
    </div>
  );
}
