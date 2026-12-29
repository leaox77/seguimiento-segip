import { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useAccion } from '../hooks.jsx';
import { leerArchivo, analizarLibro, extraer, resolver, plantilla, etiquetaFuente } from '../lib/importador.js';
import { FORMATOS, formatoPorId } from '../lib/formatos.js';
import { confirmarImportacion, revisarMaestros, confirmarMaestros } from '../lib/servicios.js';
import { TIPOS_PROD, DEPTOS } from '../lib/catalogo.js';
import { tipoFecha, fechaCorta, miles, norm } from '../lib/util.js';
import { Encabezado, Chip, Aviso, Tabla, Tabs, Kpi, Desplegable, COL } from '../ui.jsx';

let seq = 0;

export default function Cargar() {
  const { base } = useApp();
  const [cargas, setCargas] = useState([]);
  const [sobre, setSobre] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const entrada = useRef(null);

  async function leer(files) {
    setOcupado(true);
    const nuevas = [];
    for (const file of Array.from(files)) {
      try {
        const hojas = await leerArchivo(file);
        const det = analizarLibro(hojas, file.name);
        if (!det.length) nuevas.push({ id: ++seq, archivo: file.name, noReconocido: true, cabeceras: hojas.slice(0, 2).map((h) => ({ hoja: h.nombre, filas: h.matriz.slice(0, 6).map((r) => r.filter((c) => c !== '').slice(0, 12).join(' | ')).filter(Boolean) })) });
        det.forEach((d) => nuevas.push({ id: ++seq, ...d }));
      } catch (e) { nuevas.push({ id: ++seq, archivo: file.name, noReconocido: true, error: 'No se pudo leer el archivo: ' + e.message }); }
    }
    setCargas((c) => [...nuevas, ...c]);
    setOcupado(false);
  }
  const quitar = (id) => setCargas((c) => c.filter((x) => x.id !== id));

  return (
    <div>
      <Encabezado t="Cargar Excel" sub="Una sola pantalla para todos los reportes: el sistema detecta el formato, la fecha y la produccion, y te deja revisar antes de guardar.">
        <button className="sec" onClick={() => plantilla('oficinas')}>Plantilla de oficinas</button>
        <button className="sec" onClick={() => plantilla('operadores')}>Plantilla de operadores</button>
      </Encabezado>
      <div className={'zona' + (sobre ? ' sobre' : '')} onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); leer(e.dataTransfer.files); }}>
        <p><b>{ocupado ? 'Leyendo...' : 'Arrastra aqui uno o varios archivos'}</b></p>
        <p className="sub">Produccion, EDA, certificaciones, biometrizados, duplicados digitales y listas de oficinas u operadores (.xlsx, .xls)</p>
        <button onClick={() => entrada.current.click()}>Elegir archivos</button>
        <input ref={entrada} type="file" multiple accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={(e) => { leer(e.target.files); e.target.value = ''; }} />
      </div>
      <p className="mut" style={{ margin: '8px 0 14px' }}>Por defecto se asume la produccion de <b>ayer</b>. Si el archivo trae otra fecha (anterior o de hoy) se detecta sola y la ves marcada como historica u hoy.</p>
      {cargas.map((c) => c.noReconocido ? <NoReconocido key={c.id} c={c} quitar={() => quitar(c.id)} /> : <CargaCard key={c.id} carga={c} base={base} quitar={() => quitar(c.id)} />)}
      <Desplegable titulo="Formatos que el sistema reconoce" resumen={FORMATOS.length + ' formatos'}>
        <Tabla por={20} cols={[['Formato', (f) => f.nombre], ['Tipo', (f) => ({ eda: 'EDA', operador: 'Por operador', nacional: 'Nacional', maestro: 'Lista maestra' }[f.grupo])], ['Columnas que lo identifican', (f) => <span className="mut">{f.columnas.map((c) => (Array.isArray(c) ? c.join(' / ') : c)).join(', ')}</span>], ['Descripcion', (f) => <span className="mut">{f.descripcion}</span>]]} filas={FORMATOS} clave={(f) => f.id} />
        <p className="mut">Para agregar otro formato se suma una entrada en <code>src/lib/formatos.js</code> (columnas que lo identifican y como se lee cada fila). Mandame un ejemplo y lo agrego.</p>
      </Desplegable>
    </div>
  );
}

