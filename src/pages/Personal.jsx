import { useState } from 'react';
import { PUESTOS, ORDEN_PUESTO, ACCESOS, puestosAsignables, quienTrabajo, nuevaAsignacion, cerrarAsignacion, editarAsignacion, asignacionesDe, asignacionesVigentes, oficina, oficinas, nombreDe, hoy, sumarDias, st, puede, persona } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import Memorandos from '../operaciones/memorandos';
import { useOps, useActor, conActor, Modal, Tabs, Chip, COL, Desplegable, Tabla, Mensaje, useMensaje, Encabezado, FiltroAmbito, useFiltro, ambitoDe } from '../operaciones/ui';

const colorNivel2 = { Nacional: COL.azul, Exterior: COL.morado, Departamental: COL.naranja, Oficina: COL.verde };
const colorPuesto = new Proxy({ comision_brigada: COL.naranja }, { get: (o, k) => o[k] || (ACCESOS[k] ? colorNivel2[ACCESOS[k].nivel] : COL.gris) });
const nombrePuesto = (p) => PUESTOS[p] || (p === 'comision_brigada' ? 'Comision a brigada' : p);

function Estructura({ pf }) {
  const vig = asignacionesVigentes();
  const deps = Object.keys(DEPTOS).filter((d) => pf.nacional || pf.oficinaIds.some((id) => oficina(id).dep === d));
  const nac = ORDEN_PUESTO.filter((p) => ACCESOS[p].nivel === 'Nacional' || ACCESOS[p].nivel === 'Exterior').map((p) => [p, vig.filter((a) => a.puesto === p)]).filter(([, l]) => l.length);
  return (
    <>
      <p className="ops-mut">Estructura segun el MOF: direccion nacional, responsable de operaciones, supervisores, responsable o encargado de oficina y personal de la oficina. Cada puesto tiene fecha de inicio y de fin.</p>
      {pf.nacional && <Desplegable titulo="Nivel nacional" resumen={nac.length + ' puestos'}>{nac.map(([p, l]) => <p key={p}><b>{PUESTOS[p]}:</b> {l.map((a) => nombreDe(a.personaId)).join(', ')}</p>)}</Desplegable>}
      {deps.map((d) => {
        const ofs = oficinas().filter((o) => o.dep === d);
        const de = (p) => vig.filter((a) => a.puesto === p && a.dep === d);
        return (
          <Desplegable key={d} titulo={DEPTOS[d]} resumen={ofs.length + ' oficinas - ' + vig.filter((a) => a.puesto === 'operador' && a.dep === d).length + ' operadores'} inicial={deps.length === 1}>
            {d !== 'EXT' && <p><b>Director(es) departamental(es):</b> {de('director').map((a) => nombreDe(a.personaId)).join(', ') || '-'}</p>}
            {d !== 'EXT' && <p><b>Responsable de operaciones:</b> {de('resp_operaciones').map((a) => { const doble = vig.find((x) => x.personaId === a.personaId && x.puesto === 'resp_oficina'); return nombreDe(a.personaId) + (doble ? ' (doble cargo: tambien encargado de ' + oficina(doble.oficinaId).nombre + ')' : ''); }).join(', ') || '-'}</p>}
            {de('supervisor').map((a) => <p key={a.id}><b>Supervisor:</b> {nombreDe(a.personaId)} <span className="ops-mut">supervisa {(a.oficinas || []).length} oficinas: {(a.oficinas || []).map((id) => oficina(id).nombre).join(', ')}</span></p>)}
            <Tabla por={40} filas={ofs} cols={[
              ['Oficina', (o) => o.nombre],
              ['Responsable / encargado', (o) => vig.filter((a) => a.puesto === 'resp_oficina' && a.oficinaId === o.id).map((a) => nombreDe(a.personaId) + ' (desde ' + a.desde + ')').join(', ') || <Chip t="sin encargado" c={COL.rojo} />],
              ['Operadores hoy', (o) => { const ops = vig.filter((a) => a.puesto === 'operador' && a.oficinaId === o.id); const com = vig.filter((a) => a.puesto === 'comision_brigada' && a.oficinaId === o.id); return <>{ops.length}{com.length > 0 && <Chip t={com.length + ' en brigada'} c={COL.naranja} />}<div className="ops-mut">{ops.map((a) => nombreDe(a.personaId)).join(', ')}</div></>; }],
            ]} />
          </Desplegable>
        );
      })}
    </>
  );
}

