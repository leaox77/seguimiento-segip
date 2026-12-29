import { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { leerArchivo, analizarLibro, extraer, resolver, plantilla, etiquetaFuente } from '../lib/excel/importador';
import { FORMATOS, formatoPorId } from '../lib/excel/formatos';
import { confirmar, revisarMaestros, baseActual, NOMBRE_TIPO } from '../lib/excel/guardar';
import { guardarOficina, guardarOperador, oficinas } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import { tipoFecha, fechaCorta, miles } from '../lib/excel/util';
import { useOps, Encabezado, Chip, Tabla, Tabs, Kpi, Desplegable, COL } from '../operaciones/ui';
import '../operaciones/ops.css';

let seq = 0;
const Aviso = ({ t = 'ok', children }) => <div className={'ops-aviso ' + t}>{children}</div>;

export default function CargarExcel() {
  useOps();
  const [cargas, setCargas] = useState([]);
  const [sobre, setSobre] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const entrada = useRef(null);
  async function leer(files) {
    setOcupado(true);
    const nuevas = [];
    for (const file of Array.from(files)) {
      try {
        const det = analizarLibro(await leerArchivo(file), file.name);
        if (!det.length) nuevas.push({ id: ++seq, archivo: file.name, noReconocido: true });
        det.forEach((d) => nuevas.push({ id: ++seq, ...d }));
      } catch (e) { nuevas.push({ id: ++seq, archivo: file.name, noReconocido: true }); }
    }
    setCargas((c) => [...nuevas, ...c]); setOcupado(false);
  }
  const quitar = (id) => setCargas((c) => c.filter((x) => x.id !== id));
  return (
    <div>
      <Encabezado t="Cargar Excel" sub="Una sola pantalla para todos los reportes: se detecta el formato, la fecha y la produccion, y revisas antes de guardar.">
        <div><button className="btn sec" onClick={() => plantilla('oficinas')}>Plantilla de oficinas</button>{' '}<button className="btn sec" onClick={() => plantilla('operadores')}>Plantilla de operadores</button></div>
      </Encabezado>
      <div className={'ops-zona' + (sobre ? ' sobre' : '')} onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); leer(e.dataTransfer.files); }}>
        <p><b>{ocupado ? 'Leyendo...' : 'Arrastra aqui uno o varios archivos (.xlsx, .xls)'}</b></p>
        <button className="btn" onClick={() => entrada.current.click()}>Elegir archivos</button>
        <input ref={entrada} type="file" multiple accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={(e) => { leer(e.target.files); e.target.value = ''; }} />
      </div>
      <p className="ops-mut">Si el archivo no trae fecha se asume <b>ayer</b>. Las fechas anteriores se detectan y se marcan como historicas.</p>
      {cargas.map((c) => c.noReconocido
        ? <div key={c.id} className="ops-card"><b>{c.archivo}</b> <Chip t="Formato no reconocido" c={COL.rojo} /> <button className="btn chico sec" onClick={() => quitar(c.id)}>Quitar</button></div>
        : <Carga key={c.id} carga={c} quitar={() => quitar(c.id)} />)}
      <Desplegable titulo="Formatos que se reconocen" resumen={FORMATOS.length + ' formatos'}>
        <Tabla por={20} filas={FORMATOS} cols={[['Formato', (f) => f.nombre], ['Descripcion', (f) => f.descripcion]]} />
      </Desplegable>
    </div>
  );
}

