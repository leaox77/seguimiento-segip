import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useParams, guardar, restablecer, metaDeOficina, calcMeta, resumenRegla, emiteDoc } from '../lib/parametros';
import { getOficinas, getOperadores } from '../lib/datos';
import { Icon, Select, Modal, Pag, useToast } from '../components/ui';

const DOCS = [['ci', 'CI'], ['cie', 'CIE'], ['lc', 'LC']];
const DOCNOM = { total: 'Todos los documentos', ci: 'CI', cie: 'CIE', lc: 'LC' };
const MEDIDAS = { cantidad: 'Cantidad emitida', porcentaje_meta: '% de la meta', promedio_operador: 'Promedio por operador y día' };
const PERIODOS = { ultimo_dia: 'Último día', mes: 'Mes del último día', anio: 'Año del último día' };
const MODOS = { heredar: 'Heredar del nivel superior', operador: 'Por operador (valor × operadores)', fija: 'Fija por oficina (valor diario)' };
const num = v => (v === '' || v == null ? 0 : Number(v));
const Si = ({ v }) => (v ? <span className="tag Aceptado">Sí</span> : <span className="tag">No</span>);

function Acciones({ onClick, texto = 'Editar' }) {
  return <button className="btn sec" style={{ padding: '5px 12px' }} onClick={onClick}><Icon n="file" s={14} />{texto}</button>;
}

