import { useState } from 'react';
import { TIPOS, ESTADOS_PROD, tiposDe, getParams, hoy, sumarDias, produccionDe, enviarProduccion, revisarProduccion, subsanarProduccion, reporteDia, consolidar, registroVacio, totalReg, totalTipo, nombreDe, oficina, st, puede, operadoresDe, comisionDe } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import { useOps, useActor, conActor, Modal, Tabs, Chip, COL, Kpi, Desplegable, Tabla, Mensaje, useMensaje, Encabezado, descargarCSV } from '../operaciones/ui';
import ProduccionCero from '../operaciones/cero';

const colorEstado = { enviado: COL.azul, observado: COL.rojo, aprobado: COL.verde, consolidado: COL.morado };
const ETQ = { nuevo: 'Nuevo', renovado: 'Renovado', duplicado: 'Duplicado', ascenso: 'Ascenso', ci: 'Cedula digital', lc: 'Licencia digital', digital: 'Certificacion digital', datos: 'Certificacion de datos', primera: 'Primera vez', actualizacion: 'Actualizacion' };

function Cantidades({ v, set, tipos, enfasis, soloLectura }) {
  return (
    <div className="ops-grid2">
      {tipos.map((t) => (
        <div key={t} className={'ops-card' + (t === enfasis ? ' ops-enfasis' : '')}>
          <b>{TIPOS[t].nombre}</b> {t === enfasis && <Chip t="prioridad" c={COL.naranja} />} <span className="ops-mut">total {totalTipo(v, t)}</span>
          <div className="ops-form" style={{ marginTop: 8 }}>
            {TIPOS[t].campos.map((c) => <label key={c}>{ETQ[c]}<input type="number" min="0" disabled={soloLectura} value={v[t][c]} onChange={(e) => set({ ...v, [t]: { ...v[t], [c]: e.target.value } })} /></label>)}
          </div>
        </div>
      ))}
      <div className="ops-card">
        <b>Tramites que cambian el total</b>
        <div className="ops-form" style={{ marginTop: 8 }}>
          <label>Quedaron a medias (en proceso)<input type="number" min="0" disabled={soloLectura} value={v.enProceso} onChange={(e) => set({ ...v, enProceso: e.target.value })} /></label>
          <label>Cancelados<input type="number" min="0" disabled={soloLectura} value={v.cancelados} onChange={(e) => set({ ...v, cancelados: e.target.value })} /></label>
        </div>
      </div>
    </div>
  );
}

function Notas({ r }) {
  if (!r || (!r.notas.length && !r.cambios.length)) return null;
  return (
    <div className="ops-card">
      {r.notas.map((n, i) => <div key={'n' + i}><Chip t={n.por} c={COL.gris} /> {n.texto} <span className="ops-mut">{n.fecha}</span></div>)}
      {r.cambios.map((c, i) => <div key={'c' + i} className="ops-mut">Editado por {c.por} el {c.fecha} {c.hora}: total {c.antes} a {c.despues}{c.motivo ? ' (' + c.motivo + ')' : ''}</div>)}
    </div>
  );
}

