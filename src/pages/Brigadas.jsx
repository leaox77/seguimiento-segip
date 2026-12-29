import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, useDatos } from '../hooks.jsx';
import { produccionRango } from '../lib/servicios.js';
import { indicadoresRed, total } from '../lib/calculos.js';
import { sumarDias, ayer, miles } from '../lib/util.js';
import { Encabezado, Kpi, Chip, Tabla, Aviso, Cargando, Desplegable, nombreDep, COL } from '../ui.jsx';
import { FiltroRed, useFiltro, aplicarFiltro } from '../components.jsx';

// Brigadas moviles: quien esta asignado hoy y lo que produjo cada una en los ultimos 7 dias.
export default function Brigadas() {
  const { base, oficinasVisibles } = useApp();
  const nav = useNavigate();
  const [f, setF] = useFiltro({ tipo: 'brigada' });
  const brig = useMemo(() => aplicarFiltro(oficinasVisibles, { ...f, tipo: 'brigada' }), [oficinasVisibles, f]);
  const { datos, cargando } = useDatos(() => produccionRango(sumarDias(ayer(), -6), ayer()), []);
  const per = new Map(base.personas.map((p) => [p.id, p]));
  if (cargando && !datos) return <Cargando />;
  const filas = brig.map((b) => {
    const ops = base.asignaciones.filter((a) => a.vigente && a.puesto === 'operador' && a.oficina_id === b.id);
    const p = datos.filter((x) => x.oficina_id === b.id);
    return { b, ops, semana: total(p), ayer: total(p.filter((x) => x.fecha === ayer())) };
  });
  const red = indicadoresRed(oficinasVisibles);
  return (
    <div>
      <Encabezado t="Brigadas moviles" sub="Operadores asignados a cada brigada y su produccion de los ultimos 7 dias. Para crear o editar una brigada usa la pantalla Oficinas." />
      <div className="kpis"><Kpi t="Brigadas en Bolivia" v={red.brigadasBolivia} c={COL.morado} /><Kpi t="Brigadas en el exterior" v={red.brigadasExterior} c={COL.morado} /><Kpi t="Produccion de ayer" v={miles(filas.reduce((s, r) => s + r.ayer, 0))} /><Kpi t="Produccion 7 dias" v={miles(filas.reduce((s, r) => s + r.semana, 0))} /></div>
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} conOficina={false} conTipo={false} />
      {filas.length === 0 && <Aviso tipo="info">No hay brigadas con ese filtro.</Aviso>}
      {filas.map(({ b, ops, semana, ayer: ay }) => (
        <Desplegable key={b.id} titulo={b.nombre} acento={COL.morado} resumen={nombreDep(b.dep) + (b.dep === 'EXT' ? ' · ' + b.pais : '') + ' · ' + ops.length + ' operadores · ayer ' + miles(ay) + ' · 7 dias ' + miles(semana)}>
          <Tabla filas={ops} clave={(a) => a.id} onClic={(a) => nav('/operadores?persona=' + a.persona_id)} cols={[['Operador', (a) => (per.get(a.persona_id) || {}).nombre], ['CI', (a) => (per.get(a.persona_id) || {}).ci || <span className="mut">sin CI</span>], ['Desde', (a) => a.desde], ['Ayer', (a) => miles(total(datos.filter((x) => x.persona_id === a.persona_id && x.oficina_id === b.id && x.fecha === ayer()))), 'n'], ['7 dias', (a) => miles(total(datos.filter((x) => x.persona_id === a.persona_id && x.oficina_id === b.id))), 'n']]} vacio="Sin operadores asignados" />
        </Desplegable>
      ))}
    </div>
  );
}
