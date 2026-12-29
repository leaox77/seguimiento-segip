import { useState } from 'react';
import { getOficinas, getOperadores, editarOficina, editarOperador, fusionarOficina } from '../lib/datos';
import { useParams } from '../lib/parametros';
import { Icon, Select, Modal, Pag, useToast } from '../components/ui';

const DEPS = ['LA PAZ', 'COCHABAMBA', 'SANTA CRUZ', 'ORURO', 'POTOSI', 'CHUQUISACA', 'TARIJA', 'BENI', 'PANDO', 'EXTERIOR'];
const num = v => (v === '' || v == null ? null : Number(v));

function ModalOficina({ of, oficinas, onClose, onHecho }) {
  const toast = useToast(); const P = useParams();
  const tipos = [...new Set([...P.tipos.map(t => t.id), 'Sin clasificar', of.tipo].filter(Boolean))];
  const [d, setD] = useState({ nombre: of.nombre || '', departamento: of.departamento || '', tipo: of.tipo || '', fechaApertura: of.fechaApertura || '', lat: of.lat == null ? '' : of.lat, lng: of.lng == null ? '' : of.lng, validada: !of.porValidar });
  const [fus, setFus] = useState(''); const [conf, setConf] = useState(false); const [err, setErr] = useState('');
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const ok = () => {
    if (!d.nombre.trim()) return setErr('El nombre no puede estar vacío.');
    if (d.lat !== '' && (Number(d.lat) < -23 || Number(d.lat) > -9)) return setErr('La latitud debe estar entre -23 y -9 (Bolivia).');
    if (d.lng !== '' && (Number(d.lng) < -70 || Number(d.lng) > -57)) return setErr('La longitud debe estar entre -70 y -57 (Bolivia).');
    editarOficina(of.id, { nombre: d.nombre.trim().toUpperCase(), departamento: d.departamento, tipo: d.tipo, fechaApertura: d.fechaApertura || null, lat: num(d.lat), lng: num(d.lng), porValidar: !d.validada });
    toast.ok('Oficina actualizada'); onHecho(); onClose();
  };
  const fusionar = () => { fusionarOficina(of.id, Number(fus)); toast.ok('Oficina fusionada: sus operadores y su producción pasaron a la oficina elegida.'); onHecho(); onClose(); };
  const deps = [...new Set([...DEPS, of.departamento].filter(Boolean))];
  return (
    <Modal titulo={'Editar oficina'} sub={of.nombre} onClose={onClose} ancho={620}
      pie={<><button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={ok}>Guardar cambios</button></>}>
      <div className="form">
        <label>Nombre<input value={d.nombre} onChange={e => set('nombre', e.target.value)} /></label>
        <div className="grid2">
          <label>Departamento<Select value={d.departamento} onChange={e => set('departamento', e.target.value)}>{deps.map(x => <option key={x} value={x}>{x}</option>)}</Select></label>
          <label>Tipo de oficina<Select value={d.tipo} onChange={e => set('tipo', e.target.value)}><option value="">-</option>{tipos.map(x => <option key={x} value={x}>{x}</option>)}</Select></label>
          <label>Fecha de apertura<input type="date" value={d.fechaApertura} onChange={e => set('fechaApertura', e.target.value)} /></label>
          <span />
          <label>Latitud<input type="number" step="0.0001" value={d.lat} onChange={e => set('lat', e.target.value)} /></label>
          <label>Longitud<input type="number" step="0.0001" value={d.lng} onChange={e => set('lng', e.target.value)} /></label>
        </div>
        <label className="chk"><input type="checkbox" checked={d.validada} onChange={e => set('validada', e.target.checked)} />Oficina validada (los datos fueron revisados)</label>
        {err && <p className="err">{err}</p>}
        <div className="prev" style={{ borderStyle: 'solid', background: '#FFFAF3', borderColor: '#f3d3a8' }}>
          <b>Fusionar con otra oficina</b><p className="mut" style={{ margin: '4px 0 8px' }}>Úsalo si esta oficina es la misma que otra con distinto nombre. Sus operadores y su producción pasan a la oficina elegida.</p>
          <Select value={fus} onChange={e => { setFus(e.target.value); setConf(false); }} buscar><option value="">Elegir oficina destino</option>{oficinas.filter(x => x.id !== of.id).map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Select>
          {fus && !conf && <button className="btn sec" style={{ marginTop: 8 }} onClick={() => setConf(true)}>Fusionar...</button>}
          {fus && conf && <div className="fila" style={{ marginTop: 8 }}><span className="err" style={{ margin: 0 }}>¿Seguro? No se puede deshacer.</span><button className="btn peligro" onClick={fusionar}>Sí, fusionar</button><button className="btn sec" onClick={() => setConf(false)}>No</button></div>}
        </div>
      </div>
    </Modal>
  );
}

function ModalOperador({ op, oficinas, onClose, onHecho }) {
  const toast = useToast();
  const [d, setD] = useState({ nombre: op.nombre || '', oficinaId: String(op.oficinaId || ''), validado: !op.porValidar });
  const [err, setErr] = useState('');
  const ok = () => {
    if (!d.nombre.trim()) return setErr('El nombre no puede estar vacío.');
    editarOperador(op.id, { nombre: d.nombre.trim().toUpperCase(), oficinaId: Number(d.oficinaId), porValidar: !d.validado });
    toast.ok('Operador actualizado'); onHecho(); onClose();
  };
  return (
    <Modal titulo="Editar operador" sub={op.nombre} onClose={onClose}
      pie={<><button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={ok}>Guardar cambios</button></>}>
      <div className="form">
        <label>Nombre<input value={d.nombre} onChange={e => setD(x => ({ ...x, nombre: e.target.value }))} /></label>
        <label>Oficina<Select value={d.oficinaId} onChange={e => setD(x => ({ ...x, oficinaId: e.target.value }))} buscar>{oficinas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Select></label>
        <label className="chk"><input type="checkbox" checked={d.validado} onChange={e => setD(x => ({ ...x, validado: e.target.checked }))} />Operador validado</label>
        {err && <p className="err">{err}</p>}
      </div>
    </Modal>
  );
}

export default function Catalogo() {
  const [, forzar] = useState(0); const refrescar = () => forzar(v => v + 1);
  const toast = useToast();
  const [tab, setTab] = useState('oficinas'); const [soloPend, setSoloPend] = useState(true); const [q, setQ] = useState('');
  const [modal, setModal] = useState(null);
  const oficinas = getOficinas(); const operadores = getOperadores();
  const nomOf = {}; oficinas.forEach(o => { nomOf[o.id] = o.nombre; });
  const nOp = id => operadores.filter(o => o.oficinaId === id).length;
  const bus = x => !q || x.nombre.toLowerCase().includes(q.toLowerCase());
  const lista = oficinas.filter(o => (!soloPend || o.porValidar) && bus(o));
  const listaOp = operadores.filter(o => (!soloPend || o.porValidar) && bus(o));
  const pendO = oficinas.filter(o => o.porValidar).length; const pendOp = operadores.filter(o => o.porValidar).length;
  const cerrar = () => setModal(null);
  return (
    <div>
      <h1>Catálogo</h1>
      <p className="sub">Consulta las oficinas y operadores. Para corregir algo, abre el botón Editar: los cambios se hacen siempre en una ventana para evitar errores. </p>
      <div className="kpis"><div className="kpi"><div>Oficinas</div><b>{oficinas.length}</b></div><div className="kpi"><div>Oficinas por validar</div><b>{pendO}</b></div><div className="kpi"><div>Operadores</div><b>{operadores.length}</b></div><div className="kpi"><div>Operadores por validar</div><b>{pendOp}</b></div></div>
      <div className="card">
        <div className="fila-bar">
          <div className="tabs" style={{ margin: 0 }}><button className={tab === 'oficinas' ? 'on' : ''} onClick={() => setTab('oficinas')}>Oficinas</button><button className={tab === 'operadores' ? 'on' : ''} onClick={() => setTab('operadores')}>Operadores</button></div>
          <input placeholder="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} />
          <label className="chk" style={{ padding: '8px 12px' }}><input type="checkbox" checked={soloPend} onChange={e => setSoloPend(e.target.checked)} />Solo por validar</label>
          <span className="grow" />
          {tab === 'oficinas' && pendO > 0 && <button className="btn sec" onClick={() => { oficinas.filter(o => o.porValidar).forEach(o => editarOficina(o.id, { porValidar: false })); refrescar(); toast.ok('Todas las oficinas fueron validadas'); }}>Validar todas</button>}
        </div>
      </div>
      {tab === 'oficinas'
        ? <div className="card"><Pag><table><thead><tr><th>Nombre</th><th>Departamento</th><th>Tipo</th><th>Apertura</th><th>Coordenadas</th><th>Operadores</th><th>Estado</th><th /></tr></thead>
          <tbody>{lista.map(o => <tr key={o.id}><td><b>{o.nombre}</b></td><td>{o.departamento || '-'}</td><td>{o.tipo || '-'}</td><td>{o.fechaApertura || '-'}</td><td>{o.lat != null && o.lng != null ? Number(o.lat).toFixed(4) + ', ' + Number(o.lng).toFixed(4) : '-'}</td><td>{nOp(o.id)}</td><td>{o.porValidar ? <span className="tag Medio">Por validar</span> : <span className="tag Aceptado">Validada</span>}</td><td className="acc"><button className="btn sec" style={{ padding: '5px 12px' }} onClick={() => setModal({ t: 'of', of: o })}><Icon n="file" s={14} />Editar</button></td></tr>)}</tbody></table></Pag>
          {!lista.length && <p className="mut" style={{ marginTop: 12 }}>No hay oficinas con esos filtros.</p>}</div>
        : <div className="card"><Pag><table><thead><tr><th>Operador</th><th>Oficina</th><th>Estado</th><th /></tr></thead>
          <tbody>{listaOp.map(o => <tr key={o.id}><td><b>{o.nombre}</b></td><td>{nomOf[o.oficinaId] || '-'}</td><td>{o.porValidar ? <span className="tag Medio">Por validar</span> : <span className="tag Aceptado">Validado</span>}</td><td className="acc"><button className="btn sec" style={{ padding: '5px 12px' }} onClick={() => setModal({ t: 'op', op: o })}><Icon n="file" s={14} />Editar</button></td></tr>)}</tbody></table></Pag>
          {!listaOp.length && <p className="mut" style={{ marginTop: 12 }}>No hay operadores con esos filtros.</p>}</div>}
      {modal && modal.t === 'of' && <ModalOficina of={modal.of} oficinas={oficinas} onClose={cerrar} onHecho={refrescar} />}
      {modal && modal.t === 'op' && <ModalOperador op={modal.op} oficinas={oficinas} onClose={cerrar} onHecho={refrescar} />}
    </div>
  );
}
