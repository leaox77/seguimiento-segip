import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, useDatos } from '../hooks.jsx';
import { produccionRango, edaRango, importaciones } from '../lib/servicios.js';
import { sinProduccion, indicadoresRed, agrupar, porTipo, porDia, total, esLaborable } from '../lib/calculos.js';
import { TIPOS_PROD, DEPTOS } from '../lib/catalogo.js';
import { FORMATOS } from '../lib/formatos.js';
import { fechaPorDefecto, sumarDias, miles, fechaCorta, tipoFecha } from '../lib/util.js';
import { puede } from '../lib/permisos.js';
import { Encabezado, Kpi, Chip, Aviso, Tabla, Tabs, Desplegable, Cargando, Barra, COL } from '../ui.jsx';
import { Fechas, BarrasDia, useFiltro, FiltroRed, aplicarFiltro } from '../components.jsx';

export default function Panel() {
  const { base, sesion, oficinasVisibles } = useApp();
  const nav = useNavigate();
  const [fecha, setFecha] = useState(fechaPorDefecto(base.params));
  const [f, setF] = useFiltro();
  const [tab, setTab] = useState('oficinas');
  const visibles = useMemo(() => aplicarFiltro(oficinasVisibles, f), [oficinasVisibles, f]);
  const ids = useMemo(() => new Set(visibles.map((o) => o.id)), [visibles]);
  const { datos, cargando, error } = useDatos(async () => {
    const [prod, eda, imps] = await Promise.all([produccionRango(sumarDias(fecha, -6), fecha), edaRango(fecha, fecha), importaciones()]);
    return { prod, eda, imps };
  }, [fecha]);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  const { prod, eda, imps } = datos;
  const delRango = prod.filter((p) => (p.oficina_id == null ? sesion.rol !== 'operador' && !f.dep && !f.oficinaId : ids.has(p.oficina_id)));
  const hoyP = delRango.filter((p) => p.fecha === fecha);
  const nac = hoyP.filter((p) => p.oficina_id == null);
  const porT = porTipo(hoyP);
  const sinP = sinProduccion({ fecha, oficinas: visibles, asignaciones: base.asignaciones, personas: base.personas, produccion: prod });
  const laborable = esLaborable(fecha, base.params);
  const red = indicadoresRed(oficinasVisibles);
  const edaDia = sesion.rol === 'operador' || sesion.rol === 'oficina' ? [] : eda.filter((e) => !f.dep && !f.oficinaId);
  const totalOp = total(hoyP);
  const operadoresVig = base.asignaciones.filter((a) => a.vigente && a.puesto === 'operador' && ids.has(a.oficina_id));
  const conProd = new Set(hoyP.filter((p) => p.persona_id).map((p) => p.persona_id));
  const activos = operadoresVig.filter((a) => conProd.has(a.persona_id)).length;
  const porDep = Object.keys(DEPTOS).map((d) => {
    const of = visibles.filter((o) => o.dep === d); if (!of.length) return null;
    const oi = new Set(of.map((o) => o.id));
    const p = hoyP.filter((x) => oi.has(x.oficina_id));
    return { dep: d, oficinas: of.filter((o) => o.tipo === 'oficina').length, brigadas: of.filter((o) => o.tipo === 'brigada').length, produccion: total(p), cero: sinP.oficinas.filter((o) => o.dep === d).length };
  }).filter(Boolean);
  const maxDep = Math.max(1, ...porDep.map((d) => d.produccion));
  const cargados = FORMATOS.filter((x) => x.grupo !== 'maestro').map((x) => ({ x, ok: imps.some((i) => i.formato === x.id && i.fecha_desde <= fecha && i.fecha_hasta >= fecha) }));
  const ft = tipoFecha(fecha);
  const sinOf = sinP.oficinas.filter((o) => o.tipo === 'oficina'), sinBr = sinP.oficinas.filter((o) => o.tipo === 'brigada');
  const ofNombre = new Map(base.oficinas.map((o) => [o.id, o]));

  return (
    <div>
      <Encabezado t="Panel nacional" sub={'Produccion del ' + fechaCorta(fecha) + ' · ' + visibles.length + ' oficinas y brigadas en vista'}>
        {puede(sesion, 'excel.cargar') && <Link className="btn" to="/cargar">Cargar Excel</Link>}
        <Link className="btn sec" to="/ingresos">Ingreso de produccion</Link>
      </Encabezado>
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} conOficina={false}><Fechas desde={fecha} hasta={fecha} set={(d) => setFecha(d)} unica /></FiltroRed>
      {ft.clave === 'hoy' && <Aviso tipo="alerta">Estas viendo el dia de hoy: la produccion todavia esta incompleta. Normalmente se revisa la de ayer.</Aviso>}
      {base.params.alertaCero && laborable && (sinP.oficinas.length > 0 || sinP.operadores.length > 0) && (
        <Aviso tipo="alerta"><b>Produccion en cero el {fechaCorta(fecha)}:</b> {sinOf.length} oficinas, {sinBr.length} brigadas y {sinP.operadores.length} operadores no tienen produccion cargada.{' '}<button className="enlace" onClick={() => { setTab(sinOf.length ? 'oficinas' : sinBr.length ? 'brigadas' : 'operadores'); document.getElementById('sin-prod') && document.getElementById('sin-prod').scrollIntoView({ behavior: 'smooth' }); }}>Ver cuales</button></Aviso>
      )}
      {!laborable && <Aviso tipo="info">El {fechaCorta(fecha)} no es dia laborable segun la configuracion: no se marcan faltantes.</Aviso>}
      <div className="kpis">
        <Kpi t="Produccion total del dia" v={miles(totalOp + edaDia.length + 0)} s={'operadores ' + miles(totalOp) + (edaDia.length ? ' · EDA ' + miles(edaDia.length) : '')} />
        <Kpi t="Operadores con produccion" v={activos + ' / ' + operadoresVig.length} c={COL.verde} s={operadoresVig.length - activos + ' sin produccion'} />
        <Kpi t="Oficinas en Bolivia" v={red.oficinasBolivia} s={'Exterior: ' + red.oficinasExterior} c={COL.azul} />
        <Kpi t="Brigadas en Bolivia" v={red.brigadasBolivia} s={'Exterior: ' + red.brigadasExterior} c={COL.morado} />
        <Kpi t="Oficinas sin produccion" v={sinOf.length + sinBr.length} c={sinOf.length + sinBr.length ? COL.rojo : COL.verde} s={'de ' + visibles.length + ' en vista'} />
      </div>
      <div className="grid2">
        <div className="tarjeta"><h3>Ultimos 7 dias</h3><BarrasDia datos={porDia(delRango, sumarDias(fecha, -6), fecha)} /></div>
        <div className="tarjeta"><h3>Por tipo de produccion</h3>
          <Tabla por={12} cols={[['Tipo', (r) => <Chip t={TIPOS_PROD[r.tipo].corto} c={TIPOS_PROD[r.tipo].color} />], ['Cantidad', (r) => miles(r.cantidad), 'n'], ['', (r) => <Barra v={r.cantidad} max={Math.max(1, ...porT.map((x) => x.cantidad))} c={TIPOS_PROD[r.tipo].color} />]]} filas={porT.filter((r) => r.cantidad > 0)} vacio="Sin produccion este dia" />
          {nac.length > 0 && <p className="mut">Incluye {miles(total(nac))} certificaciones digitales que el reporte no asigna a una oficina.</p>}
        </div>
      </div>
      <div className="tarjeta"><h3>Por departamento</h3>
        <Tabla por={12} cols={[['Departamento', (r) => DEPTOS[r.dep]], ['Oficinas', (r) => r.oficinas, 'n'], ['Brigadas', (r) => r.brigadas, 'n'], ['Produccion', (r) => miles(r.produccion), 'n'], ['', (r) => <Barra v={r.produccion} max={maxDep} />], ['Sin produccion', (r) => (r.cero ? <Chip t={r.cero + ' en cero'} c={COL.rojo} /> : <Chip t="ok" c={COL.verde} />)]]} filas={porDep} clave={(r) => r.dep} />
      </div>
      <div id="sin-prod" />
      <Desplegable titulo="Sin produccion" acento={COL.rojo} inicial={sinP.oficinas.length + sinP.operadores.length > 0} resumen={sinOf.length + ' oficinas · ' + sinBr.length + ' brigadas · ' + sinP.operadores.length + ' operadores'}>
        <Tabs val={tab} set={setTab} op={[['oficinas', 'Oficinas', sinOf.length], ['brigadas', 'Brigadas', sinBr.length], ['operadores', 'Operadores', sinP.operadores.length]]} />
        {tab !== 'operadores' ? <Tabla cols={[['Nombre', (o) => o.nombre], ['Departamento', (o) => DEPTOS[o.dep]], ['Operadores', (o) => o.operadores, 'n']]} filas={tab === 'oficinas' ? sinOf : sinBr} vacio="Todas tienen produccion" clave={(o) => o.id} />
          : <Tabla cols={[['Operador', (p) => p.nombre], ['CI', (p) => p.ci || <span className="mut">sin CI</span>], ['Oficina o brigada', (p) => (ofNombre.get(p.oficina_id) || {}).nombre]]} filas={sinP.operadores} vacio="Todos los operadores tienen produccion" clave={(p) => p.id} onClic={(p) => nav('/operadores?persona=' + p.id)} />}
      </Desplegable>
      <Desplegable titulo="Reportes del dia" resumen={cargados.filter((c) => c.ok).length + ' de ' + cargados.length + ' cargados'}>
        <p className="sub">Reportes de Excel cargados para el {fechaCorta(fecha)}. Los que faltan se suben desde Cargar Excel.</p>
        {cargados.map((c) => <Chip key={c.x.id} t={(c.ok ? 'Cargado: ' : 'Falta: ') + c.x.nombre} c={c.ok ? COL.verde : COL.naranja} />)}
      </Desplegable>
    </div>
  );
}
