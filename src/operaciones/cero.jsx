import { useState } from 'react';
import { st, actorActual, totalReg, hoy, sumarDias, nombreDe, oficina, brigadas } from './store';
import { DEPTOS } from './catalogo';
import { useOps, Desplegable, Tabla, Kpi, COL } from './ui';
import './ops.css';

// oficinas y operadores que no subieron produccion en una fecha
export default function ProduccionCero() {
  useOps();
  const [fecha, setFecha] = useState(sumarDias(hoy(), -1));
  const pf = actorActual();
  const ofs = st().oficinas.filter((o) => pf && pf.oficinaIds.includes(o.id));
  const ids = new Set(ofs.map((o) => o.id));
  const con = st().produccion.filter((r) => r.fecha === fecha && totalReg(r) > 0);
  const conOf = new Set(con.map((r) => r.oficinaId)), conP = new Set(con.map((r) => r.personaId));
  const sinOf = ofs.filter((o) => !conOf.has(o.id));
  const sinOp = st().asignaciones.filter((a) => a.puesto === 'operador' && ids.has(a.oficinaId) && a.desde <= fecha && (!a.hasta || a.hasta >= fecha) && !conP.has(a.personaId));
  const brig = brigadas().filter((b) => b.desde <= fecha && b.hasta >= fecha);
  return (
    <div className="card" style={{ margin: '12px 0' }}>
      <div className="ops-filtros"><h3 style={{ margin: 0 }}>Produccion en cero</h3><label>Fecha<input type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></label></div>
      <div className="ops-kpis">
        <Kpi t="Oficinas sin produccion" v={sinOf.length} c={sinOf.length ? COL.rojo : COL.verde} />
        <Kpi t="Operadores sin produccion" v={sinOp.length} c={sinOp.length ? COL.naranja : COL.verde} />
        <Kpi t="Brigadas activas ese dia" v={brig.length} />
      </div>
      <Desplegable titulo="Oficinas que no subieron" resumen={sinOf.length}><Tabla filas={sinOf} cols={[['Oficina', (o) => o.nombre], ['Departamento', (o) => DEPTOS[o.dep]]]} /></Desplegable>
      <Desplegable titulo="Operadores que no subieron" resumen={sinOp.length}><Tabla filas={sinOp} cols={[['Operador', (a) => nombreDe(a.personaId)], ['Oficina', (a) => oficina(a.oficinaId).nombre]]} /></Desplegable>
    </div>
  );
}