function MiProduccion({ pf }) {
  const [fecha, setFecha] = useState(sumarDias(hoy(), -1));
  const [m, avisar] = useMensaje();
  const r = produccionDe(pf.persona.id, fecha);
  const [v, setV] = useState(null);
  const clave = fecha + (r ? r.id : 'n');
  const [k, setK] = useState(clave);
  if (k !== clave) { setK(clave); setV(null); }
  const base = v || (r ? JSON.parse(JSON.stringify(r)) : registroVacio());
  const mia = st().asignaciones.find((a) => a.puesto === 'operador' && a.personaId === pf.persona.id && a.desde <= fecha && (!a.hasta || a.hasta >= fecha));
  const hab = mia ? oficina(mia.oficinaId).habilitados : null;
  const tipos = tiposDe(pf).filter((t) => !hab || hab.includes(t));
  const p = getParams();
  const cerrado = r && r.estado === 'consolidado';
  const com = comisionDe(pf.persona.id, fecha);
  const enviar = () => { const e = enviarProduccion(pf.persona.id, fecha, base); avisar(e, r ? 'Correccion enviada al responsable' : 'Produccion enviada al responsable de oficina'); if (!e) setV(null); };
  const ult = st().produccion.filter((x) => x.personaId === pf.persona.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);
  return (
    <>
      <div className="ops-filtros">
        <label>Dia trabajado<input type="date" value={fecha} max={hoy()} min={sumarDias(hoy(), -30)} onChange={(e) => setFecha(e.target.value)} /></label>
        <div>{r ? <Chip t={ESTADOS_PROD[r.estado]} c={colorEstado[r.estado]} /> : <Chip t="Sin enviar" c={COL.gris} />} {com && <Chip t="Produccion en brigada" c={COL.naranja} />}</div>
        <div className="ops-mut">Meta de ejemplo: {p.metaOperador} por dia. Total actual: <b>{totalReg(base, tipos)}</b></div>
      </div>
      {r && r.estado === 'observado' && <div className="ops-msg err">Tu responsable pidio corregir: {r.notas[r.notas.length - 1]?.texto}</div>}
      <Cantidades v={base} set={setV} tipos={tipos} enfasis={p.enfasis} soloLectura={cerrado} />
      <Mensaje m={m} />
      {!cerrado ? <button className="btn" onClick={enviar}>{r ? 'Guardar correccion y reenviar' : 'Enviar produccion del dia'}</button> : <p className="ops-mut">Este dia ya esta en el reporte final. Si hay un error, el responsable de operaciones lo subsana.</p>}
      <Notas r={r} />
      <Desplegable titulo="Mis ultimos envios" resumen={ult.length + ' dias'}>
        <Tabla cols={[['Fecha', (x) => x.fecha], ['Total', (x) => totalReg(x, tipos)], ...tipos.map((t) => [t, (x) => totalTipo(x, t)]), ['Origen', (x) => x.origen], ['Estado', (x) => <Chip t={x.estado} c={colorEstado[x.estado]} />]]} filas={ult} />
      </Desplegable>
    </>
  );
}

