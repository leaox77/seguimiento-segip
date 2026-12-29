// Ventana unica para crear o editar una oficina: nada cambia hasta presionar Guardar.
import { useState } from 'react';
import { guardarOficina, direccionVigente, TIPOS } from './store';
import { DEPTOS } from './catalogo';
import { Modal } from './ui';

export default function EditarOficina({ oficina, depFijo, por, onCerrar }) {
  const o = oficina || {};
  const [d, setD] = useState({ nombre: o.nombre || '', dep: o.dep || depFijo || 'LP', pais: o.pais || '', direccion: oficina ? direccionVigente(o) : '', lat: o.lat ?? '', lng: o.lng ?? '', habilitados: o.habilitados || ['LC', 'CI'] });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const guardar = () => { const e = guardarOficina(o.id, { ...d, por }); if (e) setErr(e); else onCerrar(true); };
  return (
    <Modal abierto titulo={oficina ? 'Editar ' + o.nombre : 'Nueva oficina'} onCerrar={() => onCerrar(false)} pie={<><button className="btn sec" onClick={() => onCerrar(false)}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></>}>
      <div className="ops-form">
        <label className="ancho">Nombre<input value={d.nombre} onChange={set('nombre')} /></label>
        <label>Departamento<select value={d.dep} disabled={!!depFijo} onChange={set('dep')}>{Object.entries(DEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {d.dep === 'EXT' && <label>Pais<input value={d.pais} onChange={set('pais')} /></label>}
        <label className="ancho">Direccion (la anterior queda en el historico)<input value={d.direccion} onChange={set('direccion')} /></label>
        <label>Latitud<input value={d.lat} onChange={set('lat')} placeholder="-16.5" /></label>
        <label>Longitud<input value={d.lng} onChange={set('lng')} placeholder="-68.1" /></label>
      </div>
      <p><b>Habilitado para registrar</b></p>
      {Object.entries(TIPOS).map(([k, t]) => <label key={k} style={{ display: 'inline-flex', gap: 6, marginRight: 14 }}><input type="checkbox" style={{ width: 'auto' }} checked={d.habilitados.includes(k)} onChange={(e) => setD({ ...d, habilitados: e.target.checked ? [...d.habilitados, k] : d.habilitados.filter((x) => x !== k) })} />{t.nombre}</label>)}
      {err && <p className="ops-msg err">{err}</p>}
    </Modal>
  );
}