function NoReconocido({ c, quitar }) {
  return (
    <div className="carga"><div className="carga-cab"><div className="nombre"><b>{c.archivo}</b><br /><Chip t="Formato no reconocido" c={COL.rojo} /></div><button className="sec" onClick={quitar}>Quitar</button></div>
      <div className="carga-cuerpo">
        {c.error ? <Aviso tipo="error">{c.error}</Aviso> : <Aviso tipo="alerta">No encontre los encabezados de ningun formato conocido. Estas son las primeras filas que lei; con eso puedo sumar el formato.</Aviso>}
        {(c.cabeceras || []).map((h) => <div key={h.hoja}><p className="mut">Hoja "{h.hoja}"</p><pre style={{ background: '#f6f9fc', padding: 8, borderRadius: 8, overflow: 'auto', fontSize: 12 }}>{h.filas.join('\n')}</pre></div>)}
      </div></div>
  );
}

function CargaCard({ carga, base, quitar }) {
  const [formato, setFormato] = useState(carga.formato);
  const [fechaForzada, setFechaForzada] = useState('');
  const [decisiones, setDecisiones] = useState({});
  const [ediciones, setEdiciones] = useState({});
  const [reemplazar, setReemplazar] = useState(true);
  const [tab, setTab] = useState('resumen');
  const [resultado, setResultado] = useState(null);
  const [ejecutar, ocupado] = useAccion();
  const fmt = formatoPorId(formato);
  const esMaestro = fmt.grupo === 'maestro';

  const ext = useMemo(() => extraer({ ...carga, formato }, { fechaForzada: fechaForzada || undefined }), [carga, formato, fechaForzada]);
  const res = useMemo(() => (esMaestro ? null : resolver(ext.registros, base, decisiones)), [ext, base, decisiones, esMaestro]);
  const maestros = useMemo(() => (esMaestro ? revisarMaestros(ext.registros, base) : null), [ext, base, esMaestro]);

  // aplica las ediciones de la vista previa (excluir o cambiar cantidad)
  const kg = (g) => [g.fecha, g.oficinaId, g.personaId, g.tipo].join('|');
  const grupos = res ? res.grupos.map((g) => ({ ...g, k: kg(g), ...(ediciones[kg(g)] || {}) })) : [];
  const efectivos = grupos.filter((g) => !g.excluir);
  const resFinal = res ? { ...res, grupos: efectivos.map((g) => ({ ...g, cantidad: Number(g.cantidad) || 0 })) } : null;
  const nSinOf = res ? res.sinOficina.length : 0, nSinPer = res ? res.sinPersona.length : 0;
  const totalCant = efectivos.reduce((s, g) => s + (Number(g.cantidad) || 0), 0);
  const pendientes = efectivos.filter((g) => g.pendiente).length;
  const listo = esMaestro ? maestros.some((m) => m.estado !== 'error') : (nSinOf === 0 && nSinPer === 0 && (efectivos.length > 0 || res.eda.length > 0));
  const fechas = ext.fechas;

  const decidir = (k, v) => setDecisiones((d) => { const n = { ...d }; if (v) n[k] = v; else delete n[k]; return n; });
  const confirmar = () => ejecutar(async () => {
    if (esMaestro) return { maestro: await confirmarMaestros(maestros, carga.archivo) };
    return { prod: await confirmarImportacion({ formato, archivo: carga.archivo, resolucion: { ...resFinal }, decisiones, reemplazar }) };
  }, 'Carga guardada').then((r) => { if (r) setResultado(r); });

  if (resultado) {
    const r = resultado.prod, m = resultado.maestro;
    return (
      <div className="carga"><div className="carga-cab"><div className="nombre"><b>{carga.archivo}</b><br /><Chip t="Guardado" c={COL.verde} /> <span className="mut">{fmt.nombre}</span></div><button className="sec" onClick={quitar}>Cerrar</button></div>
        <div className="carga-cuerpo">
          {r && <Aviso tipo="ok">Se guardaron {miles(r.produccion)} registros de produccion{r.eda ? ' y ' + miles(r.eda) + ' tramites EDA' : ''} del {r.fechas.map(fechaCorta).join(', ')}.{r.oficinasNuevas ? ' Oficinas creadas: ' + r.oficinasNuevas + '.' : ''}{r.personasNuevas ? ' Operadores creados: ' + r.personasNuevas + ' (completa su CI en Operadores).' : ''}</Aviso>}
          {m && <Aviso tipo="ok">{m.nuevas} nuevos y {m.actualizadas} actualizados.</Aviso>}
          <Link className="btn" to={esMaestro ? (fmt.id === 'oficinas' ? '/oficinas' : '/operadores') : fmt.grupo === 'eda' ? '/eda' : '/produccion'}>Ver resultado</Link>
        </div></div>
    );
  }

  return (
    <div className="carga">
      <div className="carga-cab">
        <div className="nombre"><b>{carga.archivo}</b>{carga.hoja && <span className="mut"> · hoja {carga.hoja}</span>}<br /><span className="mut">{carga.filas.length} filas leidas</span></div>
        <label>Formato detectado<select value={formato} onChange={(e) => { setFormato(e.target.value); setDecisiones({}); setEdiciones({}); }}>{FORMATOS.map((f) => <option key={f.id} value={f.id}>{f.nombre}{carga.alternativas.includes(f.id) ? '' : ' (no coincide)'}</option>)}</select></label>
        {!esMaestro && <label>Fecha de la produccion<input type="date" value={fechaForzada || (fechas.length === 1 ? fechas[0] : '')} onChange={(e) => setFechaForzada(e.target.value)} /></label>}
        <button className="sec" onClick={quitar}>Quitar</button>
      </div>
      <div className="carga-cuerpo">
        {!carga.alternativas.includes(formato) && <Aviso tipo="alerta">Elegiste un formato que no coincide con las columnas del archivo; el resultado puede salir vacio.</Aviso>}
        {!esMaestro && (
          <p className="sub"><span className="paso">1</span>Fecha: {fechas.length ? fechas.map((f) => <span key={f}><Chip t={fechaCorta(f)} c={tipoFecha(f).color} /><Chip t={tipoFecha(f).texto} c={tipoFecha(f).color} /></span>) : 'sin filas'} <span className="mut">· tomada de: {etiquetaFuente[ext.origenFecha]}</span></p>
        )}
        {fechas.some((f) => tipoFecha(f).clave === 'futura') && <Aviso tipo="error">Hay fechas futuras. Corrigela arriba antes de guardar.</Aviso>}
        {fechas.length > 1 && <Aviso tipo="info">El archivo trae {fechas.length} fechas distintas: se guarda cada dia por separado.</Aviso>}

        {esMaestro ? <VistaMaestro filas={maestros} fmt={fmt} /> : (
          <>
            <div className="kpis">
              <Kpi t="Produccion a guardar" v={miles(totalCant)} s={res.eda.length ? miles(res.eda.length) + ' tramites EDA' : ''} />
              <Kpi t="Oficinas sin identificar" v={nSinOf} c={nSinOf ? COL.rojo : COL.verde} />
              <Kpi t="Personas sin identificar" v={nSinPer} c={nSinPer ? COL.rojo : COL.verde} />
              <Kpi t="Filas ignoradas (cantidad 0)" v={res.ignoradas} c={COL.gris} />
            </div>
            <Tabs val={tab} set={setTab} op={[['resumen', 'Resumen'], ['detalle', 'Detalle editable', efectivos.length], res.eda.length > 0 && ['eda', 'Tramites EDA', res.eda.length], ['sin', 'Sin identificar', nSinOf + nSinPer]]} />
            {tab === 'resumen' && <Resumen grupos={efectivos} base={base} eda={res.eda} />}
            {tab === 'detalle' && <Detalle grupos={grupos} base={base} editar={(k, v) => setEdiciones((e) => ({ ...e, [k]: { ...(e[k] || {}), ...v } }))} />}
            {tab === 'eda' && <Tabla por={12} filas={res.eda} cols={[['Fecha', (e) => fechaCorta(e.fecha)], ['Hora', (e) => (e.hora_inicio || '').slice(0, 5)], ['Doc', (e) => e.documento], ['Departamento', (e) => e.depto], ['Regional', (e) => e.regional], ['Cajero', (e) => e.cajero], ['Tramite', (e) => e.tipo_tramite], ['Cat.', (e) => e.categoria]]} />}
            {tab === 'sin' && <SinIdentificar res={res} base={base} decisiones={decisiones} decidir={decidir} />}
          </>
        )}
        <div className="acciones" style={{ marginTop: 12 }}>
          <button disabled={ocupado || !listo || fechas.some((f) => tipoFecha(f).clave === 'futura')} onClick={confirmar}>{esMaestro ? 'Guardar lista' : 'Confirmar y guardar'}</button>
          {!esMaestro && <label className="fila"><input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} />Reemplazar lo ya cargado con este formato en esa fecha</label>}
          {!esMaestro && !listo && (nSinOf || nSinPer) > 0 && <span className="mut">Falta identificar {nSinOf + nSinPer} (pestana "Sin identificar").</span>}
        </div>
      </div>
    </div>
  );
}

