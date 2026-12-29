import { useState } from 'react';
import { useApp, useAccion } from '../hooks.jsx';
import { trasladar, subirMemorando, abrirArchivo } from '../lib/servicios.js';
import { hoy, fechaCorta } from '../lib/util.js';
import { puede, puedeEnDep } from '../lib/permisos.js';
import { Chip, Modal, Tabla, Aviso, nombreDep, COL } from '../ui.jsx';
import { DEPTOS } from '../lib/catalogo.js';

const TIPOS_ARCHIVO = '.pdf,.png,.jpg,.jpeg,.doc,.docx';

// Historial de puestos y oficinas de una persona, con su memorandum (vigente o no vigente).
export function Historial({ persona, onCambio }) {
  const { base, sesion } = useApp();
  const [ejecutar] = useAccion();
  const [subir, setSubir] = useState(null);
  const ofi = new Map(base.oficinas.map((o) => [o.id, o]));
  const pst = new Map(base.puestos.map((p) => [p.codigo, p.nombre]));
  const asigs = base.asignaciones.filter((a) => a.persona_id === persona.id).sort((a, b) => (b.desde > a.desde ? 1 : -1));
  const memos = new Map(base.memorandos.map((m) => [m.id, m]));
  const ver = async (m) => { const url = await ejecutar(() => abrirArchivo(m.archivo_ruta)); if (url) window.open(url, '_blank'); };
  const puedeMemo = puede(sesion, 'memorandos.subir');
  return (
    <>
      <Tabla por={8} filas={asigs} clave={(a) => a.id} vacio="Sin historial" cols={[
        ['Puesto', (a) => pst.get(a.puesto) || a.puesto],
        ['Donde trabajo', (a) => (a.oficina_id ? (ofi.get(a.oficina_id) || { nombre: '(oficina eliminada)' }).nombre + (ofi.get(a.oficina_id) && ofi.get(a.oficina_id).tipo === 'brigada' ? ' (brigada)' : '') : a.dep ? nombreDep(a.dep) : 'Nacional')],
        ['Desde', (a) => fechaCorta(a.desde)], ['Hasta', (a) => (a.hasta ? fechaCorta(a.hasta) : <Chip t="vigente" c={COL.verde} />)],
        ['Memorandum', (a) => {
          const m = memos.get(a.memorando_id);
          if (!m) return puedeMemo && a.vigente ? <button className="enlace" onClick={() => setSubir(a)}>subir memorandum</button> : <span className="mut">sin memorandum</span>;
          return <span>{m.nro || 's/n'} <Chip t={m.estado === 'vigente' ? 'vigente' : 'no vigente'} c={m.estado === 'vigente' ? COL.verde : COL.gris} />{m.archivo_ruta ? <button className="enlace" onClick={() => ver(m)}>ver archivo</button> : puedeMemo && a.vigente ? <button className="enlace" onClick={() => setSubir(a)}>adjuntar archivo</button> : <span className="mut"> sin archivo</span>}</span>;
        }],
      ]} />
      {subir && <SubirMemo persona={persona} asignacion={subir} onCerrar={() => setSubir(null)} onListo={onCambio} />}
    </>
  );
}

export function SubirMemo({ persona, asignacion, onCerrar, onListo }) {
  const [nro, setNro] = useState(''); const [fecha, setFecha] = useState(hoy()); const [file, setFile] = useState(null);
  const [ejecutar, ocupado] = useAccion();
  const guardar = async () => { const r = await ejecutar(() => subirMemorando({ personaId: persona.id, asignacion, nro, fecha, file }), 'Memorandum guardado'); if (r) { onListo && onListo(); onCerrar(); } };
  return (
    <Modal titulo={'Memorandum de ' + persona.nombre} onCerrar={onCerrar} ancho={520} pie={<><button className="sec" onClick={onCerrar}>Cancelar</button><button disabled={ocupado || (!file && !nro)} onClick={guardar}>Guardar</button></>}>
      <p className="sub">El memorandum anterior de esta persona queda como "no vigente" y se conserva en el historial.</p>
      <div className="form"><label>Numero<input value={nro} onChange={(e) => setNro(e.target.value)} placeholder="MEMO-120/2026" /></label><label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <label className="todo">Archivo (PDF, escaneo o Word)<input type="file" accept={TIPOS_ARCHIVO} onChange={(e) => setFile(e.target.files[0] || null)} /></label></div>
    </Modal>
  );
}

// Cambia a la persona de puesto u oficina y registra su memorandum.
export function Traslado({ persona, actual, onCerrar }) {
  const { base, sesion, oficinasVisibles } = useApp();
  const [puesto, setPuesto] = useState(actual ? actual.puesto : 'operador');
  const [oficinaId, setOficinaId] = useState(actual && actual.oficina_id ? String(actual.oficina_id) : '');
  const [dep, setDep] = useState(actual ? actual.dep || '' : '');
  const [desde, setDesde] = useState(hoy());
  const [nro, setNro] = useState(''); const [file, setFile] = useState(null);
  const [ejecutar, ocupado] = useAccion();
  const ofs = base.oficinas.filter((o) => sesion.rol === 'nacional' || o.dep === sesion.dep).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const guardar = async () => {
    const ok = await ejecutar(async () => {
      if (['operador', 'resp_oficina', 'oficial_operaciones', 'aux_operaciones'].includes(puesto) && !oficinaId) throw new Error('Elige la oficina o brigada');
      if (oficinaId && !puedeEnDep(sesion, 'personal.editar', (base.oficinas.find((o) => o.id === Number(oficinaId)) || {}).dep)) throw new Error('Esa oficina no es de tu departamento');
      await trasladar(persona.id, { puesto, oficinaId: oficinaId ? Number(oficinaId) : null, dep: dep || null, desde, cerrarId: actual ? actual.id : undefined, memo: { nro, file, fecha: desde } });
    }, 'Cambio registrado');
    if (ok) onCerrar();
  };
  return (
    <Modal titulo={'Cambiar puesto u oficina de ' + persona.nombre} onCerrar={onCerrar} ancho={560} pie={<><button className="sec" onClick={onCerrar}>Cancelar</button><button disabled={ocupado} onClick={guardar}>Registrar cambio</button></>}>
      <Aviso tipo="info">La asignacion actual queda cerrada en el historial y su memorandum pasa a "no vigente". Quedan guardados el nuevo puesto, la oficina y el memorandum nuevo.</Aviso>
      <div className="form">
        <label>Puesto<select value={puesto} onChange={(e) => setPuesto(e.target.value)}>{base.puestos.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}</select></label>
        <label>Oficina o brigada<select value={oficinaId} onChange={(e) => setOficinaId(e.target.value)}><option value="">(sin oficina)</option>{ofs.map((o) => <option key={o.id} value={o.id}>{o.nombre}{o.tipo === 'brigada' ? ' (brigada)' : ''}</option>)}</select></label>
        {!oficinaId && <label>Departamento<select value={dep} onChange={(e) => setDep(e.target.value)}><option value="">Nacional</option>{Object.entries(DEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
        <label>Vigente desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Memorandum Nro.<input value={nro} onChange={(e) => setNro(e.target.value)} placeholder="MEMO-120/2026" /></label>
        <label className="todo">Archivo del memorandum (opcional)<input type="file" accept={TIPOS_ARCHIVO} onChange={(e) => setFile(e.target.files[0] || null)} /></label>
      </div>
    </Modal>
  );
}
