import { useState, useMemo } from 'react';
import { useApp, useDatos } from '../hooks.jsx';
import { edaRango } from '../lib/servicios.js';
import { ayer, miles, fechaCorta } from '../lib/util.js';
import { Encabezado, Aviso, Tabla, Tabs, Kpi, Cargando, Chip, COL } from '../ui.jsx';
import { Fechas } from '../components.jsx';
import { Link } from 'react-router-dom';

const seg = (h) => { const m = String(h || '').match(/(\d+):(\d+):?(\d+)?/); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0)) : null; };
const dur = (e) => { const a = seg(e.hora_inicio), b = seg(e.hora_fin); return a != null && b != null && b >= a && b - a < 3600 ? b - a : null; };

// Cajeros EDA: emision automatizada, sin operador. Se identifican por departamento, modulo y usuario del cajero.
export default function Eda() {
  const { sesion } = useApp();
  const [desde, setDesde] = useState(ayer()); const [hasta, setHasta] = useState(ayer());
  const [doc, setDoc] = useState('');
  const [dep, setDep] = useState('');
  const { datos, cargando, error } = useDatos(() => edaRango(desde, hasta), [desde, hasta]);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  const deps = [...new Set(datos.map((e) => e.depto))].sort();
  const tx = datos.filter((e) => (!doc || e.documento === doc) && (!dep || e.depto === dep));
  const porCajero = Object.values(tx.reduce((m, e) => {
    const k = e.depto + '|' + e.regional + '|' + e.cajero;
    const x = m[k] || (m[k] = { k, depto: e.depto, regional: e.regional, modulo: e.modulo, cajero: e.cajero, ci: 0, lc: 0, d: 0, n: 0 });
    e.documento === 'LC' ? x.lc++ : x.ci++; const d = dur(e); if (d != null) { x.d += d; x.n++; } return m;
  }, {})).sort((a, b) => b.ci + b.lc - a.ci - a.lc);
  const tipos = Object.entries(tx.reduce((m, e) => { const k = e.documento + '|' + (e.tipo_tramite || '-') + '|' + (e.categoria || ''); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const durs = tx.map(dur).filter((x) => x != null);
  const prom = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : null;
  return (
    <div>
      <Encabezado t="Cajeros EDA" sub="Emision documental automatizada: cedulas y licencias, por cajero (sin operador).">{(sesion.rol === 'nacional' || sesion.rol === 'departamental') && <Link className="btn" to="/cargar">Cargar reporte EDA</Link>}</Encabezado>
      <div className="filtros"><Fechas desde={desde} hasta={hasta} set={(a, b) => { setDesde(a); setHasta(b); }} />
        <label>Documento<select value={doc} onChange={(e) => setDoc(e.target.value)}><option value="">Cedulas y licencias</option><option value="CI">Cedulas</option><option value="LC">Licencias</option></select></label>
        <label>Departamento<select value={dep} onChange={(e) => setDep(e.target.value)}><option value="">Todos</option>{deps.map((d) => <option key={d}>{d}</option>)}</select></label></div>
      {datos.length === 0 && <Aviso tipo="info">No hay emisiones EDA para este periodo. Sube los reportes "EDA - Emision de cedulas" y "EDA - Emision de licencias" desde Cargar Excel.</Aviso>}
      <div className="kpis"><Kpi t="Total emitido" v={miles(tx.length)} /><Kpi t="Cedulas" v={miles(tx.filter((e) => e.documento === 'CI').length)} c={COL.azul} /><Kpi t="Licencias" v={miles(tx.filter((e) => e.documento === 'LC').length)} c={COL.naranja} /><Kpi t="Cajeros con emision" v={porCajero.length} c={COL.verde} /><Kpi t="Tiempo promedio" v={prom == null ? '-' : Math.floor(prom / 60) + ':' + String(prom % 60).padStart(2, '0')} s="minutos por tramite" /></div>
      <div className="tarjeta"><h3>Por cajero</h3><Tabla filas={porCajero} clave={(r) => r.k} cols={[['Departamento', (r) => r.depto], ['Regional / oficina', (r) => r.regional], ['Modulo', (r) => r.modulo], ['Cajero', (r) => r.cajero], ['Cedulas', (r) => r.ci, 'n'], ['Licencias', (r) => r.lc, 'n'], ['Total', (r) => <b>{r.ci + r.lc}</b>, 'n'], ['Tiempo prom.', (r) => (r.n ? Math.round(r.d / r.n) + ' s' : '-'), 'n']]} /></div>
      <div className="tarjeta"><h3>Por tipo de tramite</h3><Tabla filas={tipos} clave={([k]) => k} cols={[['Documento', ([k]) => (k.startsWith('CI') ? 'Cedula' : 'Licencia')], ['Tramite', ([k]) => k.split('|')[1]], ['Categoria', ([k]) => k.split('|')[2] || '-'], ['Cantidad', ([, n]) => n, 'n']]} /></div>
    </div>
  );
}