function Resumen({ grupos, base, eda }) {
  const ofi = new Map(base.oficinas.map((o) => [o.id, o]));
  const porTipo = {}; grupos.forEach((g) => { porTipo[g.tipo] = (porTipo[g.tipo] || 0) + (Number(g.cantidad) || 0); });
  const porOf = {}; grupos.forEach((g) => { const k = typeof g.oficinaId === 'number' ? (ofi.get(g.oficinaId) || {}).nombre : g.oficinaTxt || '(sin oficina)'; porOf[k] = (porOf[k] || 0) + (Number(g.cantidad) || 0); });
  const edaCaj = {}; eda.forEach((e) => { const k = (e.cajero || '-') + ' · ' + (e.depto || e.regional); edaCaj[k] = (edaCaj[k] || 0) + 1; });
  return (
    <div className="grid2">
      <div><h3>Por tipo</h3><Tabla por={10} filas={Object.entries(porTipo)} cols={[['Tipo', ([t]) => <Chip t={TIPOS_PROD[t] ? TIPOS_PROD[t].corto : t} c={(TIPOS_PROD[t] || {}).color} />], ['Cantidad', ([, n]) => miles(n), 'n']]} vacio="Sin produccion por operador" clave={([t]) => t} /></div>
      <div><h3>{Object.keys(edaCaj).length ? 'Por cajero EDA' : 'Por oficina'}</h3><Tabla por={10} filas={Object.entries(Object.keys(edaCaj).length ? edaCaj : porOf).sort((a, b) => b[1] - a[1])} cols={[[Object.keys(edaCaj).length ? 'Cajero' : 'Oficina o brigada', ([k]) => k], ['Cantidad', ([, n]) => miles(n), 'n']]} clave={([k]) => k} /></div>
    </div>
  );
}