function QuienTrabajo({ pf }) {
  const [f, set] = useFiltro({ desde: sumarDias(hoy(), -30), hasta: hoy(), puesto: '', q: '' });
  const amb = ambitoDe(pf, f);
  const filas = quienTrabajo({ ...amb, puesto: f.puesto }).filter((a) => !f.q || a.persona.nombre.toLowerCase().includes(f.q.toLowerCase()));
  return (
    <>
      <FiltroAmbito f={f} set={set} oficinas={oficinas().filter((o) => !amb.ids || amb.ids.includes(o.id))}>
        <label>Puesto<select value={f.puesto} onChange={(e) => set('puesto', e.target.value)}><option value="">Todos</option>{[...ORDEN_PUESTO, 'comision_brigada'].map((p) => <option key={p} value={p}>{nombrePuesto(p)}</option>)}</select></label>
        <label>Persona<input placeholder="Buscar nombre" value={f.q} onChange={(e) => set('q', e.target.value)} /></label>
      </FiltroAmbito>
      <p className="ops-mut">{filas.length} periodos de trabajo entre {f.desde} y {f.hasta}.</p>
      <Tabla por={25} filas={filas} clave={(a) => a.id} cols={[
        ['Persona', (a) => a.persona.nombre],
        ['Puesto', (a) => <Chip t={nombrePuesto(a.puesto)} c={colorPuesto[a.puesto]} />],
        ['Oficina', (a) => <>{a.oficina.nombre}<div className="ops-mut">{a.oficina.pais === 'Bolivia' ? DEPTOS[a.oficina.dep] : a.oficina.pais}</div></>],
        ['Desde', (a) => a.desde], ['Hasta', (a) => a.hasta || <span className="ops-mut">vigente</span>],
        ['Nota', (a) => a.brigada ? 'Brigada: ' + a.brigada.nombre : a.motivo || (a.dobleCargo ? 'Doble cargo' : '')],
      ]} />
    </>
  );
}