function ModalIndicador({ ind, onClose }) {
  const toast = useToast(); const nuevo = !ind;
  const [d, setD] = useState(ind ? { ...ind, objetivo: ind.objetivo == null ? '' : ind.objetivo } : { id: '', nombre: '', descripcion: '', documento: 'total', medida: 'cantidad', periodo: 'ultimo_dia', alto: 100, medio: 60, objetivo: '', visible: true, sistema: false });
  const [err, setErr] = useState(''); const [borrar, setBorrar] = useState(false);
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const ok = () => {
    if (!d.nombre.trim()) return setErr('Escribe un nombre para el indicador.');
    if (num(d.medio) > num(d.alto)) return setErr('El umbral Medio no puede ser mayor que el Alto.');
    const f = { ...d, nombre: d.nombre.trim(), alto: num(d.alto), medio: num(d.medio), objetivo: d.objetivo === '' ? null : num(d.objetivo) };
    guardar(P => { if (nuevo) { f.id = 'ind_' + Date.now(); P.indicadores.push(f); } else { const i = P.indicadores.findIndex(x => x.id === f.id); P.indicadores[i] = f; } });
    toast.ok(nuevo ? 'Indicador creado' : 'Indicador actualizado'); onClose();
  };
  const eliminar = () => { guardar(P => { P.indicadores = P.indicadores.filter(x => x.id !== d.id); }); toast.ok('Indicador eliminado'); onClose(); };
  const conObj = d.medida !== 'porcentaje_meta';
  return (
    <Modal titulo={nuevo ? 'Nuevo indicador' : 'Editar indicador'} sub={d.sistema ? 'Indicador del sistema: sus umbrales definen Alto / Medio / Bajo en todas las pantallas.' : 'Define qué se mide, en qué periodo y cuándo se considera Alto, Medio o Bajo.'} onClose={onClose} ancho={620}
      pie={borrar ? <><span className="err" style={{ marginRight: 'auto' }}>¿Eliminar este indicador?</span><button className="btn sec" onClick={() => setBorrar(false)}>No</button><button className="btn peligro" onClick={eliminar}>Sí, eliminar</button></>
        : <>{!nuevo && !d.sistema && <button className="btn sec" style={{ marginRight: 'auto', color: 'var(--mal)' }} onClick={() => setBorrar(true)}>Eliminar</button>}<button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={ok}>Guardar cambios</button></>}>
      <div className="form">
        <label>Nombre<input value={d.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Ej.: Licencias por operador" /></label>
        <label>Descripción<textarea rows={2} value={d.descripcion} onChange={e => set('descripcion', e.target.value)} /></label>
        <div className="grid2">
          <label>Documento<Select value={d.documento} onChange={e => set('documento', e.target.value)}>{Object.entries(DOCNOM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
          <label>Cómo se mide<Select value={d.medida} onChange={e => set('medida', e.target.value)}>{Object.entries(MEDIDAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
          <label>Periodo<Select value={d.periodo} onChange={e => set('periodo', e.target.value)}>{Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
          {conObj && <label>Objetivo (opcional)<input type="number" value={d.objetivo} onChange={e => set('objetivo', e.target.value)} placeholder="Valor esperado" /></label>}
          <label>Umbral Alto (% desde)<input type="number" value={d.alto} onChange={e => set('alto', e.target.value)} /></label>
          <label>Umbral Medio (% desde)<input type="number" value={d.medio} onChange={e => set('medio', e.target.value)} /></label>
        </div>
        <label className="chk"><input type="checkbox" checked={d.visible} onChange={e => set('visible', e.target.checked)} />Mostrar este indicador en el Panel nacional</label>
        <div className="prev">{conObj ? 'Con objetivo, el semáforo compara el valor contra ese objetivo.' : 'El semáforo compara el porcentaje contra los umbrales.'} Alto desde {num(d.alto)}%, Medio desde {num(d.medio)}%, por debajo es Bajo.</div>
        {err && <p className="err">{err}</p>}
      </div>
    </Modal>
  );
}

function ModalMeta({ titulo, sub, cfg, permitirHeredar, onGuardar, onClose }) {
  const [d, setD] = useState({ modo: (cfg && cfg.modo) || (permitirHeredar ? 'heredar' : 'operador'), base: cfg && cfg.base != null ? cfg.base : 60, porcentaje: cfg && cfg.porcentaje != null ? cfg.porcentaje : 100, extra: cfg && cfg.extra != null ? cfg.extra : 0 });
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const heredar = d.modo === 'heredar';
  const modos = permitirHeredar ? MODOS : { operador: MODOS.operador, fija: MODOS.fija };
  return (
    <Modal titulo={titulo} sub={sub} onClose={onClose} ancho={560}
      pie={<><button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={() => onGuardar({ modo: d.modo, base: num(d.base), porcentaje: num(d.porcentaje), extra: num(d.extra) })}>Guardar cambios</button></>}>
      <div className="form">
        <label>Cómo se calcula la meta<Select value={d.modo} onChange={e => set('modo', e.target.value)}>{Object.entries(modos).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        {!heredar && <>
          <div className="grid2">
            <label>{d.modo === 'fija' ? 'Meta diaria de la oficina' : 'Meta por operador y día'}<input type="number" step="0.1" value={d.base} onChange={e => set('base', e.target.value)} /></label>
            <label>Porcentaje aplicado (%)<input type="number" step="1" value={d.porcentaje} onChange={e => set('porcentaje', e.target.value)} /></label>
          </div>
          <label>Ajuste adicional (se suma a la meta diaria)<input type="number" step="0.1" value={d.extra} onChange={e => set('extra', e.target.value)} /></label>
          <div className="prev"><b>Fórmula:</b> {d.modo === 'fija' ? 'meta = valor' : 'meta = valor × operadores'} × {num(d.porcentaje)}% + {num(d.extra)}<br />
            {[1, 5, 10].map(n => <span key={n} style={{ marginRight: 14 }}>{n} operador{n > 1 ? 'es' : ''}: <b>{calcMeta(d, n)}</b></span>)}</div>
        </>}
        {heredar && <div className="prev">Se usará la regla del nivel superior (tipo de oficina o regla general).</div>}
      </div>
    </Modal>
  );
}

function ModalTipo({ tipo, enUso, onClose }) {
  const toast = useToast(); const nuevo = !tipo;
  const [d, setD] = useState(tipo ? { ...tipo, maxOp: tipo.maxOp == null ? '' : tipo.maxOp } : { id: '', descripcion: '', minOp: 1, maxOp: '' });
  const [err, setErr] = useState(''); const [borrar, setBorrar] = useState(false);
  const P = useParams();
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const ok = () => {
    const nombre = d.id.trim();
    if (!nombre) return setErr('Escribe el nombre del tipo.');
    if (nuevo && P.tipos.find(t => t.id.toLowerCase() === nombre.toLowerCase())) return setErr('Ya existe un tipo con ese nombre.');
    const f = { id: nombre, descripcion: d.descripcion, minOp: num(d.minOp), maxOp: d.maxOp === '' ? null : num(d.maxOp) };
    guardar(Q => { if (nuevo) Q.tipos.push(f); else Q.tipos[Q.tipos.findIndex(t => t.id === f.id)] = f; });
    toast.ok(nuevo ? 'Tipo de oficina creado' : 'Tipo de oficina actualizado'); onClose();
  };
  const eliminar = () => { guardar(Q => { Q.tipos = Q.tipos.filter(t => t.id !== d.id); delete Q.metasTipo[d.id]; }); toast.ok('Tipo eliminado'); onClose(); };
  return (
    <Modal titulo={nuevo ? 'Nuevo tipo de oficina' : 'Editar tipo: ' + d.id} sub="Describe qué define a este tipo de oficina. El nombre no se puede cambiar una vez creado." onClose={onClose}
      pie={borrar ? <><span className="err" style={{ marginRight: 'auto' }}>¿Eliminar este tipo?</span><button className="btn sec" onClick={() => setBorrar(false)}>No</button><button className="btn peligro" onClick={eliminar}>Sí, eliminar</button></>
        : <>{!nuevo && enUso === 0 && <button className="btn sec" style={{ marginRight: 'auto', color: 'var(--mal)' }} onClick={() => setBorrar(true)}>Eliminar</button>}<button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={ok}>Guardar cambios</button></>}>
      <div className="form">
        {nuevo && <label>Nombre<input value={d.id} onChange={e => set('id', e.target.value)} placeholder="Ej.: Mediana" /></label>}
        <label>¿Qué define a este tipo?<textarea rows={3} value={d.descripcion} onChange={e => set('descripcion', e.target.value)} /></label>
        <div className="grid2">
          <label>Operadores desde<input type="number" value={d.minOp} onChange={e => set('minOp', e.target.value)} /></label>
          <label>Operadores hasta (vacío = sin tope)<input type="number" value={d.maxOp} onChange={e => set('maxOp', e.target.value)} /></label>
        </div>
        {!nuevo && enUso > 0 && <div className="prev">{enUso} oficina(s) usan este tipo, por eso no se puede eliminar.</div>}
        {err && <p className="err">{err}</p>}
      </div>
    </Modal>
  );
}

function ModalEmision({ alcance, item, onClose }) {
  const toast = useToast(); const esOf = alcance === 'oficinas';
  const P = useParams(); const E = esOf ? P.emision.oficinas[item.id] || {} : P.emision.operadores[item.id] || {};
  const [d, setD] = useState(() => { const o = {}; DOCS.forEach(([k]) => { o[k] = esOf ? (E[k] === undefined ? true : E[k]) : (E[k] === undefined ? 'heredar' : E[k] ? 'si' : 'no'); }); return o; });
  const ok = () => {
    guardar(Q => {
      if (esOf) { Q.emision.oficinas[item.id] = { ...d }; } else {
        const o = {}; DOCS.forEach(([k]) => { if (d[k] !== 'heredar') o[k] = d[k] === 'si'; });
        if (Object.keys(o).length) Q.emision.operadores[item.id] = o; else delete Q.emision.operadores[item.id];
      }
    });
    toast.ok('Emisión actualizada para ' + item.nombre); onClose();
  };
  return (
    <Modal titulo={'Quién emite: ' + item.nombre} sub={esOf ? 'Marca qué documentos se emiten en esta oficina.' : 'Por defecto el operador sigue a su oficina. Cambia solo si es una excepción.'} onClose={onClose}
      pie={<><button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn" onClick={ok}>Guardar cambios</button></>}>
      <div className="form">
        {DOCS.map(([k, n]) => esOf
          ? <label key={k} className="chk"><input type="checkbox" checked={d[k]} onChange={e => setD(x => ({ ...x, [k]: e.target.checked }))} />Emite {n === 'CIE' ? 'CIE (cédula de identidad de extranjero)' : n === 'CI' ? 'CI (cédula de identidad)' : 'LC (licencias de conducir)'}</label>
          : <label key={k}>{n}<Select value={d[k]} onChange={e => setD(x => ({ ...x, [k]: e.target.value }))}><option value="heredar">Igual que su oficina</option><option value="si">Sí emite</option><option value="no">No emite</option></Select></label>)}
      </div>
    </Modal>
  );
}

function Confirmar({ onSi, onClose }) {
  return (
    <Modal titulo="Restablecer parámetros" sub="Se perderán todos los cambios y volverán los valores iniciales (meta general, tipos, indicadores y emisión)." onClose={onClose} ancho={460}
      pie={<><button className="btn sec" onClick={onClose}>Cancelar</button><button className="btn peligro" onClick={onSi}>Restablecer todo</button></>}><p className="mut">Esta acción no se puede deshacer.</p></Modal>
  );
}

export default function Parametros() {
  const { rol } = useAuth(); const toast = useToast();
  const P = useParams();
  const [tab, setTab] = useState('indicadores');
  const [modal, setModal] = useState(null);
  const [q, setQ] = useState(''); const [alc, setAlc] = useState('oficinas');
  const cerrar = () => setModal(null);
  if (rol !== 'admin') return <div className="card"><h2>Acceso restringido</h2><p className="mut">Solo el administrador puede modificar los parámetros del sistema.</p></div>;
  const ofs = getOficinas(); const ops = getOperadores();
  const nOps = id => ops.filter(o => o.oficinaId === id).length;
  const nomOf = {}; ofs.forEach(o => { nomOf[o.id] = o.nombre; });
  const filtra = l => l.filter(x => !q || x.nombre.toLowerCase().includes(q.toLowerCase()));
  const TABS = [['indicadores', 'Indicadores'], ['metas', 'Metas'], ['tipos', 'Tipos de oficina'], ['emision', 'Quién emite']];
  const guardarMeta = (fn, msg) => c => { guardar(fn(c)); toast.ok(msg); cerrar(); };
  return (
    <div>
      <h1>Parámetros</h1>
      <p className="sub">Configura cómo mide el sistema. Los datos se ven en tablas y solo se cambian dentro de una ventana, para evitar errores. Solo el administrador puede hacerlo.</p>
      <div className="fila-bar">
        <div className="tabs" style={{ margin: 0 }}>{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setQ(''); }}>{n}</button>)}</div>
        <span className="grow" />
        <button className="btn sec" onClick={() => setModal({ t: 'reset' })}>Restablecer valores</button>
      </div>

      {tab === 'indicadores' && <div className="card">
        <div className="fila-bar"><h3 style={{ margin: 0 }}>Indicadores</h3><span className="grow" /><button className="btn" onClick={() => setModal({ t: 'ind', ind: null })}><Icon n="check" s={15} />Nuevo indicador</button></div>
        <Pag><table><thead><tr><th>Indicador</th><th>Documento</th><th>Medida</th><th>Periodo</th><th>Alto / Medio</th><th>En el Panel</th><th /></tr></thead>
          <tbody>{P.indicadores.map(i => <tr key={i.id}><td><b>{i.nombre}</b>{i.sistema && <span className="tag Pendiente" style={{ marginLeft: 8 }}>Sistema</span>}<div className="mut" style={{ margin: 0 }}>{i.descripcion}</div></td><td>{DOCNOM[i.documento]}</td><td>{MEDIDAS[i.medida]}</td><td>{PERIODOS[i.periodo]}</td><td>{i.alto}% / {i.medio}%</td><td><Si v={i.visible} /></td><td className="acc"><Acciones onClick={() => setModal({ t: 'ind', ind: i })} /></td></tr>)}</tbody></table></Pag>
      </div>}

      {tab === 'metas' && <>
        <div className="card">
          <div className="fila-bar"><div><h3 style={{ margin: 0 }}>Meta general</h3><p className="mut" style={{ margin: 0 }}>Se usa cuando ni la oficina ni su tipo tienen una regla propia.</p></div><span className="grow" /><b>{resumenRegla(P.metaGlobal)}</b><Acciones onClick={() => setModal({ t: 'metaG' })} /></div>
        </div>
        <div className="card">
          <h3>Meta por tipo de oficina</h3>
          <table><thead><tr><th>Tipo</th><th>Regla</th><th>Oficinas</th><th /></tr></thead>
            <tbody>{P.tipos.map(t => <tr key={t.id}><td><b>{t.id}</b></td><td>{resumenRegla(P.metasTipo[t.id])}</td><td>{ofs.filter(o => o.tipo === t.id).length}</td><td className="acc"><Acciones onClick={() => setModal({ t: 'metaT', tipo: t })} /></td></tr>)}</tbody></table>
        </div>
        <div className="card">
          <div className="fila-bar"><h3 style={{ margin: 0 }}>Meta por oficina</h3><span className="grow" /><input placeholder="Buscar oficina" value={q} onChange={e => setQ(e.target.value)} /></div>
          <Pag><table><thead><tr><th>Oficina</th><th>Tipo</th><th>Operadores</th><th>Regla vigente</th><th>Meta diaria</th><th /></tr></thead>
            <tbody>{filtra(ofs).map(o => { const m = metaDeOficina(o, nOps(o.id)); return <tr key={o.id}><td><b>{o.nombre}</b></td><td>{o.tipo || '-'}</td><td>{nOps(o.id)}</td><td>{m.origen}: {resumenRegla(m.cfg)}</td><td><b>{m.meta}</b></td><td className="acc"><Acciones onClick={() => setModal({ t: 'metaO', of: o })} /></td></tr>; })}</tbody></table></Pag>
        </div>
      </>}

      {tab === 'tipos' && <div className="card">
        <div className="fila-bar"><h3 style={{ margin: 0 }}>Tipos de oficina</h3><span className="grow" /><button className="btn" onClick={() => setModal({ t: 'tipo', tipo: null })}><Icon n="check" s={15} />Nuevo tipo</button></div>
        <table><thead><tr><th>Tipo</th><th>Qué lo define</th><th>Operadores</th><th>Oficinas</th><th /></tr></thead>
          <tbody>{P.tipos.map(t => <tr key={t.id}><td><b>{t.id}</b></td><td>{t.descripcion || '-'}</td><td>{t.minOp}{t.maxOp == null ? ' o más' : ' a ' + t.maxOp}</td><td>{ofs.filter(o => o.tipo === t.id).length}</td><td className="acc"><Acciones onClick={() => setModal({ t: 'tipo', tipo: t })} /></td></tr>)}</tbody></table>
      </div>}

      {tab === 'emision' && <div className="card">
        <div className="fila-bar"><div className="tabs" style={{ margin: 0 }}><button className={alc === 'oficinas' ? 'on' : ''} onClick={() => setAlc('oficinas')}>Oficinas</button><button className={alc === 'operadores' ? 'on' : ''} onClick={() => setAlc('operadores')}>Operadores</button></div><span className="grow" /><input placeholder="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} /></div>
        {alc === 'oficinas'
          ? <Pag><table><thead><tr><th>Oficina</th><th>Departamento</th>{DOCS.map(([k, n]) => <th key={k}>{n}</th>)}<th /></tr></thead>
            <tbody>{filtra(ofs).map(o => <tr key={o.id}><td><b>{o.nombre}</b></td><td>{o.departamento}</td>{DOCS.map(([k]) => <td key={k}><Si v={emiteDoc(o.id, null, k)} /></td>)}<td className="acc"><Acciones onClick={() => setModal({ t: 'emi', alc: 'oficinas', item: o })} /></td></tr>)}</tbody></table></Pag>
          : <Pag><table><thead><tr><th>Operador</th><th>Oficina</th>{DOCS.map(([k, n]) => <th key={k}>{n}</th>)}<th /></tr></thead>
            <tbody>{filtra(ops).map(o => <tr key={o.id}><td><b>{o.nombre}</b></td><td>{nomOf[o.oficinaId] || '-'}</td>{DOCS.map(([k]) => <td key={k}><Si v={emiteDoc(o.oficinaId, o.id, k)} /></td>)}<td className="acc"><Acciones onClick={() => setModal({ t: 'emi', alc: 'operadores', item: o })} /></td></tr>)}</tbody></table></Pag>}
      </div>}

      {modal && modal.t === 'ind' && <ModalIndicador ind={modal.ind} onClose={cerrar} />}
      {modal && modal.t === 'tipo' && <ModalTipo tipo={modal.tipo} enUso={modal.tipo ? ofs.filter(o => o.tipo === modal.tipo.id).length : 0} onClose={cerrar} />}
      {modal && modal.t === 'emi' && <ModalEmision alcance={modal.alc} item={modal.item} onClose={cerrar} />}
      {modal && modal.t === 'reset' && <Confirmar onClose={cerrar} onSi={() => { restablecer(); toast.ok('Parámetros restablecidos'); cerrar(); }} />}
      {modal && modal.t === 'metaG' && <ModalMeta titulo="Meta general" sub="Regla base para todas las oficinas sin regla propia." cfg={P.metaGlobal} permitirHeredar={false} onClose={cerrar} onGuardar={guardarMeta(c => Q => { Q.metaGlobal = c; }, 'Meta general actualizada')} />}
      {modal && modal.t === 'metaT' && <ModalMeta titulo={'Meta del tipo ' + modal.tipo.id} sub="Aplica a todas las oficinas de este tipo que no tengan regla propia." cfg={P.metasTipo[modal.tipo.id]} permitirHeredar onClose={cerrar} onGuardar={guardarMeta(c => Q => { Q.metasTipo[modal.tipo.id] = c; }, 'Meta del tipo actualizada')} />}
      {modal && modal.t === 'metaO' && <ModalMeta titulo={'Meta de ' + modal.of.nombre} sub={'Tipo: ' + (modal.of.tipo || 'sin clasificar') + ' · ' + nOps(modal.of.id) + ' operadores'} cfg={P.metasOficina[modal.of.id]} permitirHeredar onClose={cerrar} onGuardar={guardarMeta(c => Q => { Q.metasOficina[modal.of.id] = c; }, 'Meta de la oficina actualizada')} />}
    </div>
  );
}