function Detalle({ grupos, base, editar }) {
  const ofi = new Map(base.oficinas.map((o) => [o.id, o])); const per = new Map(base.personas.map((p) => [p.id, p]));
  return (
    <>
      <p className="mut">Puedes corregir una cantidad o sacar una fila antes de guardar. Lo que quede sin identificar no se guarda hasta resolverlo.</p>
      <Tabla por={15} filas={grupos} clave={(g) => g.k} cols={[
        ['Incluir', (g) => <input type="checkbox" checked={!g.excluir} onChange={(e) => editar(g.k, { excluir: !e.target.checked })} />],
        ['Fecha', (g) => fechaCorta(g.fecha)],
        ['Oficina', (g) => (typeof g.oficinaId === 'number' ? (ofi.get(g.oficinaId) || {}).nombre : g.oficinaTxt ? <span style={{ color: COL.rojo }}>{g.oficinaTxt}</span> : <span className="mut">(nacional)</span>)],
        ['Persona', (g) => (typeof g.personaId === 'number' ? (per.get(g.personaId) || {}).nombre : g.personaTxt ? <span style={{ color: g.personaId === 'omitida' ? COL.gris : COL.rojo }}>{g.personaTxt}</span> : <span className="mut">-</span>)],
        ['Tipo', (g) => (TIPOS_PROD[g.tipo] || {}).corto || g.tipo],
        ['Cantidad', (g) => <input type="number" min="0" style={{ width: 80 }} value={g.cantidad} onChange={(e) => editar(g.k, { cantidad: e.target.value })} />, 'n'],
        ['', (g) => (g.pendiente ? <Chip t="pendiente" c={COL.rojo} /> : '')],
      ]} />
    </>
  );
}

