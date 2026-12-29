import { useState, useMemo, useEffect } from 'react';
import { useApp, useDatos, useAccion } from '../hooks.jsx';
import { produccionBruta, registrarIngreso } from '../lib/servicios.js';
import { TIPOS_PROD } from '../lib/catalogo.js';
import { fechaPorDefecto, fechaCorta, miles, tipoFecha } from '../lib/util.js';
import { puede } from '../lib/permisos.js';
import { Encabezado, Chip, Aviso, Tabla, Tabs, Cargando, COL } from '../ui.jsx';
import { Fechas, FiltroRed, useFiltro, aplicarFiltro } from '../components.jsx';

// El operador declara cada dia lo que emitio, solo de los tipos que su oficina tiene habilitados.
export default function Ingresos() {
  const { base, sesion, oficinasVisibles } = useApp();
  const [fecha, setFecha] = useState(fechaPorDefecto(base.params));
  const [f, setF] = useFiltro();
  const [estado, setEstado] = useState('todos');
  const [persona, setPersona] = useState(sesion.rol === 'operador' ? sesion.personaId : '');
  const [vals, setVals] = useState({});
  const [ejecutar, ocupado] = useAccion();
  const { datos, cargando, error } = useDatos(() => produccionBruta(fecha, fecha), [fecha]);
  const per = useMemo(() => new Map(base.personas.map((p) => [p.id, p])), [base]);
  const ofi = useMemo(() => new Map(base.oficinas.map((o) => [o.id, o])), [base]);
  const visibles = useMemo(() => new Set(aplicarFiltro(oficinasVisibles, f).map((o) => o.id)), [oficinasVisibles, f]);
  const ops = useMemo(() => base.asignaciones.filter((a) => a.vigente && a.puesto === 'operador' && visibles.has(a.oficina_id) && a.desde <= fecha), [base, visibles, fecha]);
  const prod = datos || [];

  const filas = ops.map((a) => {
    const mias = prod.filter((p) => p.persona_id === a.persona_id);
    const dec = mias.filter((p) => p.origen === 'INGRESO'), exc = mias.filter((p) => p.origen !== 'INGRESO');
    const td = dec.reduce((s, p) => s + p.cantidad, 0), te = exc.reduce((s, p) => s + p.cantidad, 0);
    return { a, persona: per.get(a.persona_id), oficina: ofi.get(a.oficina_id), declarado: td, excel: te, estado: !mias.length ? 'sin' : te && td && te !== td ? 'dif' : te ? 'excel' : 'decl' };
  }).filter((r) => r.persona);
  const conteo = (k) => filas.filter((r) => r.estado === k).length;
  const lista = filas.filter((r) => estado === 'todos' || r.estado === estado);

  const sel = persona ? per.get(Number(persona)) : null;
  const asigSel = sel ? base.asignaciones.find((a) => a.persona_id === sel.id && a.vigente && a.puesto === 'operador') : null;
  const ofSel = asigSel ? ofi.get(asigSel.oficina_id) : null;
  const tipos = ofSel ? ofSel.habilitados.filter((t) => TIPOS_PROD[t] && base.params.tiposActivos[t] !== false) : [];
  useEffect(() => {
    if (!sel) { setVals({}); return; }
    const v = {}; prod.filter((p) => p.persona_id === sel.id && p.origen === 'INGRESO').forEach((p) => { v[p.tipo] = p.cantidad; });
    setVals(v);
  }, [persona, fecha, datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const oficial = (t) => prod.filter((p) => sel && p.persona_id === sel.id && p.origen !== 'INGRESO' && p.tipo === t).reduce((s, p) => s + p.cantidad, 0);
  const puedeOtros = puede(sesion, 'ingreso.otros');
  const ft = tipoFecha(fecha);
  const selectable = ops.filter((a) => sesion.rol === 'oficina' ? a.oficina_id === sesion.oficinaId : true);

  const guardar = () => ejecutar(() => {
    if (ft.clave === 'futura') throw new Error('No se puede registrar produccion de una fecha futura');
    return registrarIngreso({ fecha, personaId: sel.id, oficinaId: ofSel.id, valores: vals });
  }, (n) => 'Ingreso guardado (' + n + ' tipos)');

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  return (
    <div>
      <Encabezado t="Ingreso de produccion" sub="Cada operador declara lo que emitio en el dia, segun lo que su oficina tiene habilitado. Si despues llega el reporte de Excel, vale el del Excel." />
      <div className="filtros"><Fechas desde={fecha} hasta={fecha} set={(d) => setFecha(d)} unica /><span><Chip t={ft.texto} c={ft.color} /></span></div>
      {ft.clave === 'hoy' && <Aviso tipo="alerta">Es la produccion de hoy. Por defecto el sistema trabaja con la de ayer.</Aviso>}
      {ft.clave === 'historica' && <Aviso tipo="info">Estas registrando produccion historica ({fechaCorta(fecha)}).</Aviso>}
      {(sesion.rol === 'operador' || puedeOtros) && (
        <div className="tarjeta">
          <h3>{sesion.rol === 'operador' ? 'Tu produccion' : 'Registrar produccion de un operador'}</h3>
          {sesion.rol !== 'operador' && (
            <div className="filtros" style={{ border: 0, padding: 0 }}>
              <label className="ancho">Operador<select value={persona} onChange={(e) => setPersona(e.target.value)}><option value="">Elige un operador</option>{selectable.slice(0, 500).map((a) => <option key={a.id} value={a.persona_id}>{(per.get(a.persona_id) || {}).nombre} · {(ofi.get(a.oficina_id) || {}).nombre}</option>)}</select></label>
            </div>
          )}
          {sel && ofSel ? (
            <>
              <p className="sub"><b>{sel.nombre}</b> · {ofSel.nombre} · {tipos.length} tipos habilitados</p>
              <div className="form">
                {tipos.map((t) => (
                  <label key={t}>{TIPOS_PROD[t].nombre}
                    <input type="number" min="0" value={vals[t] ?? ''} onChange={(e) => setVals({ ...vals, [t]: e.target.value })} placeholder="0" />
                    {oficial(t) > 0 && <span className="mut" style={{ fontWeight: 400 }}>Excel: {miles(oficial(t))}</span>}
                  </label>
                ))}
              </div>
              <p style={{ marginTop: 12 }}><button disabled={ocupado} onClick={guardar}>Guardar ingreso</button> <span className="mut">Total declarado: {miles(Object.entries(vals).filter(([t]) => tipos.includes(t)).reduce((s, [, n]) => s + (Number(n) || 0), 0))}</span></p>
            </>
          ) : sesion.rol === 'operador' ? <Aviso tipo="alerta">No tienes una oficina asignada como operador.</Aviso> : <p className="sub">Elige un operador para registrar su produccion.</p>}
        </div>
      )}
      <div className="tarjeta">
        <h3>Ingresos del {fechaCorta(fecha)}</h3>
        <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} />
        <Tabs val={estado} set={setEstado} op={[['todos', 'Todos', filas.length], ['sin', 'Sin ingreso', conteo('sin')], ['decl', 'Solo declarado', conteo('decl')], ['excel', 'Con Excel', conteo('excel')], ['dif', 'Con diferencia', conteo('dif')]]} />
        {cargando && !datos ? <Cargando /> : (
          <Tabla por={20} filas={lista} clave={(r) => r.a.id} onClic={puedeOtros ? (r) => setPersona(r.persona.id) : undefined}
            cols={[['Operador', (r) => r.persona.nombre], ['Oficina o brigada', (r) => r.oficina && r.oficina.nombre], ['Declarado', (r) => miles(r.declarado), 'n'], ['Excel', (r) => miles(r.excel), 'n'], ['Estado', (r) => ({ sin: <Chip t="Sin produccion" c={COL.rojo} />, decl: <Chip t="Declarado" c={COL.naranja} />, excel: <Chip t="Reportado" c={COL.verde} />, dif: <Chip t="Diferencia" c={COL.morado} /> }[r.estado])]]} />
        )}
      </div>
    </div>
  );
}
