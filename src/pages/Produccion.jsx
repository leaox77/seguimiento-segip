import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, useDatos } from '../hooks.jsx';
import { produccionRango } from '../lib/servicios.js';
import { total, porTipo, porDia } from '../lib/calculos.js';
import { TIPOS_PROD, CLAVES_TIPOS, DEPTOS } from '../lib/catalogo.js';
import { ayer, sumarDias, miles, fechaCorta, descargarCSV } from '../lib/util.js';
import { Encabezado, Chip, Aviso, Tabla, Tabs, Kpi, Cargando, Barra, COL } from '../ui.jsx';
import { Fechas, FiltroRed, useFiltro, aplicarFiltro, BarrasDia } from '../components.jsx';

export default function Produccion() {
  const { base, sesion, oficinasVisibles } = useApp();
  const nav = useNavigate();
  const [desde, setDesde] = useState(ayer()); const [hasta, setHasta] = useState(ayer());
  const [f, setF] = useFiltro();
  const [vista, setVista] = useState('oficina');
  const { datos, cargando, error } = useDatos(() => produccionRango(desde, hasta), [desde, hasta]);
  const visibles = useMemo(() => aplicarFiltro(oficinasVisibles, f), [oficinasVisibles, f]);
  const ids = useMemo(() => new Set(visibles.map((o) => o.id)), [visibles]);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  const ofi = new Map(base.oficinas.map((o) => [o.id, o]));
  const per = new Map(base.personas.map((p) => [p.id, p]));
  let filas = datos.filter((p) => ids.has(p.oficina_id));
  if (sesion.rol === 'operador') filas = filas.filter((p) => p.persona_id === sesion.personaId);
  const tipos = CLAVES_TIPOS.filter((t) => base.params.tiposActivos[t] !== false && filas.some((p) => p.tipo === t));
  const agrupa = (clave) => {
    const m = new Map();
    filas.forEach((p) => { const k = clave(p); if (k == null) return; const x = m.get(k) || { k, total: 0, por: {} }; x.total += p.cantidad; x.por[p.tipo] = (x.por[p.tipo] || 0) + p.cantidad; m.set(k, x); });
    return [...m.values()].sort((a, b) => b.total - a.total);
  };
  const colTipos = tipos.map((t) => [TIPOS_PROD[t].corto, (r) => miles(r.por[t] || 0), 'n']);
  const dias = Math.max(1, Math.round((new Date(hasta) - new Date(desde)) / 86400000) + 1);
  const max = Math.max(1, ...agrupa((p) => p.oficina_id).map((r) => r.total));

  const vistas = {
    oficina: { filas: agrupa((p) => p.oficina_id), cols: [['Oficina o brigada', (r) => (ofi.get(r.k) || {}).nombre], ['Dep.', (r) => DEPTOS[(ofi.get(r.k) || {}).dep]], ['Tipo', (r) => ((ofi.get(r.k) || {}).tipo === 'brigada' ? <Chip t="Brigada" c={COL.morado} /> : '')]] },
    operador: { filas: agrupa((p) => p.persona_id), cols: [['Operador', (r) => (per.get(r.k) || {}).nombre || '-'], ['CI', (r) => (per.get(r.k) || {}).ci || <span className="mut">sin CI</span>]], clic: (r) => nav('/operadores?persona=' + r.k) },
    departamento: { filas: agrupa((p) => (ofi.get(p.oficina_id) || {}).dep), cols: [['Departamento', (r) => DEPTOS[r.k]]] },
  };
  const v = vistas[vista];
  const exportar = () => descargarCSV('produccion_' + desde + '_' + hasta + '.csv', [['Nombre', ...tipos.map((t) => TIPOS_PROD[t].corto), 'Total'], ...v.filas.map((r) => [vista === 'oficina' ? (ofi.get(r.k) || {}).nombre : vista === 'operador' ? (per.get(r.k) || {}).nombre : DEPTOS[r.k], ...tipos.map((t) => r.por[t] || 0), r.total])]);
  return (
    <div>
      <Encabezado t="Produccion" sub={fechaCorta(desde) + (desde !== hasta ? ' al ' + fechaCorta(hasta) : '') + ' · ' + dias + (dias === 1 ? ' dia' : ' dias')}><button className="sec" onClick={exportar}>Descargar CSV</button></Encabezado>
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles}><Fechas desde={desde} hasta={hasta} set={(a, b) => { setDesde(a); setHasta(b); }} /></FiltroRed>
      <div className="kpis"><Kpi t="Produccion total" v={miles(total(filas))} /><Kpi t="Promedio por dia" v={miles(Math.round(total(filas) / dias))} /><Kpi t="Oficinas con produccion" v={new Set(filas.map((p) => p.oficina_id)).size} s={'de ' + visibles.length} /><Kpi t="Operadores con produccion" v={new Set(filas.map((p) => p.persona_id)).size} /></div>
      {dias > 1 && dias <= 62 && <div className="tarjeta"><h3>Por dia</h3><BarrasDia datos={porDia(filas, desde, hasta)} /></div>}
      <Tabs val={vista} set={setVista} op={[['oficina', 'Por oficina o brigada'], ['operador', 'Por operador'], ['departamento', 'Por departamento']]} />
      <div className="tarjeta"><Tabla por={20} filas={v.filas} clave={(r) => r.k} onClic={v.clic} vacio="Sin produccion en este periodo" cols={[...v.cols, ...colTipos, ['Total', (r) => <b>{miles(r.total)}</b>, 'n'], ['', (r) => <Barra v={r.total} max={vista === 'oficina' ? max : v.filas[0] ? v.filas[0].total : 1} />]]} /></div>
    </div>
  );
}
