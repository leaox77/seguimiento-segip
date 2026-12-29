import { useState } from 'react';
import { brigadas, nuevaBrigada, comisionar, cerrarBrigada, comisionadosDe, nombreDe, oficina, editarBrigada, hoy, sumarDias, agregarProduccion, puede, tiposDe, asignacionesVigentes, st } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import { useOps, useActor, conActor, Modal, Chip, COL, Desplegable, Tabla, Mensaje, useMensaje, Encabezado } from '../operaciones/ui';

function Brigadas() {
  useOps();
  const { pf } = useActor();
  const [f, setF] = useState({ nombre: '', dep: '', lugar: '', lat: '', lng: '', desde: hoy(), hasta: sumarDias(hoy(), 3), operadores: [] });
  const [nueva, setNueva] = useState(false);
  const [com2, setCom2] = useState(null);
  const [cerrarB, setCerrarB] = useState(null);
  const [ed, setEd] = useState(null);
  const [agregar, setAgregar] = useState({});
  const [m, avisar] = useMensaje();
  if (!pf) return null;
  const gestiona = puede(pf, 'brigadas');
  const deps = pf.nacional ? Object.keys(DEPTOS) : [pf.dep].filter(Boolean);
  const dep = f.dep || deps[0] || '';
  const lista = brigadas().filter((b) => pf.nacional || b.dep === pf.dep || comisionadosDe(b.id).some((c) => c.personaId === pf.persona.id || pf.oficinaIds.includes(c.oficinaId))).sort((a, b) => b.desde.localeCompare(a.desde));
  const opsDep = (d, fecha) => asignacionesVigentes(fecha).filter((a) => a.puesto === 'operador' && a.dep === d);
  const tipos = tiposDe(pf);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div>
      <Encabezado t="Brigadas" sub="Un operador puede salir de su oficina por unos dias para atender una brigada. Su produccion de esos dias queda a su nombre con origen BRIGADA y su oficina lo ve como comisionado." />
      {gestiona && <button className="btn" onClick={() => setNueva(true)}>Nueva brigada</button>}
      <Modal abierto={nueva} titulo="Nueva brigada" onCerrar={() => setNueva(false)} pie={<><button className="btn sec" onClick={() => setNueva(false)}>Cancelar</button><button className="btn" onClick={() => { const e = nuevaBrigada({ ...f, dep }); avisar(e, 'Brigada creada y operadores comisionados'); if (!e) setNueva(false); }}>Crear brigada</button></>}>
        <div className="ops-form">
          <label>Nombre<input value={f.nombre} onChange={set('nombre')} /></label>
          <label>Departamento<select value={dep} onChange={(e) => setF({ ...f, dep: e.target.value, operadores: [] })}>{deps.map((d) => <option key={d} value={d}>{DEPTOS[d]}</option>)}</select></label>
          <label>Lugar<input value={f.lugar} onChange={set('lugar')} /></label>
          <label>Latitud<input value={f.lat} onChange={set('lat')} placeholder="-16.5" /></label>
          <label>Longitud<input value={f.lng} onChange={set('lng')} placeholder="-68.1" /></label>
          <label>Desde<input type="date" value={f.desde} onChange={set('desde')} /></label>
          <label>Hasta<input type="date" value={f.hasta} onChange={set('hasta')} /></label>
          <label className="ancho">Operadores que salen de su oficina (Ctrl para elegir varios)<select multiple size={8} value={f.operadores.map(String)} onChange={(e) => setF({ ...f, operadores: [...e.target.selectedOptions].map((o) => Number(o.value)) })}>{opsDep(dep, f.desde).map((a) => <option key={a.id} value={a.personaId}>{nombreDe(a.personaId)} - {oficina(a.oficinaId).nombre}</option>)}</select></label>
        </div>
        <Mensaje m={m} />
      </Modal>
      {!lista.length && <p className="ops-mut">No hay brigadas en tu alcance.</p>}
      {lista.map((b) => {
        const com = comisionadosDe(b.id);
        const prod = agregarProduccion({ desde: b.desde, hasta: b.hasta, agrupar: 'operador', origen: 'BRIGADA' }).filter((x) => com.some((c) => c.personaId === x.clave));
        const total = prod.reduce((s, x) => s + x.total, 0);
        const activa = b.estado === 'Activa' && b.hasta >= hoy();
        return (
          <Desplegable key={b.id} titulo={b.nombre} acento={activa ? COL.naranja : COL.gris} resumen={DEPTOS[b.dep] + ' - ' + b.desde + ' a ' + b.hasta + ' - ' + com.length + ' operadores - ' + total + ' emitidos'} inicial={activa}>
            <p>{b.lugar} <Chip t={activa ? 'Activa' : 'Cerrada'} c={activa ? COL.verde : COL.gris} /></p>
            <Tabla filas={com} clave={(c) => c.id} cols={[['Operador', (c) => nombreDe(c.personaId)], ['Sale de la oficina', (c) => oficina(c.oficinaId).nombre], ['Desde', (c) => c.desde], ['Hasta', (c) => c.hasta], ...tipos.map((t) => [t, (c) => (prod.find((x) => x.clave === c.personaId) || {})[t] || 0]), ['Total', (c) => <b>{(prod.find((x) => x.clave === c.personaId) || {}).total || 0}</b>]]} />
            {gestiona && <button className="btn chico sec" style={{ marginTop: 8 }} onClick={() => setEd({ ...b, lat: b.lat || '', lng: b.lng || '' })}>Editar brigada</button>}
            {gestiona && activa && <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn chico" onClick={() => setCom2({ b, op: '' })}>Comisionar operador</button>
              <button className="btn chico sec" onClick={() => setCerrarB(b)}>Cerrar brigada</button>
            </div>}
          </Desplegable>
        );
      })}
      <Modal abierto={!!com2} titulo={'Comisionar a ' + (com2 ? com2.b.nombre : '')} ancho={460} onCerrar={() => setCom2(null)} pie={<><button className="btn sec" onClick={() => setCom2(null)}>Cancelar</button><button className="btn" onClick={() => { const e = comisionar(com2.b.id, com2.op); avisar(e, 'Operador comisionado'); if (!e) setCom2(null); }}>Comisionar</button></>}>
        {com2 && <div className="ops-form"><label className="ancho">Operador<select value={com2.op} onChange={(e) => setCom2({ ...com2, op: e.target.value })}><option value="">Elige un operador</option>{opsDep(com2.b.dep, com2.b.desde).filter((a) => !comisionadosDe(com2.b.id).some((c) => c.personaId === a.personaId)).map((a) => <option key={a.id} value={a.personaId}>{nombreDe(a.personaId)} - {oficina(a.oficinaId).nombre}</option>)}</select></label></div>}
        <Mensaje m={m} />
      </Modal>
      <Modal abierto={!!cerrarB} titulo="Cerrar brigada" ancho={440} onCerrar={() => setCerrarB(null)} pie={<><button className="btn sec" onClick={() => setCerrarB(null)}>Cancelar</button><button className="btn peligro" onClick={() => { cerrarBrigada(cerrarB.id); setCerrarB(null); }}>Cerrar brigada</button></>}>
        {cerrarB && <p>Se cierra la brigada <b>{cerrarB.nombre}</b>: los operadores vuelven a su oficina y la produccion ya registrada se conserva.</p>}
      </Modal>
      <Modal abierto={!!ed} titulo="Editar brigada" onCerrar={() => setEd(null)} pie={<><button className="btn sec" onClick={() => setEd(null)}>Cancelar</button><button className="btn" onClick={() => { const e = editarBrigada(ed.id, ed); avisar(e, 'Brigada actualizada'); if (!e) setEd(null); }}>Guardar</button></>}>
        {ed && <div className="ops-form">{[['nombre', 'Nombre'], ['lugar', 'Lugar'], ['lat', 'Latitud'], ['lng', 'Longitud'], ['desde', 'Desde', 'date'], ['hasta', 'Hasta', 'date']].map(([k, t, tipo]) => <label key={k}>{t}<input type={tipo || 'text'} value={ed[k]} onChange={(e) => setEd({ ...ed, [k]: e.target.value })} /></label>)}</div>}
        <Mensaje m={m} />
      </Modal>
      <Mensaje m={m} />
      <p className="ops-mut">Total de brigadas registradas: {st().brigadas.length}.</p>
    </div>
  );
}
export default conActor(Brigadas, 'brigadas');
