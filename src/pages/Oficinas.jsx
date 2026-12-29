import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useAccion } from '../hooks.jsx';
import { guardarOficina, eliminarOficina } from '../lib/servicios.js';
import { indicadoresRed } from '../lib/calculos.js';
import { TIPOS_PROD, CLAVES_TIPOS, DEPTOS, HABILITADOS_BASE, HABILITADOS_EXT } from '../lib/catalogo.js';
import { puede, puedeEnDep } from '../lib/permisos.js';
import { plantilla } from '../lib/importador.js';
import { Encabezado, Chip, Kpi, Tabla, Tabs, Modal, Confirmar, Aviso, OpcionesDep, nombreDep, COL } from '../ui.jsx';
import { FiltroRed, useFiltro, aplicarFiltro, Mapa, Leyenda } from '../components.jsx';

const VACIA = { nombre: '', tipo: 'oficina', dep: 'LP', pais: '', direccion: '', lat: '', lng: '', principal: false, activa: true, habilitados: HABILITADOS_BASE };

export default function Oficinas({ soloBrigadas = false }) {
  const { base, sesion, oficinasVisibles } = useApp();
  const [f, setF] = useFiltro(soloBrigadas ? { tipo: 'brigada' } : {});
  const [vista, setVista] = useState('lista');
  const [edit, setEdit] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const [ejecutar] = useAccion();
  const lista = useMemo(() => aplicarFiltro(oficinasVisibles, f), [oficinasVisibles, f]);
  const red = indicadoresRed(oficinasVisibles);
  const nOps = useMemo(() => { const m = new Map(); base.asignaciones.filter((a) => a.vigente && a.puesto === 'operador').forEach((a) => m.set(a.oficina_id, (m.get(a.oficina_id) || 0) + 1)); return m; }, [base]);
  const edita = (o) => puedeEnDep(sesion, 'oficinas.editar', o ? o.dep : null);
  const nuevaPermitida = puede(sesion, 'oficinas.editar');
  const titulo = soloBrigadas ? 'Brigadas' : 'Oficinas';

  return (
    <div>
      <Encabezado t={titulo} sub="Oficinas y brigadas moviles de Bolivia y del exterior, con su ubicacion en el mapa.">
        {nuevaPermitida && <button onClick={() => setEdit({ ...VACIA, tipo: soloBrigadas ? 'brigada' : 'oficina', dep: sesion.rol === 'departamental' ? sesion.dep : 'LP' })}>{soloBrigadas ? 'Nueva brigada' : 'Nueva oficina o brigada'}</button>}
        {nuevaPermitida && <Link className="btn sec" to="/cargar">Cargar desde Excel</Link>}
        {nuevaPermitida && <button className="sec" onClick={() => plantilla('oficinas')}>Plantilla</button>}
      </Encabezado>
      <div className="kpis">
        <Kpi t="Oficinas en Bolivia" v={red.oficinasBolivia} c={COL.azul} />
        <Kpi t="Oficinas en el exterior" v={red.oficinasExterior} c={COL.verde} />
        <Kpi t="Brigadas en Bolivia" v={red.brigadasBolivia} c={COL.morado} />
        <Kpi t="Brigadas en el exterior" v={red.brigadasExterior} c={COL.morado} />
      </div>
      <FiltroRed f={f} set={setF} oficinas={oficinasVisibles} conOficina={false} conBuscar conTipo={!soloBrigadas} />
      <Tabs val={vista} set={setVista} op={[['lista', 'Lista', lista.length], ['mapa', 'Mapa']]} />
      {vista === 'mapa' ? (
        <div className="tarjeta"><Mapa oficinas={lista} onElegirOficina={(o) => (edita(o) ? setEdit(o) : null)} /><Leyenda />{lista.some((o) => o.lat == null) && <p className="mut">{lista.filter((o) => o.lat == null).length} no tienen ubicacion: editalas y marca el punto en el mapa.</p>}</div>
      ) : (
        <div className="tarjeta"><Tabla por={20} filas={lista} clave={(o) => o.id} onClic={(o) => setEdit(o)} vacio="No hay oficinas con ese filtro" cols={[
          ['Nombre', (o) => <b>{o.nombre}</b>], ['Tipo', (o) => (o.tipo === 'brigada' ? <Chip t="Brigada" c={COL.morado} /> : <Chip t="Oficina" c={COL.azul} />)],
          ['Departamento o pais', (o) => (o.dep === 'EXT' ? o.pais : nombreDep(o.dep))], ['Operadores', (o) => nOps.get(o.id) || 0, 'n'],
          ['Ubicacion', (o) => (o.lat != null ? <Chip t="en mapa" c={COL.verde} /> : <Chip t="sin ubicar" c={COL.naranja} />)], ['Estado', (o) => (o.activa ? '' : <Chip t="inactiva" c={COL.gris} />)],
        ]} /></div>
      )}
      {edit && <FormOficina inicial={edit} puedeEditar={edita(edit.id ? edit : null)} onCerrar={() => setEdit(null)} onBorrar={() => { setBorrar(edit); setEdit(null); }} sesion={sesion} />}
      {borrar && <Confirmar titulo="Eliminar" peligro si="Eliminar" texto={'Se elimina "' + borrar.nombre + '" y su produccion registrada. Si solo dejo de funcionar, mejor desactivala.'} onNo={() => setBorrar(null)} onSi={async () => { await ejecutar(() => eliminarOficina(borrar.id), 'Eliminada'); setBorrar(null); }} />}
    </div>
  );
}