function Gestionar({ pf }) {
  const vacio = { personaId: '', nombre: '', ci: '', genero: '', puesto: 'operador', dep: pf.dep || '', oficinaId: '', desde: hoy(), hasta: '', oficinasSup: [] };
  const [f, setF] = useState(vacio);
  const [alta, setAlta] = useState(false);
  const [m, avisar] = useMensaje();
  const [q, setQ] = useState('');
  const [verId, setVerId] = useState('');
  const [cerrar, setCerrar] = useState(null);
  const [ed, setEd] = useState(null);
  const nivelEd = ed && (ACCESOS[ed.puesto] || {}).nivel;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ofsPermitidas = oficinas().filter((o) => pf.nacional || pf.oficinaIds.includes(o.id));
  const deps = [...new Set(ofsPermitidas.map((o) => o.dep))];
  const nivel = (ACCESOS[f.puesto] || {}).nivel;
  const buscar = (txt) => (txt.length >= 2 ? st().personas.filter((p) => p.nombre.toLowerCase().includes(txt.toLowerCase()) || p.ci.includes(txt)).slice(0, 8) : []);
  const [qAlta, setQAlta] = useState('');
  const sel = f.personaId ? persona(f.personaId) : null;
  const ver = verId ? persona(verId) : null;
  const abrirAlta = () => { setF({ ...vacio, personaId: verId || '' }); setQAlta(''); setAlta(true); };
  return (
    <>
      <div className="ops-card">
        <b>Altas, traslados y cierres de puesto</b>
        <p className="ops-mut">Busca a una persona para ver todo su historial, o registra una nueva asignacion.</p>
        <div className="ops-form">
          <label className="ancho">Buscar persona<input placeholder="Nombre o CI" value={ver ? ver.nombre : q} onChange={(e) => { setQ(e.target.value); setVerId(''); }} /></label>
          {!ver && buscar(q).length > 0 && <div className="ancho">{buscar(q).map((p) => <button key={p.id} className="btn sec chico" style={{ margin: 2 }} onClick={() => setVerId(p.id)}>{p.nombre} - {p.ci}</button>)}</div>}
        </div>
        <button className="btn" onClick={abrirAlta}>Nueva asignacion</button>
        <Mensaje m={m} />
      </div>
      {ver && <div className="ops-card">
        <b>Historial de {ver.nombre}</b>
        <Tabla filas={asignacionesDe(ver.id)} clave={(a) => a.id} cols={[['Puesto', (a) => <Chip t={nombrePuesto(a.puesto)} c={colorPuesto[a.puesto]} />], ['Lugar', (a) => a.oficinaId ? oficina(a.oficinaId).nombre : DEPTOS[a.dep] || 'Nacional'], ['Desde', (a) => a.desde], ['Hasta', (a) => a.hasta || 'vigente'],
          ['', (a) => <>{a.puesto !== 'comision_brigada' && <button className="btn chico sec" onClick={() => setEd({ id: a.id, puesto: a.puesto, dep: a.dep || '', oficinaId: a.oficinaId || '', desde: a.desde, hasta: a.hasta || '' })}>Editar</button>} {!a.hasta && <button className="btn chico sec" onClick={() => setCerrar({ id: a.id, fecha: hoy(), puesto: nombrePuesto(a.puesto) })}>Cerrar puesto</button>}</>]]} />
      </div>}
      {ver && <Memorandos key={ver.id} personaId={ver.id} edita />}
      <Modal abierto={alta} titulo="Nueva asignacion" onCerrar={() => setAlta(false)} pie={<><button className="btn sec" onClick={() => setAlta(false)}>Cancelar</button><button className="btn" onClick={() => { const e = nuevaAsignacion(f); avisar(e, 'Asignacion registrada'); if (!e) { setAlta(false); if (f.personaId) setVerId(f.personaId); } else setQAlta(qAlta); }}>Guardar asignacion</button></>}>
        <div className="ops-form">
          <label className="ancho">Persona existente<input placeholder="Buscar por nombre o CI" value={sel ? sel.nombre : qAlta} onChange={(e) => { setQAlta(e.target.value); setF({ ...f, personaId: '' }); }} /></label>
          {!sel && buscar(qAlta).length > 0 && <div className="ancho">{buscar(qAlta).map((p) => <button key={p.id} className="btn sec chico" style={{ margin: 2 }} onClick={() => setF({ ...f, personaId: p.id })}>{p.nombre} - {p.ci}</button>)}</div>}
          {!sel && <><label>O nombre de persona nueva<input value={f.nombre} onChange={set('nombre')} /></label><label>CI<input value={f.ci} onChange={set('ci')} /></label><label>Genero<select value={f.genero} onChange={set('genero')}><option value="">-</option><option value="F">Femenino</option><option value="M">Masculino</option></select></label></>}
          <label>Puesto<select value={f.puesto} onChange={set('puesto')}>{puestosAsignables(pf).map((p) => <option key={p} value={p}>{PUESTOS[p]}</option>)}</select></label>
          {nivel === 'Departamental' || nivel === 'Oficina' ? <label>Departamento<select value={f.dep} onChange={(e) => setF({ ...f, dep: e.target.value, oficinaId: '' })}><option value="">Elige</option>{deps.filter((d) => d !== 'EXT' || nivel === 'Oficina').map((d) => <option key={d} value={d}>{DEPTOS[d]}</option>)}</select></label> : null}
          {nivel === 'Oficina' && <label>Oficina<select value={f.oficinaId} onChange={set('oficinaId')}><option value="">Elige</option>{ofsPermitidas.filter((o) => o.dep === f.dep).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>}
          {f.puesto === 'supervisor' && <label className="ancho">Oficinas que supervisa<select multiple size={6} value={f.oficinasSup.map(String)} onChange={(e) => setF({ ...f, oficinasSup: [...e.target.selectedOptions].map((o) => o.value) })}>{ofsPermitidas.filter((o) => o.dep === f.dep).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>}
          <label>Desde<input type="date" value={f.desde} onChange={set('desde')} /></label>
          <label>Hasta (vacio = vigente)<input type="date" value={f.hasta} onChange={set('hasta')} /></label>
        </div>
        <p className="ops-mut">Para un traslado: cierra el puesto actual con fecha fin y crea la nueva asignacion en la otra oficina. Asi el historico sabe quien trabajo donde cada dia.</p>
        <Mensaje m={m} />
      </Modal>
      <Modal abierto={!!ed} titulo="Editar puesto" onCerrar={() => setEd(null)} pie={<><button className="btn sec" onClick={() => setEd(null)}>Cancelar</button><button className="btn" onClick={() => { const e = editarAsignacion(ed.id, ed); avisar(e, 'Puesto actualizado'); if (!e) setEd(null); }}>Guardar</button></>}>
        {ed && <div className="ops-form">
          <label>Puesto<select value={ed.puesto} onChange={(e) => setEd({ ...ed, puesto: e.target.value })}>{puestosAsignables(pf).map((p) => <option key={p} value={p}>{PUESTOS[p]}</option>)}</select></label>
          {(nivelEd === 'Departamental' || nivelEd === 'Oficina') && <label>Departamento<select value={ed.dep} onChange={(e) => setEd({ ...ed, dep: e.target.value, oficinaId: '' })}><option value="">Elige</option>{deps.map((d) => <option key={d} value={d}>{DEPTOS[d]}</option>)}</select></label>}
          {nivelEd === 'Oficina' && <label>Oficina<select value={ed.oficinaId} onChange={(e) => setEd({ ...ed, oficinaId: e.target.value })}><option value="">Elige</option>{ofsPermitidas.filter((o) => o.dep === ed.dep).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>}
          <label>Desde<input type="date" value={ed.desde} onChange={(e) => setEd({ ...ed, desde: e.target.value })} /></label>
          <label>Hasta (vacio = vigente)<input type="date" value={ed.hasta} onChange={(e) => setEd({ ...ed, hasta: e.target.value })} /></label>
          <p className="ops-mut ancho">Usa esto para corregir un registro. Si la persona se traslada, cierra el puesto y crea uno nuevo para conservar el historial.</p>
        </div>}
        <Mensaje m={m} />
      </Modal>
      <Modal abierto={!!cerrar} titulo="Cerrar puesto" onCerrar={() => setCerrar(null)} ancho={420} pie={<><button className="btn sec" onClick={() => setCerrar(null)}>Cancelar</button><button className="btn peligro" onClick={() => { const e = cerrarAsignacion(cerrar.id, cerrar.fecha); avisar(e, 'Asignacion cerrada'); if (!e) setCerrar(null); }}>Cerrar puesto</button></>}>
        {cerrar && <div className="ops-form"><p className="ancho">El puesto de <b>{cerrar.puesto}</b> termina en la fecha que indiques; el historico se conserva.</p><label>Ultimo dia en el puesto<input type="date" value={cerrar.fecha} onChange={(e) => setCerrar({ ...cerrar, fecha: e.target.value })} /></label></div>}
        <Mensaje m={m} />
      </Modal>
    </>
  );
}

function Personal() {
  useOps();
  const { pf } = useActor();
  const [tab, setTab] = useState('estructura');
  if (!pf) return null;
  const gestiona = puede(pf, 'gestionarPersonal');
  return (
    <div>
      <Encabezado t="Personal y puestos" sub="Estructura de puestos con fechas: quien trabajo, en que oficina y en que periodo." />
      <Tabs val={tab} set={setTab} op={[['estructura', 'Estructura'], ['quien', 'Quien trabajo donde'], gestiona && ['gestionar', 'Altas, traslados y bajas']]} />
      {tab === 'estructura' && <Estructura pf={pf} />}
      {tab === 'quien' && <QuienTrabajo pf={pf} />}
      {tab === 'gestionar' && gestiona && <Gestionar pf={pf} />}
    </div>
  );
}
export default conActor(Personal, 'personal');