function Carga({ carga, quitar }) {
  const version = useOps();
  const [formato, setFormato] = useState(carga.formato);
  const [forzada, setForzada] = useState('');
  const [dec, setDec] = useState({});
  const [edit, setEdit] = useState({});
  const [tab, setTab] = useState('resumen');
  const [hecho, setHecho] = useState(null);
  const fmt = formatoPorId(formato);
  const maestro = fmt.grupo === 'maestro';
  const base = useMemo(() => baseActual(), [version]);
  const ext = useMemo(() => extraer({ ...carga, formato }, { fechaForzada: forzada || undefined }), [carga, formato, forzada]);
  const res = useMemo(() => (maestro ? null : resolver(ext.registros, base, dec)), [ext, base, dec, maestro]);
  const lista = useMemo(() => (maestro ? revisarMaestros(ext.registros, base) : null), [ext, base, maestro]);
  const kg = (g) => [g.fecha, g.oficinaId, g.personaId, g.tipo].join('|');
  const grupos = res ? res.grupos.map((g) => ({ ...g, k: kg(g), ...(edit[kg(g)] || {}) })) : [];
  const van = grupos.filter((g) => !g.excluir);
  const faltan = res ? res.sinOficina.length + res.sinPersona.length : 0;
  const total = van.reduce((s, g) => s + (Number(g.cantidad) || 0), 0);
  const futura = ext.fechas.some((f) => tipoFecha(f).clave === 'futura');
  const listo = !futura && (maestro ? lista.some((m) => m.estado !== 'error') : faltan === 0 && (van.length > 0 || res.eda.length > 0));
  const decidir = (k, v) => setDec((d) => { const n = { ...d }; if (v) n[k] = v; else delete n[k]; return n; });
  const guardar = () => {
    if (maestro) {
      const errores = lista.filter((m) => m.estado !== 'error').map((m) => (m.maestro === 'oficina'
        ? guardarOficina(m.id, { nombre: m.nombre, dep: m.dep, pais: m.pais, lat: m.lat, lng: m.lng, direccion: m.direccion })
        : guardarOperador(m.id, { nombre: m.nombre, ci: m.ci, oficinaId: m.oficinaId }))).filter(Boolean);
      setHecho({ texto: lista.filter((m) => m.estado !== 'error').length - errores.length + ' registro(s) guardado(s).' + (errores.length ? ' Con error: ' + errores.join(', ') : ''), ir: fmt.id === 'oficinas' ? '/oficinas' : '/operadores' });
      return;
    }
    const r = confirmar({ archivo: carga.archivo, resolucion: { ...res, grupos: van.map((g) => ({ ...g, cantidad: Number(g.cantidad) || 0 })) }, decisiones: dec });
    setHecho(fmt.grupo === 'eda'
      ? { texto: r.eda + ' emisiones EDA guardadas' + (r.repetidas ? ' (' + r.repetidas + ' ya estaban)' : '') + '.', ir: '/eda' }
      : { texto: r.registros + ' registros de produccion guardados.' + (r.oficinasNuevas ? ' Oficinas creadas: ' + r.oficinasNuevas + '.' : '') + (r.personasNuevas ? ' Operadores creados: ' + r.personasNuevas + ' (completa su CI en Operadores).' : ''), ir: '/produccion-diaria' });
  };
  if (hecho) return <div className="ops-card"><b>{carga.archivo}</b> <Chip t="Guardado" c={COL.verde} /><Aviso>{hecho.texto}</Aviso><Link className="btn" to={hecho.ir}>Ver resultado</Link>{' '}<button className="btn sec" onClick={quitar}>Cerrar</button></div>;
  const ofNom = new Map(base.oficinas.map((o) => [o.id, o.nombre])), perNom = new Map(base.personas.map((p) => [p.id, p.nombre]));
  const edaCaj = {}; (res ? res.eda : []).forEach((e) => { const k = (e.cajero || '-') + ' - ' + (e.regional || e.depto); edaCaj[k] = (edaCaj[k] || 0) + 1; });
  const porTipo = {}; van.forEach((g) => { porTipo[g.tipo] = (porTipo[g.tipo] || 0) + (Number(g.cantidad) || 0); });
  return (
    <div className="ops-card">
      <div className="ops-filtros">
        <div><b>{carga.archivo}</b><div className="ops-mut">{carga.filas.length} filas leidas</div></div>
        <label>Formato detectado<select value={formato} onChange={(e) => { setFormato(e.target.value); setDec({}); setEdit({}); }}>{FORMATOS.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>
        {!maestro && <label>Fecha de la produccion<input type="date" value={forzada || (ext.fechas.length === 1 ? ext.fechas[0] : '')} onChange={(e) => setForzada(e.target.value)} /></label>}
        <button className="btn sec" onClick={quitar}>Quitar</button>
      </div>
      {!maestro && <p>{ext.fechas.map((f) => <Chip key={f} t={fechaCorta(f) + ' - ' + tipoFecha(f).texto} c={tipoFecha(f).color} />)} <span className="ops-mut">Tomada de: {etiquetaFuente[ext.origenFecha]}</span></p>}
      {futura && <Aviso t="err">Hay fechas futuras; corrigela antes de guardar.</Aviso>}
      {maestro ? (
        <Tabla por={15} filas={lista} cols={[['Estado', (f) => <Chip t={f.estado} c={f.estado === 'error' ? COL.rojo : f.estado === 'nueva' ? COL.verde : COL.naranja} />], ['Nombre', (f) => f.nombre], [fmt.id === 'oficinas' ? 'Departamento' : 'CI', (f) => (fmt.id === 'oficinas' ? DEPTOS[f.dep] || f.dep : f.ci || 'sin CI')], [fmt.id === 'oficinas' ? 'Tipo' : 'Oficina', (f) => (fmt.id === 'oficinas' ? f.tipo : f.oficina)], ['Nota', (f) => f.nota]]} />
      ) : (<>
        <div className="ops-kpis">
          <Kpi t={fmt.grupo === 'eda' ? 'Emisiones EDA' : 'Produccion a guardar'} v={miles(fmt.grupo === 'eda' ? res.eda.length : total)} />
          {fmt.grupo !== 'eda' && <Kpi t="Sin identificar" v={faltan} c={faltan ? COL.rojo : COL.verde} />}
        </div>
        <Tabs val={tab} set={setTab} op={[['resumen', 'Resumen'], ['detalle', 'Detalle (editable)'], fmt.grupo !== 'eda' && ['sin', 'Sin identificar (' + faltan + ')']]} />
        {tab === 'resumen' && <Tabla por={12} filas={Object.entries(fmt.grupo === 'eda' ? edaCaj : porTipo).sort((a, b) => b[1] - a[1])} cols={[[fmt.grupo === 'eda' ? 'Cajero' : 'Tipo', ([k]) => NOMBRE_TIPO[k] || k], ['Cantidad', ([, n]) => miles(n)]]} />}
        {tab === 'detalle' && fmt.grupo === 'eda' && <Tabla por={12} filas={res.eda} cols={[['Fecha', (e) => fechaCorta(e.fecha)], ['Hora', (e) => (e.hora_inicio || '').slice(0, 5)], ['Doc', (e) => e.documento], ['Regional', (e) => e.regional], ['Cajero', (e) => e.cajero], ['Tramite', (e) => e.tipo_tramite], ['Cedula', (e) => e.cedula]]} />}
        {tab === 'detalle' && fmt.grupo !== 'eda' && <Tabla por={15} filas={grupos} clave={(g) => g.k} cols={[
          ['Incluir', (g) => <input type="checkbox" checked={!g.excluir} onChange={(e) => setEdit({ ...edit, [g.k]: { ...edit[g.k], excluir: !e.target.checked } })} />],
          ['Fecha', (g) => fechaCorta(g.fecha)],
          ['Oficina', (g) => ofNom.get(g.oficinaId) || g.oficinaTxt || '(nacional)'],
          ['Operador', (g) => perNom.get(g.personaId) || g.personaTxt || '-'],
          ['Tipo', (g) => NOMBRE_TIPO[g.tipo]],
          ['Cantidad', (g) => <input type="number" min="0" style={{ width: 80 }} value={g.cantidad} onChange={(e) => setEdit({ ...edit, [g.k]: { ...edit[g.k], cantidad: e.target.value } })} />],
        ]} />}
        {tab === 'sin' && <SinIdentificar res={res} dec={dec} decidir={decidir} base={base} />}
      </>)}
      <p style={{ marginTop: 12 }}><button className="btn" disabled={!listo} onClick={guardar}>Confirmar y guardar</button> {!maestro && faltan > 0 && <span className="ops-mut">Falta identificar {faltan} (pestana "Sin identificar").</span>}</p>
    </div>
  );
}

function SinIdentificar({ res, dec, decidir, base }) {
  if (!res.sinOficinaTodas.length && !res.sinPersonaTodas.length) return <Aviso>Todo coincide con las oficinas y personas registradas.</Aviso>;
  const ofs = [...oficinas()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const valor = (k) => { const d = dec[k]; return !d ? '' : d.accion === 'existente' ? String(d.id) : d.accion; };
  const cambiar = (k) => (e) => { const v = e.target.value; decidir(k, !v ? null : ['crear', 'omitir'].includes(v) ? { accion: v } : { accion: 'existente', id: Number(v) }); };
  return (<>
    {res.sinOficinaTodas.length > 0 && <>
      <p><button className="btn chico sec" onClick={() => res.sinOficina.forEach((o) => decidir('o:' + o.clave, { accion: 'crear' }))}>Crear todas las oficinas que faltan</button></p>
      <Tabla por={8} filas={res.sinOficinaTodas} cols={[['Oficina en el reporte', (o) => o.texto + ' (' + (o.dep || o.pais) + ')'], ['Corresponde a', (o) => <select value={valor('o:' + o.clave)} onChange={cambiar('o:' + o.clave)}><option value="">Elegir...</option><option value="crear">+ Crear oficina nueva</option>{(o.sugeridas || []).map((s) => <option key={'s' + s.id} value={s.id}>Parecida: {s.nombre}</option>)}{ofs.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>]]} />
    </>}
    {res.sinPersonaTodas.length > 0 && <>
      <p><button className="btn chico sec" disabled={res.sinOficina.length > 0} onClick={() => res.sinPersona.forEach((p) => decidir('p:' + p.clave, { accion: 'crear' }))}>Crear todos como operadores nuevos</button> {res.sinOficina.length > 0 && <span className="ops-mut">Resuelve primero las oficinas.</span>}</p>
      <Tabla por={8} filas={res.sinPersonaTodas} cols={[['Persona en el reporte', (p) => p.texto + ' (' + (p.oficina || 'sin oficina') + ')'], ['Corresponde a', (p) => <select value={valor('p:' + p.clave)} onChange={cambiar('p:' + p.clave)}><option value="">Elegir...</option><option value="crear">+ Crear operador nuevo</option><option value="omitir">No guardar estas filas</option>{(p.sugeridas || []).map((s) => <option key={'s' + s.id} value={s.id}>Parecido: {s.nombre}</option>)}{base.personas.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.ci ? ' - ' + x.ci : ''}</option>)}</select>]]} />
    </>}
  </>);
}
