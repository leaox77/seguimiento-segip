import { useState } from 'react';
import { st, hoy, sumarDias, nombreDe, oficina } from './store';
import { useOps, Tabla, Kpi } from './ui';
import './ops.css';

// [grupo, campo, titulo] - no cuentan para la meta de emisiones
const COLS = [
  ['DIG', 'ci', 'Dup. digital CI'], ['DIG', 'lc', 'Dup. digital LC'],
  ['CERT', 'digital', 'Cert. digital'], ['CERT', 'datos', 'Cert. de datos'],
  ['BIOM', 'primera', 'Biom. 1ra vez'], ['BIOM', 'actualizacion', 'Biom. actualizacion'],
];
const NAC = { DUP_CI_DIG: 0, DUP_LC_DIG: 1, CERT_DIG: 2, CERT_DATOS: 3, BIOM_1: 4, BIOM_ACT: 5 };

export default function OtrosTramites({ oficinaIds, personaId, por = 'oficina' }) {
  useOps();
  const [desde, setDesde] = useState(sumarDias(hoy(), -1));
  const [hasta, setHasta] = useState(sumarDias(hoy(), -1));
  const ids = oficinaIds && new Set(oficinaIds.map(Number));
  const total = COLS.map(() => 0);
  const filas = new Map();
  const sumar = (clave, nombre, valores) => {
    if (!valores.some(Boolean)) return;
    const f = filas.get(clave) || { clave, nombre, v: COLS.map(() => 0) };
    valores.forEach((n, i) => { f.v[i] += n; total[i] += n; });
    filas.set(clave, f);
  };
  const enRango = (x) => x.fecha >= desde && x.fecha <= hasta;
  st().produccion.filter((r) => enRango(r) && (!ids || ids.has(r.oficinaId)) && (!personaId || r.personaId === Number(personaId))).forEach((r) => {
    const clave = por === 'operador' ? r.personaId : por === 'fecha' ? r.fecha : r.oficinaId;
    const nombre = por === 'operador' ? nombreDe(r.personaId) : por === 'fecha' ? r.fecha : (oficina(r.oficinaId) || {}).nombre;
    sumar(clave, nombre, COLS.map(([g, c]) => Number((r[g] || {})[c]) || 0));
  });
  // cantidades cargadas por Excel que no traen operador u oficina
  if (!personaId) (st().nacional || []).filter((x) => enRango(x) && x.tipo in NAC && (!ids || ids.has(x.oficinaId) || (por === 'oficina' && !x.oficinaId))).forEach((x) => sumar('sin', 'Sin operador u oficina asignada', COLS.map((_, i) => (i === NAC[x.tipo] ? x.cantidad : 0))));
  return (
    <div className="card" style={{ margin: '12px 0' }}>
      <div className="ops-filtros"><h3 style={{ margin: 0 }}>Otros tramites</h3>
        <label>Desde<input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} min={desde} max={hoy()} onChange={(e) => setHasta(e.target.value)} /></label>
      </div>
      <div className="ops-kpis">{COLS.map(([, , t], i) => <Kpi key={t} t={t} v={total[i].toLocaleString()} />)}</div>
      <Tabla por={10} clave={(f) => f.clave} vacio="Sin otros tramites en estas fechas" filas={[...filas.values()]} cols={[
        [por === 'operador' ? 'Operador' : por === 'fecha' ? 'Fecha' : 'Oficina', (f) => f.nombre],
        ...COLS.map(([, , t], i) => [t, (f) => f.v[i]]),
      ]} />
    </div>
  );
}