export function FormOficina({ inicial, puedeEditar, onCerrar, onBorrar, sesion }) {
  const [o, setO] = useState({ ...inicial, lat: inicial.lat ?? '', lng: inicial.lng ?? '', pais: inicial.dep === 'EXT' ? inicial.pais : '' });
  const [ejecutar, ocupado] = useAccion();
  const set = (k, v) => setO((x) => ({ ...x, [k]: v }));
  const punto = o.lat !== '' && o.lng !== '' && !Number.isNaN(Number(o.lat)) ? { lat: Number(o.lat), lng: Number(o.lng) } : null;
  const alternar = (t) => set('habilitados', o.habilitados.includes(t) ? o.habilitados.filter((x) => x !== t) : [...o.habilitados, t]);
  const guardar = async () => { const r = await ejecutar(() => guardarOficina(o), 'Guardada'); if (r) onCerrar(); };
  const ro = !puedeEditar;
  return (
    <Modal titulo={inicial.id ? (ro ? 'Ficha de la oficina' : 'Editar oficina o brigada') : 'Nueva oficina o brigada'} onCerrar={onCerrar} ancho={760}
      pie={<>{inicial.id && !ro && <button className="peligro" style={{ marginRight: 'auto' }} onClick={onBorrar}>Eliminar</button>}<button className="sec" onClick={onCerrar}>{ro ? 'Cerrar' : 'Cancelar'}</button>{!ro && <button disabled={ocupado} onClick={guardar}>Guardar</button>}</>}>
      {ro && <Aviso tipo="info">Con tu puesto solo puedes ver esta ficha.</Aviso>}
      <div className="form">
        <label className="todo">Nombre<input disabled={ro} value={o.nombre} onChange={(e) => set('nombre', e.target.value)} /></label>
        <label>Tipo<select disabled={ro} value={o.tipo} onChange={(e) => set('tipo', e.target.value)}><option value="oficina">Oficina</option><option value="brigada">Brigada movil</option></select></label>
        <label>Departamento<select disabled={ro || (sesion.rol === 'departamental' && !inicial.id)} value={o.dep} onChange={(e) => { set('dep', e.target.value); if (!inicial.id) set('habilitados', e.target.value === 'EXT' ? HABILITADOS_EXT : HABILITADOS_BASE); }}><OpcionesDep />{sesion.rol === 'departamental' && <></>}</select></label>
        {o.dep === 'EXT' && <label>Pais<input disabled={ro} value={o.pais} onChange={(e) => set('pais', e.target.value)} /></label>}
        <label className="todo">Direccion<input disabled={ro} value={o.direccion || ''} onChange={(e) => set('direccion', e.target.value)} /></label>
        <label>Latitud<input disabled={ro} value={o.lat} onChange={(e) => set('lat', e.target.value)} placeholder="-16.5" /></label>
        <label>Longitud<input disabled={ro} value={o.lng} onChange={(e) => set('lng', e.target.value)} placeholder="-68.13" /></label>
        <label className="fila"><input disabled={ro} type="checkbox" checked={o.principal} onChange={(e) => set('principal', e.target.checked)} />Oficina principal</label>
        <label className="fila"><input disabled={ro} type="checkbox" checked={o.activa} onChange={(e) => set('activa', e.target.checked)} />Activa</label>
      </div>
      {!ro && <p className="mut" style={{ margin: '10px 0 4px' }}>Haz clic en el mapa para marcar la ubicacion exacta.</p>}
      <Mapa bajo oficinas={inicial.id ? [{ ...inicial, lat: null }] : []} punto={punto} onPunto={ro ? undefined : ({ lat, lng }) => { set('lat', lat); set('lng', lng); }} />
      <h3 style={{ marginTop: 14 }}>Produccion que sus operadores pueden declarar</h3>
      <div className="acciones">{CLAVES_TIPOS.map((t) => <label key={t} className="fila"><input disabled={ro} type="checkbox" checked={o.habilitados.includes(t)} onChange={() => alternar(t)} />{TIPOS_PROD[t].corto}</label>)}</div>
    </Modal>
  );
}