function Revisar({ pf }) {
  const [fecha, setFecha] = useState(sumarDias(hoy(), -1));
  const [ofi, setOfi] = useState('');
  const [edit, setEdit] = useState(null);
  const [dev, setDev] = useState(null);
  const [m, avisar] = useMensaje();
  const tipos = tiposDe(pf);
  const ids = ofi ? [Number(ofi)] : pf.oficinaIds;
  const rep = reporteDia(ids, fecha);
  const nombreActor = pf.persona.nombre;
  const subsana = puede(pf, 'subsanarProduccion');
  const sinEnviar = ids.flatMap((id) => operadoresDe(id, fecha).map((p) => ({ p, o: oficina(id) }))).filter(({ p }) => !rep.regs.some((r) => r.personaId === p.id));
  return (
    <>
      <div className="ops-filtros">
        <label>Fecha<input type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></label>
        {pf.oficinaIds.length > 1 && <label>Oficina<select value={ofi} onChange={(e) => setOfi(e.target.value)}><option value="">Todas las mias ({pf.oficinaIds.length})</option>{pf.oficinaIds.map((id) => <option key={id} value={id}>{oficina(id).nombre}</option>)}</select></label>}
      </div>
      <div className="ops-kpis">
        <Kpi t="Operadores esperados" v={rep.esperados} />
        <Kpi t="Enviaron" v={rep.enviados} c={COL.azul} />
        <Kpi t="Por revisar" v={rep.pendientes} c={COL.naranja} />
        <Kpi t="Aprobados" v={rep.aprobados} c={COL.verde} />
      </div>
      <Mensaje m={m} />
      <Tabla por={20} clave={(r) => r.id} filas={rep.regs.sort((a, b) => a.estado.localeCompare(b.estado))} cols={[
        ['Operador', (r) => <>{nombreDe(r.personaId)}<div className="ops-mut">{oficina(r.oficinaId).nombre} {r.origen === 'BRIGADA' && <Chip t="brigada" c={COL.naranja} />}</div></>],
        ...tipos.map((t) => [t, (r) => <span title={Object.entries(r[t]).map(([c, n]) => ETQ[c] + ': ' + n).join(', ')}>{totalTipo(r, t)}</span>]),
        ['Total', (r) => <b>{totalReg(r, tipos)}</b>],
        ['A medias / cancel.', (r) => r.enProceso + ' / ' + r.cancelados],
        ['Estado', (r) => <><Chip t={r.estado} c={colorEstado[r.estado]} /><div className="ops-mut">{r.hora}{r.cambios.length ? ' - editado ' + r.cambios.length + ' vez' : ''}</div></>],
        ['Accion', (r) => r.estado === 'consolidado' && !subsana ? <span className="ops-mut">en reporte final</span> : <div style={{ display: 'grid', gap: 4, minWidth: 190 }}>
          {['enviado', 'observado'].includes(r.estado) && <button className="btn chico" onClick={() => avisar(revisarProduccion(r.id, 'aprobar', nombreActor), 'Aprobado')}>Aprobar</button>}
          {r.estado !== 'consolidado' && <button className="btn chico sec" onClick={() => setDev({ id: r.id, texto: '' })}>Devolver para corregir</button>}
          {subsana && <button className="btn chico sec" onClick={() => setEdit({ id: r.id, v: JSON.parse(JSON.stringify(r)), motivo: '' })}>Subsanar yo</button>}
        </div>],
      ]} vacio="Nadie envio produccion ese dia" />
      <Modal abierto={!!edit} titulo={edit ? 'Subsanar el registro de ' + nombreDe(st().produccion.find((x) => x.id === edit.id).personaId) : ''} onCerrar={() => setEdit(null)} pie={<><button className="btn sec" onClick={() => setEdit(null)}>Cancelar</button><button className="btn" onClick={() => { const e = subsanarProduccion(edit.id, edit.v, nombreActor, edit.motivo); avisar(e, 'Registro subsanado'); if (!e) setEdit(null); }}>Guardar correccion</button></>}>
        {edit && <>
          <Cantidades v={edit.v} set={(v) => setEdit({ ...edit, v })} tipos={tipos} enfasis={getParams().enfasis} />
          <div className="ops-form"><label className="ancho">Motivo de la correccion<input value={edit.motivo} onChange={(e) => setEdit({ ...edit, motivo: e.target.value })} /></label></div>
          <Mensaje m={m} />
        </>}
      </Modal>
      <Modal abierto={!!dev} titulo="Devolver para corregir" ancho={460} onCerrar={() => setDev(null)} pie={<><button className="btn sec" onClick={() => setDev(null)}>Cancelar</button><button className="btn" onClick={() => { avisar(revisarProduccion(dev.id, 'observar', nombreActor, dev.texto), 'Devuelto al operador'); setDev(null); }}>Devolver</button></>}>
        {dev && <div className="ops-form"><label className="ancho">Que debe corregir<input value={dev.texto} onChange={(e) => setDev({ ...dev, texto: e.target.value })} /></label></div>}
      </Modal>
      {sinEnviar.length > 0 && <Desplegable titulo="Operadores que aun no enviaron" resumen={sinEnviar.length} acento={COL.naranja}>
        {sinEnviar.map(({ p, o }) => <div key={p.id}>{p.nombre} <span className="ops-mut">{o.nombre}</span></div>)}
      </Desplegable>}
    </>
  );
}

