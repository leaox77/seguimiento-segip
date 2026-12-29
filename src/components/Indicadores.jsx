import { Link } from 'react-router-dom';
import { useParams } from '../lib/parametros';
import { useAuth } from '../lib/auth';
import { getProduccion, ultimaFecha, metaOficinaOp } from '../lib/datos';
import { Icon } from './ui';

const fmt = n => Number(n).toLocaleString('es-BO', { maximumFractionDigits: 1 });
export default function Indicadores() {
  const P = useParams(); const { rol } = useAuth();
  const prod = getProduccion(); const fecha = ultimaFecha();
  const defs = P.indicadores.filter(i => i.visible);
  const calc = d => {
    const pre = d.periodo === 'mes' ? fecha.slice(0, 7) : d.periodo === 'anio' ? fecha.slice(0, 4) : fecha;
    const rows = prod.filter(p => p.fecha.startsWith(pre));
    const doc = p => (d.documento === 'total' ? (p.ci || 0) + (p.cie || 0) + (p.lc || 0) : (p[d.documento] || 0));
    const suma = rows.reduce((a, p) => a + doc(p), 0);
    let v = suma; let pct = null; let txt = fmt(suma);
    if (d.medida === 'porcentaje_meta') { const meta = rows.reduce((a, p) => a + metaOficinaOp(p.oficinaId), 0); v = meta ? suma * 100 / meta : 0; pct = v; txt = Math.round(v) + '%'; }
    if (d.medida === 'promedio_operador') { v = rows.length ? suma / rows.length : 0; txt = fmt(v); }
    if (d.medida !== 'porcentaje_meta' && d.objetivo) pct = v * 100 / d.objetivo;
    const cls = pct == null ? null : pct >= d.alto ? 'Alto' : pct >= d.medio ? 'Medio' : 'Bajo';
    return { txt, cls };
  };
  const PER = { ultimo_dia: 'Último día ' + fecha, mes: 'Mes ' + fecha.slice(0, 7), anio: 'Año ' + fecha.slice(0, 4) };
  return (
    <div style={{ margin: '4px 0 8px' }}>
      <div className="fila-bar" style={{ marginBottom: 0 }}>
        <h3 style={{ margin: 0 }}>Indicadores</h3><span className="grow" />
        {rol === 'admin' && <Link className="btn sec" style={{ padding: '5px 12px' }} to="/parametros"><Icon n="file" s={14} />Configurar indicadores</Link>}
      </div>
      <div className="kpis">
        {defs.map(d => { const r = calc(d); return (
          <div key={d.id} className="kpi" title={d.descripcion}><div>{d.nombre}</div><b>{r.txt}</b><span>{PER[d.periodo]}</span>{r.cls && <em className={'tag ' + r.cls} style={{ fontStyle: 'normal', marginTop: 6 }}>{r.cls}</em>}</div>
        ); })}
        {!defs.length && <p className="mut">No hay indicadores visibles. El administrador puede activarlos en Parámetros.</p>}
      </div>
    </div>
  );
}
