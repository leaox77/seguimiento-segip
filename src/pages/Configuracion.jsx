import { useState } from 'react';
import { getParams, guardarParams, reiniciarDatos, TIPOS, PARAMS_BASE, puede } from '../operaciones/store';
import { useOps, useActor, conActor, Modal, Mensaje, useMensaje, Encabezado, Chip, COL } from '../operaciones/ui';

const ETQ = { metaOperador: 'Meta por operador y dia', umbralCumple: 'Cumple desde (%)', umbralParcial: 'Parcial desde (%)', umbralBajo: 'Bajo desde (%)', saturacion: 'Saturacion (usuarios por operador)', radioGeocercaM: 'Radio de la geocerca (m)' };

function ConfigOps() {
  useOps();
  const { pf } = useActor();
  const [p, setP] = useState(getParams());
  const [m, avisar] = useMensaje();
  const [abierto, setAbierto] = useState(false);
  const [borrar, setBorrar] = useState(false);
  if (!pf) return null;
  const edita = puede(pf, 'config');
  return (
    <div>
      <Encabezado t="Configuracion de operaciones" sub="Valores de ejemplo hasta tener los oficiales. Solo la Direccion Nacional de Operaciones puede cambiarlos, desde el boton Editar." />
      {!edita && <p className="ops-msg err">Tu puesto solo puede ver estos valores.</p>}
      {(() => { const v = getParams(); return (<>
        <div className="ops-card">
          <b>Tipos de documento</b>
          <div className="ops-vista">{Object.entries(TIPOS).map(([k, t]) => <div key={k}><b>{t.nombre}</b>{v.tiposActivos[k] ? 'Activo' : 'Apagado'} {v.enfasis === k && <Chip t="prioridad" c={COL.naranja} />}</div>)}</div>
        </div>
        <div className="ops-card">
          <b>Metas, umbrales y geocerca</b>
          <div className="ops-vista">{Object.keys(ETQ).map((k) => <div key={k}><b>{ETQ[k]}</b>{v[k]}</div>)}<div><b>Hora de entrada</b>{v.horaEntrada}</div><div><b>Alarma al iniciar cada corte</b>{v.alarmas ? 'Si' : 'No'}</div></div>
        </div>
      </>); })()}
      <Mensaje m={m} />
      {edita && <><button className="btn" onClick={() => { setP(getParams()); setAbierto(true); }}>Editar configuracion</button>{' '}
        <button className="btn peligro" onClick={() => setBorrar(true)}>Regenerar datos de prueba</button></>}
      <Modal abierto={abierto} titulo="Editar configuracion" onCerrar={() => setAbierto(false)} pie={<><button className="btn sec" onClick={() => setP({ ...PARAMS_BASE })}>Volver a los valores de ejemplo</button><button className="btn sec" onClick={() => setAbierto(false)}>Cancelar</button><button className="btn" onClick={() => { const e = guardarParams(p); avisar(e, 'Configuracion guardada'); if (!e) setAbierto(false); }}>Guardar</button></>}>
      <div className="ops-card">
        <b>Tipos de documento</b>
        <p className="ops-mut">Por ahora la prioridad es licencias; los demas se pueden apagar sin borrar datos.</p>
        {Object.entries(TIPOS).map(([k, t]) => <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '4px 0' }}>
          <input type="checkbox" checked={!!p.tiposActivos[k]} onChange={(e) => setP({ ...p, tiposActivos: { ...p.tiposActivos, [k]: e.target.checked } })} /> {t.nombre}
          <input type="radio" name="enf" checked={p.enfasis === k} onChange={() => setP({ ...p, enfasis: k })} /> <span className="ops-mut">prioridad</span>
          {p.enfasis === k && <Chip t="se muestra primero" c={COL.naranja} />}
        </label>)}
      </div>
      <div className="ops-card">
        <b>Metas, umbrales y geocerca</b>
        <div className="ops-form" style={{ marginTop: 8 }}>
          {Object.keys(ETQ).map((k) => <label key={k}>{ETQ[k]}<input type="number" value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></label>)}
          <label>Hora de entrada<input type="time" value={p.horaEntrada} onChange={(e) => setP({ ...p, horaEntrada: e.target.value })} /></label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={p.alarmas} onChange={(e) => setP({ ...p, alarmas: e.target.checked })} />Alarma al iniciar cada corte</label>
        </div>
      </div>
      </Modal>
      <Modal abierto={borrar} titulo="Regenerar datos de prueba" ancho={460} onCerrar={() => setBorrar(false)} pie={<><button className="btn sec" onClick={() => setBorrar(false)}>Cancelar</button><button className="btn peligro" onClick={() => { reiniciarDatos(); setP(getParams()); setBorrar(false); avisar(null, 'Datos de prueba regenerados'); }}>Borrar y regenerar</button></>}>
        <p>Se borran todos los datos de prueba del modulo de operaciones y se generan de nuevo.</p>
      </Modal>
    </div>
  );
}
export default conActor(ConfigOps, 'config');