function SinIdentificar({ res, base, decisiones, decidir }) {
  const ofiPorDep = (dep) => base.oficinas.filter((o) => (dep ? true : true)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const crearTodasOf = () => res.sinOficina.forEach((o) => decidir('o:' + o.clave, { accion: 'crear' }));
  const crearTodosPer = () => res.sinPersona.forEach((p) => decidir('p:' + p.clave, { accion: 'crear' }));
  const per = base.personas;
  if (!res.sinOficinaTodas.length && !res.sinPersonaTodas.length) return <Aviso tipo="ok">Todo se identifico: oficinas y personas coinciden con las registradas.</Aviso>;
  return (
    <>
      {res.sinOficinaTodas.length > 0 && (
        <>
          <h3><span className="paso">2</span>Oficinas o brigadas ({res.sinOficina.length} por resolver)</h3>
          <p className="mut">Elige a cual corresponde, o crea la oficina nueva. Lo que elijas queda como nombre alternativo para las proximas cargas. Resuelve primero las oficinas.</p>
          <div className="acciones" style={{ marginBottom: 8 }}><button className="chico sec" onClick={crearTodasOf}>Crear todas las que faltan</button></div>
          <Tabla por={10} filas={res.sinOficinaTodas} clave={(o) => o.clave} cols={[
            ['En el reporte', (o) => <><b>{o.texto}</b><br /><span className="mut">{o.dep || o.pais} · {o.filas} filas</span></>],
            ['Corresponde a', (o) => {
              const d = decisiones['o:' + o.clave]; const val = d ? (d.accion === 'crear' ? 'crear' : String(d.id)) : '';
              return <select value={val} onChange={(e) => decidir('o:' + o.clave, e.target.value === '' ? null : e.target.value === 'crear' ? { accion: 'crear' } : { accion: 'existente', id: Number(e.target.value) })}>
                <option value="">Elegir...</option><option value="crear">+ Crear oficina nueva</option>
                {o.sugeridas.length > 0 && <optgroup label="Parecidas">{o.sugeridas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</optgroup>}
                <optgroup label="Todas">{ofiPorDep(o.dep).map((x) => <option key={x.id} value={x.id}>{x.nombre} ({DEPTOS[x.dep]})</option>)}</optgroup>
              </select>;
            }],
          ]} />
        </>
      )}
      {res.sinPersonaTodas.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}><span className="paso">3</span>Personas ({res.sinPersona.length} por resolver)</h3>
          <p className="mut">El reporte no trae CI, asi que se ubican por nombre o usuario. Elige la persona, crea un operador nuevo (despues completas su CI) o omite las filas.</p>
          <div className="acciones" style={{ marginBottom: 8 }}><button className="chico sec" onClick={crearTodosPer} disabled={res.sinOficina.length > 0}>Crear todos como operadores nuevos</button>{res.sinOficina.length > 0 && <span className="mut">Resuelve las oficinas primero.</span>}</div>
          <Tabla por={10} filas={res.sinPersonaTodas} clave={(p) => p.clave} cols={[
            ['En el reporte', (p) => <><b>{p.texto}</b><br /><span className="mut">{p.oficina || '(sin oficina)'} · {p.filas} filas</span></>],
            ['Corresponde a', (p) => {
              const d = decisiones['p:' + p.clave]; const val = d ? (d.accion === 'existente' ? String(d.id) : d.accion) : '';
              return <select value={val} onChange={(e) => decidir('p:' + p.clave, e.target.value === '' ? null : ['crear', 'omitir'].includes(e.target.value) ? { accion: e.target.value } : { accion: 'existente', id: Number(e.target.value) })}>
                <option value="">Elegir...</option><option value="crear">+ Crear operador nuevo</option><option value="omitir">No guardar estas filas</option>
                {p.sugeridas.length > 0 && <optgroup label="Parecidos">{p.sugeridas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</optgroup>}
                <optgroup label="Buscar en toda la lista">{per.filter((x) => !p.oficinaId || true).slice(0, 700).map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.ci ? ' · ' + x.ci : ''}</option>)}</optgroup>
              </select>;
            }],
          ]} />
        </>
      )}
    </>
  );
}

function VistaMaestro({ filas, fmt }) {
  const n = (e) => filas.filter((f) => f.estado === e).length;
  return (
    <>
      <div className="kpis"><Kpi t="Nuevos" v={n('nueva')} c={COL.verde} /><Kpi t="Se actualizan" v={n('actualiza')} c={COL.naranja} /><Kpi t="Con error (no se guardan)" v={n('error')} c={n('error') ? COL.rojo : COL.gris} /></div>
      <Tabla por={15} filas={filas} cols={[['Estado', (f) => <Chip t={{ nueva: 'Nuevo', actualiza: 'Actualiza', error: 'Error' }[f.estado]} c={{ nueva: COL.verde, actualiza: COL.naranja, error: COL.rojo }[f.estado]} />], ...(fmt.id === 'oficinas' ? [['Nombre', (f) => f.nombre], ['Dep.', (f) => f.dep], ['Tipo', (f) => f.tipo], ['Lat/Lng', (f) => (f.lat ? f.lat + ', ' + f.lng : '')]] : [['CI', (f) => f.ci || <span className="mut">sin CI</span>], ['Nombre', (f) => f.nombre], ['Oficina', (f) => f.oficina], ['Puesto', (f) => f.puesto]]), ['Nota', (f) => <span className="mut">{f.nota}</span>]]} />
    </>
  );
}
