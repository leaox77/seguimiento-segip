import { useState, useMemo } from 'react';
import { useApp, useAccion } from '../hooks.jsx';
import { guardarPersona, trasladar, guardarPuesto, crearPuesto, borrarPuesto } from '../lib/servicios.js';
import { ROLES, DEPTOS } from '../lib/catalogo.js';
import { puede, puedeEnDep } from '../lib/permisos.js';
import { hoy } from '../lib/util.js';
import { Encabezado, Chip, Tabla, Tabs, Modal, Aviso, Confirmar, nombreDep, COL } from '../ui.jsx';
import { Historial, Traslado, SubirMemo } from './personalComun.jsx';

const COLOR_ROL = { nacional: COL.azul, departamental: COL.naranja, oficina: COL.verde, operador: COL.morado, consulta: COL.gris };

export default function Personal() {
  const { base, sesion } = useApp();
  const [tab, setTab] = useState('personal');
  const [q, setQ] = useState(''); const [pf, setPf] = useState(''); const [df, setDf] = useState('');
  const [sel, setSel] = useState(null); const [nuevo, setNuevo] = useState(false);
  const ofi = useMemo(() => new Map(base.oficinas.map((o) => [o.id, o])), [base]);
  const pst = useMemo(() => new Map(base.puestos.map((p) => [p.codigo, p])), [base]);
  const per = useMemo(() => new Map(base.personas.map((p) => [p.id, p])), [base]);
  const vigentes = base.asignaciones.filter((a) => a.vigente && per.get(a.persona_id));
  const filas = vigentes.filter((a) => (!pf || a.puesto === pf) && (!df || a.dep === df) && (!q || per.get(a.persona_id).nombre.includes(q.toUpperCase()) || (per.get(a.persona_id).ci || '').includes(q)))
    .filter((a) => sesion.rol !== 'departamental' || !a.dep || a.dep === sesion.dep || a.puesto === 'dno');
  const permiso = puede(sesion, 'personal.editar');

  return (
    <div>
      <Encabezado t="Personal y puestos" sub="Quien ocupa cada puesto, donde trabajo antes y su memorandum de asignacion.">
        {permiso && <button onClick={() => setNuevo(true)}>Nueva persona</button>}
      </Encabezado>
      <Tabs val={tab} set={setTab} op={[['personal', 'Personal', vigentes.length], ['puestos', 'Puestos y roles', base.puestos.length]]} />
      {tab === 'personal' ? (
        <>
          <div className="filtros"><label className="ancho">Buscar<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o CI" /></label>
            <label>Puesto<select value={pf} onChange={(e) => setPf(e.target.value)}><option value="">Todos</option>{base.puestos.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}</select></label>
            <label>Departamento<select value={df} onChange={(e) => setDf(e.target.value)}><option value="">Todos</option>{Object.entries(DEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
          <div className="tarjeta"><Tabla por={20} filas={filas} clave={(a) => a.id} onClic={(a) => setSel(per.get(a.persona_id))} cols={[
            ['CI', (a) => per.get(a.persona_id).ci || <span className="mut">sin CI</span>], ['Nombre', (a) => <b>{per.get(a.persona_id).nombre}</b>],
            ['Puesto', (a) => (pst.get(a.puesto) || {}).nombre || a.puesto], ['Rol en el sistema', (a) => { const r = (pst.get(a.puesto) || {}).rol; return <Chip t={r} c={COLOR_ROL[r]} />; }],
            ['Oficina o departamento', (a) => (a.oficina_id ? (ofi.get(a.oficina_id) || {}).nombre : a.dep ? nombreDep(a.dep) : 'Nacional')], ['Desde', (a) => a.desde],
          ]} /></div>
        </>
      ) : <Puestos />}
      {sel && <Ficha persona={sel} onCerrar={() => setSel(null)} permiso={permiso} />}
      {nuevo && <NuevaPersona onCerrar={() => setNuevo(false)} />}
    </div>
  );
}

function Ficha({ persona, onCerrar, permiso }) {
  const { base, sesion } = useApp();
  const [mover, setMover] = useState(false); const [memo, setMemo] = useState(false);
  const act = base.asignaciones.filter((a) => a.persona_id === persona.id && a.vigente);
  const puedeEste = permiso && act.every((a) => puedeEnDep(sesion, 'personal.editar', a.dep));
  return (
    <Modal titulo={persona.nombre} onCerrar={onCerrar} ancho={900} pie={puedeEste ? <><button className="sec" onClick={() => setMemo(true)}>Subir memorandum</button><button onClick={() => setMover(true)}>Cambiar puesto u oficina</button></> : <button className="sec" onClick={onCerrar}>Cerrar</button>}>
      <p className="sub">CI: <b>{persona.ci || 'sin CI'}</b>{persona.telefono ? ' · ' + persona.telefono : ''}</p>
      <h3>Historial</h3>
      <Historial persona={persona} />
      {mover && <Traslado persona={persona} actual={act[0]} onCerrar={() => setMover(false)} />}
      {memo && <SubirMemo persona={persona} asignacion={act[0]} onCerrar={() => setMemo(false)} />}
    </Modal>
  );
}

function NuevaPersona({ onCerrar }) {
  const { base, sesion } = useApp();
  const [p, setP] = useState({ nombre: '', ci: '', telefono: '', puesto: 'operador', oficinaId: '', dep: '' });
  const [ejecutar, ocupado] = useAccion();
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const ofs = base.oficinas.filter((o) => puedeEnDep(sesion, 'personal.editar', o.dep)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const guardar = async () => {
    const r = await ejecutar(async () => {
      const id = await guardarPersona({ nombre: p.nombre, ci: p.ci, telefono: p.telefono }, p.oficinaId ? { oficinaId: Number(p.oficinaId), puesto: p.puesto } : {});
      if (!p.oficinaId) await trasladar(id, { puesto: p.puesto, dep: p.dep || (sesion.rol === 'departamental' ? sesion.dep : null), desde: hoy() });
    }, 'Persona creada');
    if (r) onCerrar();
  };
  return (
    <Modal titulo="Nueva persona" onCerrar={onCerrar} ancho={560} pie={<><button className="sec" onClick={onCerrar}>Cancelar</button><button disabled={ocupado} onClick={guardar}>Guardar</button></>}>
      <div className="form"><label>CI<input value={p.ci} onChange={(e) => set('ci', e.target.value)} /></label><label>Telefono<input value={p.telefono} onChange={(e) => set('telefono', e.target.value)} /></label>
        <label className="todo">Nombre completo<input value={p.nombre} onChange={(e) => set('nombre', e.target.value)} /></label>
        <label className="todo">Puesto<select value={p.puesto} onChange={(e) => set('puesto', e.target.value)}>{base.puestos.map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}</select></label>
        <label className="todo">Oficina o brigada<select value={p.oficinaId} onChange={(e) => set('oficinaId', e.target.value)}><option value="">(ninguna: puesto departamental o nacional)</option>{ofs.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
        {!p.oficinaId && sesion.rol === 'nacional' && <label className="todo">Departamento<select value={p.dep} onChange={(e) => set('dep', e.target.value)}><option value="">Nacional</option>{Object.entries(DEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}</div>
    </Modal>
  );
}

// Catalogo de puestos y el rol (permisos) que da cada uno.
function Puestos() {
  const { base, sesion } = useApp();
  const [ejecutar] = useAccion();
  const [nuevo, setNuevo] = useState({ codigo: '', nombre: '', rol: 'consulta' });
  const [borrar, setBorrar] = useState(null);
  const edita = puede(sesion, 'puestos.editar');
  const cuenta = (c) => base.asignaciones.filter((a) => a.vigente && a.puesto === c).length;
  return (
    <div className="tarjeta">
      <Aviso tipo="info">El <b>rol</b> decide lo que puede hacer quien ocupa el puesto. Los directores departamentales y el nacional pueden crear, editar y eliminar operadores; el responsable de oficina maneja su oficina; el operador declara su produccion.{!edita && ' Solo el Director Nacional edita esta lista.'}</Aviso>
      <Tabla por={20} filas={base.puestos} clave={(p) => p.codigo} cols={[
        ['Codigo', (p) => <code>{p.codigo}</code>],
        ['Puesto', (p) => (edita ? <input defaultValue={p.nombre} onBlur={(e) => e.target.value.trim() && e.target.value !== p.nombre && ejecutar(() => guardarPuesto({ ...p, nombre: e.target.value.trim() }), 'Guardado')} /> : p.nombre)],
        ['Rol en el sistema', (p) => (edita ? <select value={p.rol} onChange={(e) => ejecutar(() => guardarPuesto({ ...p, rol: e.target.value }), 'Rol actualizado')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> : <Chip t={p.rol} c={COLOR_ROL[p.rol]} />)],
        ['Personas', (p) => cuenta(p.codigo), 'n'],
        ...(edita ? [['', (p) => <button className="chico peligro" disabled={cuenta(p.codigo) > 0 || base.asignaciones.some((a) => a.puesto === p.codigo)} title="Solo se borra un puesto que nadie ocupo" onClick={() => setBorrar(p)}>Borrar</button>]] : []),
      ]} />
      {edita && (
        <div className="filtros" style={{ marginTop: 12 }}>
          <label>Codigo (sin espacios)<input value={nuevo.codigo} onChange={(e) => setNuevo({ ...nuevo, codigo: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} /></label>
          <label className="ancho">Nombre del puesto<input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
          <label>Rol<select value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.split(' (')[0]}</option>)}</select></label>
          <button disabled={!nuevo.codigo || !nuevo.nombre} onClick={async () => { if (await ejecutar(() => crearPuesto({ ...nuevo, orden: base.puestos.length + 1 }), 'Puesto creado')) setNuevo({ codigo: '', nombre: '', rol: 'consulta' }); }}>Agregar puesto</button>
        </div>
      )}
      {borrar && <Confirmar titulo="Borrar puesto" peligro si="Borrar" texto={'Se borra el puesto "' + borrar.nombre + '".'} onNo={() => setBorrar(null)} onSi={async () => { await ejecutar(() => borrarPuesto(borrar.codigo), 'Puesto borrado'); setBorrar(null); }} />}
    </div>
  );
}
