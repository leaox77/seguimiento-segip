import { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp, useDatos, useAccion } from '../hooks.jsx';
import { produccionRango, guardarPersona, eliminarPersona } from '../lib/servicios.js';
import { total } from '../lib/calculos.js';
import { TIPOS_PROD, CLAVES_TIPOS } from '../lib/catalogo.js';
import { puede, puedeEnDep } from '../lib/permisos.js';
import { plantilla } from '../lib/importador.js';
import { hoy, ayer, sumarDias, miles, fechaCorta } from '../lib/util.js';
import { Encabezado, Chip, Kpi, Tabla, Tabs, Modal, Confirmar, Aviso, Cargando, Desplegable, nombreDep, COL } from '../ui.jsx';
import { FiltroRed, useFiltro, aplicarFiltro, Fechas } from '../components.jsx';
import { Historial, Traslado } from './personalComun.jsx';

export default function Operadores() {
  const { base, sesion, oficinasVisibles } = useApp();
  const [params, setParams] = useSearchParams();
  const [f, setF] = useFiltro({ q: '' });
  const [tab, setTab] = useState('vigentes');
  const [forma, setForma] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const [ejecutar] = useAccion();
  const desde = sumarDias(ayer(), -6), hasta = ayer();
  const { datos } = useDatos(() => produccionRango(desde, hasta), []);
  const ofi = useMemo(() => new Map(base.oficinas.map((o) => [o.id, o])), [base]);
  const visibles = useMemo(() => new Set(aplicarFiltro(oficinasVisibles, { ...f, q: '' }).map((o) => o.id)), [oficinasVisibles, f]);
  const q = (f.q || '').toUpperCase();
  const vig = useMemo(() => new Map(base.asignaciones.filter((a) => a.vigente && a.puesto === 'operador').map((a) => [a.persona_id, a])), [base]);
  const filas = useMemo(() => base.personas.map((p) => ({ p, a: vig.get(p.id) })).filter(({ p, a }) => {
    if (tab === 'inactivos') return !p.activo || !a;
    if (!a || !p.activo || !visibles.has(a.oficina_id)) return false;
    if (tab === 'sinci' && p.ci) return false;
    return !q || p.nombre.includes(q) || (p.ci || '').includes(q);
  }), [base, vig, visibles, q, tab]);
  const prod = new Map(); (datos || []).forEach((x) => prod.set(x.persona_id, (prod.get(x.persona_id) || 0) + x.cantidad));
  const todos = base.personas.filter((p) => vig.has(p.id) && p.activo);
  const sel = params.get('persona') ? base.personas.find((p) => p.id === Number(params.get('persona'))) : null;
  const permiso = puede(sesion, 'operadores.editar');
  const abrir = (p) => setParams({ persona: String(p.id) });

  return (
    <div>
      <Encabezado t="Operadores" sub="Se identifican por su CI; mientras no lo tengamos se ubican por nombre o usuario.">
        {permiso && <button onClick={() => setForma({ nombre: '', ci: '', telefono: '', oficinaId: '' })}>Nuevo operador</button>}
        {permiso && <Link className="btn sec" to="/cargar">Cargar por Excel</Link>}
        {permiso && <button className="sec" onClick={() => plantilla('operadores')}>Plantilla</button>}
      </Encabezado>
      {!permiso && <Aviso tipo="info">Tu puesto puede consultar operadores. Crear, editar y eliminar es de los directores departamentales y nacionales.</Aviso>}
      <div className="kpis"><Kpi t="Operadores activos" v={todos.length} /><Kpi t="Sin CI registrado" v={todos.filter((p) => !p.ci).length} c={COL.naranja} s="se completan cuando haya la lista" /><Kpi t="En brigadas" v={todos.filter((p) => (ofi.get(vig.get(p.id).oficina_id) || {}).tipo === 'brigada').length} c={COL.morado} /></div>
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} conOficina={false} conBuscar />
      <Tabs val={tab} set={setTab} op={[['vigentes', 'Activos'], ['sinci', 'Sin CI'], ['inactivos', 'Inactivos o sin oficina']]} />
      <div className="tarjeta"><Tabla por={20} filas={filas} clave={({ p }) => p.id} onClic={({ p }) => abrir(p)} vacio="No hay operadores con ese filtro" cols={[
        ['CI', ({ p }) => p.ci || <span className="mut">sin CI</span>], ['Nombre', ({ p }) => <b>{p.nombre}</b>],
        ['Oficina o brigada', ({ a }) => (a ? (ofi.get(a.oficina_id) || {}).nombre : '-')], ['Departamento', ({ a }) => (a ? nombreDep(a.dep) : '')],
        ['Tipo', ({ a }) => (a && (ofi.get(a.oficina_id) || {}).tipo === 'brigada' ? <Chip t="Brigada" c={COL.morado} /> : '')],
        ['Prod. 7 dias', ({ p }) => miles(prod.get(p.id) || 0), 'n'],
      ]} /></div>
      {sel && <Detalle persona={sel} onCerrar={() => setParams({})} onEditar={() => { const a = vig.get(sel.id); setForma({ ...sel, oficinaId: a ? String(a.oficina_id) : '' }); setParams({}); }} onBorrar={() => { setBorrar(sel); setParams({}); }} permiso={permiso && puedeEnDep(sesion, 'operadores.editar', (vig.get(sel.id) || {}).dep)} />}
      {forma && <FormPersona inicial={forma} onCerrar={() => setForma(null)} />}
      {borrar && <Confirmar titulo="Eliminar operador" peligro si="Eliminar" texto={'Se elimina a ' + borrar.nombre + ' con su historial. Su produccion queda en los totales pero sin nombre. Si solo se fue, mejor marcalo como inactivo.'} onNo={() => setBorrar(null)} onSi={async () => { await ejecutar(() => eliminarPersona(borrar.id), 'Operador eliminado'); setBorrar(null); }} />}
    </div>
  );
}

