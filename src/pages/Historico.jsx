import { useState, useMemo } from 'react';
import { useApp, useDatos } from '../hooks.jsx';
import { produccionRango } from '../lib/servicios.js';
import { total, porDia, agrupar } from '../lib/calculos.js';
import { TIPOS_PROD } from '../lib/catalogo.js';
import { hoy, sumarDias, miles, fechaCorta } from '../lib/util.js';
import { Encabezado, Aviso, Tabla, Kpi, Cargando, Chip } from '../ui.jsx';
import { Fechas, FiltroRed, useFiltro, aplicarFiltro, BarrasDia } from '../components.jsx';

// Historico por mes: sirve para ver como viene la produccion a lo largo del tiempo.
export default function Historico() {
  const { oficinasVisibles } = useApp();
  const [desde, setDesde] = useState(sumarDias(hoy(), -89)); const [hasta, setHasta] = useState(hoy());
  const [f, setF] = useFiltro();
  const { datos, cargando, error } = useDatos(() => produccionRango(desde, hasta), [desde, hasta]);
  const ids = useMemo(() => new Set(aplicarFiltro(oficinasVisibles, f).map((o) => o.id)), [oficinasVisibles, f]);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  const filas = datos.filter((p) => ids.has(p.oficina_id));
  const meses = [...agrupar(filas, (p) => p.fecha.slice(0, 7)).entries()].sort();
  return (
    <div>
      <Encabezado t="Historico" sub="Produccion acumulada por mes y por dia en el periodo elegido." />
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} conOficina={false}><Fechas desde={desde} hasta={hasta} set={(a, b) => { setDesde(a); setHasta(b); }} /></FiltroRed>
      <div className="kpis"><Kpi t="Produccion del periodo" v={miles(total(filas))} /><Kpi t="Dias con produccion" v={new Set(filas.map((p) => p.fecha)).size} /></div>
      {filas.length === 0 && <Aviso tipo="info">No hay produccion en este periodo. Cargala desde "Cargar Excel" (puede ser de fechas anteriores).</Aviso>}
      <div className="grid2">
        <div className="tarjeta"><h3>Por dia</h3><BarrasDia datos={porDia(filas, desde, hasta)} /></div>
        <div className="tarjeta"><h3>Por mes</h3><Tabla filas={meses} clave={([m]) => m} cols={[['Mes', ([m]) => m], ['Produccion', ([, n]) => miles(n), 'n']]} vacio="Sin datos" /></div>
      </div>
    </div>
  );
}