function ReporteFinal({ pf }) {
  const [fecha, setFecha] = useState(sumarDias(hoy(), -1));
  const [m, avisar] = useMensaje();
  const tipos = tiposDe(pf);
  const rep = reporteDia(pf.oficinaIds, fecha);
  const porOficina = pf.oficinaIds.map((id) => ({ o: oficina(id), r: reporteDia([id], fecha) }));
  const exportar = () => descargarCSV('produccion_' + fecha + '.csv', [
    ['Fecha', 'Departamento', 'Oficina', 'Operador', 'Origen', ...tipos.flatMap((t) => TIPOS[t].campos.map((c) => t + ' ' + c)), 'En proceso', 'Cancelados', 'Total', 'Estado'],
    ...rep.regs.map((r) => [r.fecha, DEPTOS[oficina(r.oficinaId).dep], oficina(r.oficinaId).nombre, nombreDe(r.personaId), r.origen, ...tipos.flatMap((t) => TIPOS[t].campos.map((c) => r[t][c])), r.enProceso, r.cancelados, totalReg(r, tipos), r.estado]),
  ]);
  return (
    <>
      <div className="ops-filtros"><label>Fecha<input type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></label>
        <span className="ops-mut">La suma se arma sola con lo que aprueba el responsable. Solo hay que revisarla y subirla.</span></div>
      <div className="ops-kpis">
        {tipos.map((t) => <Kpi key={t} t={TIPOS[t].nombre} v={totalTipo(rep.suma, t)} c={t === getParams().enfasis ? COL.naranja : undefined} s={TIPOS[t].campos.map((c) => ETQ[c] + ' ' + rep.suma[t][c]).join(' - ')} />)}
        <Kpi t="En proceso / cancelados" v={rep.suma.enProceso + ' / ' + rep.suma.cancelados} />
      </div>
      {rep.pendientes > 0 && <div className="ops-msg err">Hay {rep.pendientes} registro(s) sin aprobar; no entran en la suma hasta que se aprueben.</div>}
      <Mensaje m={m} />
      <button className="btn" onClick={() => avisar(consolidar(pf.oficinaIds, fecha, pf.persona.nombre), 'Reporte final subido')}>Subir reporte final del dia</button>{' '}
      <button className="btn sec" onClick={exportar}>Descargar en Excel (CSV)</button>
      <Desplegable titulo="Detalle por oficina" resumen={porOficina.length + ' oficina(s)'} inicial={porOficina.length <= 3}>
        <Tabla cols={[['Oficina', (x) => x.o.nombre], ['Esperados', (x) => x.r.esperados], ['Enviaron', (x) => x.r.enviados], ['Aprobados', (x) => x.r.aprobados], ...tipos.map((t) => [t, (x) => totalTipo(x.r.suma, t)]), ['Total', (x) => <b>{totalReg(x.r.suma, tipos)}</b>]]} filas={porOficina} />
      </Desplegable>
    </>
  );
}

function Produccion() {
  useOps();
  const { pf } = useActor();
  const esOp = pf && puede(pf, 'registrarProduccion');
  const revisa = pf && puede(pf, 'aprobarProduccion');
  const [tab, setTab] = useState(esOp ? 'mia' : 'revisar');
  const t = !esOp && tab === 'mia' ? 'revisar' : !revisa && tab !== 'mia' ? 'mia' : tab;
  if (!pf) return null;
  return (
    <div>
      <Encabezado t="Ingresos de operaciones" sub="El operador sube su total del dia, el responsable de oficina lo aprueba o lo devuelve, y el reporte final se suma solo." />
      <Tabs val={t} set={setTab} op={[esOp && ['mia', 'Mi produccion'], revisa && ['revisar', 'Revisar y aprobar'], revisa && ['reporte', 'Reporte final del dia']]} />
      {t === 'mia' && esOp && <MiProduccion pf={pf} />}
      {t === 'revisar' && revisa && <><Revisar pf={pf} /><ProduccionCero /></>}
      {t === 'reporte' && revisa && <ReporteFinal pf={pf} />}
      {!esOp && !revisa && <p className="ops-mut">Tu puesto solo puede ver el tablero de produccion.</p>}
    </div>
  );
}
export default conActor(Produccion, 'produccion');