function FormPersona({ inicial, onCerrar }) {
  const { base, sesion } = useApp();
  const [p, setP] = useState(inicial);
  const [ejecutar, ocupado] = useAccion();
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const ofs = base.oficinas.filter((o) => o.activa && puedeEnDep(sesion, 'operadores.editar', o.dep)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const guardar = async () => { const r = await ejecutar(() => { if (!p.oficinaId) throw new Error('Elige la oficina o brigada'); return guardarPersona(p, { oficinaId: p.oficinaId, puesto: 'operador' }); }, 'Operador guardado'); if (r) onCerrar(); };
  return (
    <Modal titulo={p.id ? 'Editar operador' : 'Nuevo operador'} onCerrar={onCerrar} ancho={560} pie={<><button className="sec" onClick={onCerrar}>Cancelar</button><button disabled={ocupado} onClick={guardar}>Guardar</button></>}>
      <div className="form">
        <label>CI<input value={p.ci || ''} onChange={(e) => set('ci', e.target.value)} placeholder="Si aun no lo tienes, dejalo vacio" /></label>
        <label>Telefono<input value={p.telefono || ''} onChange={(e) => set('telefono', e.target.value)} /></label>
        <label className="todo">Nombre completo<input value={p.nombre} onChange={(e) => set('nombre', e.target.value)} /></label>
        <label className="todo">Oficina o brigada<select value={p.oficinaId} onChange={(e) => set('oficinaId', e.target.value)}><option value="">Elegir...</option>{ofs.map((o) => <option key={o.id} value={o.id}>{o.nombre}{o.tipo === 'brigada' ? ' (brigada)' : ''}</option>)}</select></label>
        {p.id && <label className="fila"><input type="checkbox" checked={p.activo !== false} onChange={(e) => set('activo', e.target.checked)} />Activo</label>}
      </div>
      {p.id && <p className="mut">Si cambias la oficina o brigada, el cambio queda en el historial. Para registrar el memorandum usa "Cambiar de oficina" en la ficha del operador.</p>}
    </Modal>
  );
}

// Ficha: datos, historial con memorandums y produccion por oficina o brigada.
function Detalle({ persona, onCerrar, onEditar, onBorrar, permiso }) {
  const { base, sesion } = useApp();
  const [desde, setDesde] = useState(sumarDias(ayer(), -29)); const [hasta, setHasta] = useState(ayer());
  const [mover, setMover] = useState(false);
  const { datos, cargando } = useDatos(() => produccionRango(desde, hasta), [desde, hasta]);
  const ofi = new Map(base.oficinas.map((o) => [o.id, o]));
  const mias = (datos || []).filter((x) => x.persona_id === persona.id);
  const porOf = new Map();
  mias.forEach((x) => { const e = porOf.get(x.oficina_id) || { id: x.oficina_id, total: 0, dias: new Set(), por: {} }; e.total += x.cantidad; e.dias.add(x.fecha); e.por[x.tipo] = (e.por[x.tipo] || 0) + x.cantidad; porOf.set(x.oficina_id, e); });
  const lista = [...porOf.values()].sort((a, b) => b.total - a.total);
  const tipos = CLAVES_TIPOS.filter((t) => mias.some((x) => x.tipo === t));
  const act = base.asignaciones.find((a) => a.persona_id === persona.id && a.vigente && a.puesto === 'operador');
  return (
    <Modal titulo={persona.nombre} onCerrar={onCerrar} ancho={900} pie={permiso ? <><button className="peligro" style={{ marginRight: 'auto' }} onClick={onBorrar}>Eliminar</button><button className="sec" onClick={() => setMover(true)}>Cambiar de oficina o puesto</button><button onClick={onEditar}>Editar</button></> : <button className="sec" onClick={onCerrar}>Cerrar</button>}>
      <p className="sub">CI: <b>{persona.ci || 'sin CI'}</b> · {persona.activo ? 'Activo' : 'Inactivo'}{persona.telefono ? ' · ' + persona.telefono : ''}{act ? ' · ' + (ofi.get(act.oficina_id) || {}).nombre : ''}{(persona.alias || []).length > 0 && <span className="mut"> · tambien aparece como: {persona.alias.join(', ')}</span>}</p>
      <Desplegable titulo="Produccion por oficina o brigada" inicial resumen={miles(total(mias)) + ' en el periodo'}>
        <div className="filtros" style={{ border: 0, padding: 0 }}><Fechas desde={desde} hasta={hasta} set={(a, b) => { setDesde(a); setHasta(b); }} /></div>
        {cargando && !datos ? <Cargando /> : <Tabla por={8} filas={lista} clave={(r) => r.id} vacio="Sin produccion en este periodo" cols={[['Oficina o brigada', (r) => (ofi.get(r.id) || { nombre: '(nacional)' }).nombre], ['', (r) => ((ofi.get(r.id) || {}).tipo === 'brigada' ? <Chip t="Brigada" c={COL.morado} /> : '')], ['Dias', (r) => r.dias.size, 'n'], ...tipos.map((t) => [TIPOS_PROD[t].corto, (r) => miles(r.por[t] || 0), 'n']), ['Total', (r) => <b>{miles(r.total)}</b>, 'n']]} />}
      </Desplegable>
      <Desplegable titulo="Historial de puestos, oficinas y memorandums" inicial={false}><Historial persona={persona} /></Desplegable>
      {mover && <Traslado persona={persona} actual={act} onCerrar={() => setMover(false)} />}
    </Modal>
  );
}
