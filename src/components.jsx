import { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import { DEPTOS } from './lib/catalogo.js';
import { ayer, hoy, sumarDias, fechaCorta, miles } from './lib/util.js';
import { COL } from './ui.jsx';

// ---------- filtro comun de la red ----------
export function useFiltro(inicial = {}) {
  const [f, setF] = useState({ ambito: '', dep: '', tipo: '', oficinaId: '', q: '', ...inicial });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v, ...(k === 'ambito' ? { dep: '', oficinaId: '' } : k === 'dep' || k === 'tipo' ? { oficinaId: '' } : {}) }));
  return [f, set];
}
export const aplicarFiltro = (oficinas, f) => oficinas.filter((o) =>
  (!f.ambito || (f.ambito === 'bolivia') === (o.pais === 'Bolivia')) && (!f.dep || o.dep === f.dep) && (!f.tipo || o.tipo === f.tipo) &&
  (!f.oficinaId || o.id === Number(f.oficinaId)) && (!f.q || o.nombre.toUpperCase().includes(f.q.toUpperCase())));

export function FiltroRed({ f, set, oficinas, conOficina = true, conTipo = true, conBuscar = false, children }) {
  const deps = Object.entries(DEPTOS).filter(([k]) => (f.ambito === 'exterior' ? k === 'EXT' : f.ambito === 'bolivia' ? k !== 'EXT' : true));
  const opciones = oficinas.filter((o) => (!f.dep || o.dep === f.dep) && (!f.tipo || o.tipo === f.tipo) && (!f.ambito || (f.ambito === 'bolivia') === (o.pais === 'Bolivia')));
  return (
    <div className="filtros">
      <label>Ambito<select value={f.ambito} onChange={(e) => set('ambito', e.target.value)}><option value="">Bolivia y exterior</option><option value="bolivia">Solo Bolivia</option><option value="exterior">Solo exterior</option></select></label>
      {f.ambito !== 'exterior' && <label>Departamento<select value={f.dep} onChange={(e) => set('dep', e.target.value)}><option value="">Todos</option>{deps.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      {conTipo && <label>Ver<select value={f.tipo} onChange={(e) => set('tipo', e.target.value)}><option value="">Oficinas y brigadas</option><option value="oficina">Solo oficinas</option><option value="brigada">Solo brigadas</option></select></label>}
      {conOficina && <label>Oficina o brigada<select value={f.oficinaId} onChange={(e) => set('oficinaId', e.target.value)}><option value="">Todas</option>{opciones.slice(0, 400).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>}
      {conBuscar && <label className="ancho">Buscar<input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Nombre" /></label>}
      {children}
    </div>
  );
}

// selector de fecha(s) con atajos
export function Fechas({ desde, hasta, set, unica }) {
  return (
    <>
      <label>{unica ? 'Fecha' : 'Desde'}<input type="date" value={desde} max={hoy()} onChange={(e) => set(e.target.value, unica ? e.target.value : (hasta < e.target.value ? e.target.value : hasta))} /></label>
      {!unica && <label>Hasta<input type="date" value={hasta} min={desde} max={hoy()} onChange={(e) => set(desde, e.target.value)} /></label>}
      <span className="acciones" style={{ paddingBottom: 2 }}>
        <button className="chico sec" onClick={() => set(ayer(), ayer())}>Ayer</button>
        <button className="chico sec" onClick={() => set(hoy(), hoy())}>Hoy</button>
        {!unica && <button className="chico sec" onClick={() => set(sumarDias(hoy(), -6), hoy())}>7 dias</button>}
        {!unica && <button className="chico sec" onClick={() => set(sumarDias(hoy(), -29), hoy())}>30 dias</button>}
      </span>
    </>
  );
}

// ---------- barras simples por dia ----------
export function BarrasDia({ datos, color = COL.azul, alto = 150 }) {
  const max = Math.max(1, ...datos.map((d) => d.cantidad));
  const ancho = Math.max(24, Math.floor(640 / Math.max(1, datos.length)));
  return (
    <svg viewBox={'0 0 ' + datos.length * ancho + ' ' + (alto + 34)} style={{ width: '100%', maxHeight: alto + 40 }} role="img" aria-label="Produccion por dia">
      {datos.map((d, i) => {
        const h = Math.round((d.cantidad / max) * alto);
        return (
          <g key={d.fecha} transform={'translate(' + i * ancho + ',0)'}>
            <rect x={ancho * 0.15} y={alto - h + 14} width={ancho * 0.7} height={h} rx="3" fill={color}><title>{fechaCorta(d.fecha) + ': ' + miles(d.cantidad)}</title></rect>
            {datos.length <= 16 && <text x={ancho / 2} y={alto + 12 + 14} textAnchor="middle" fontSize="9" fill="#5b6b7b">{d.fecha.slice(8) + '/' + d.fecha.slice(5, 7)}</text>}
            {datos.length <= 16 && d.cantidad > 0 && <text x={ancho / 2} y={alto - h + 10} textAnchor="middle" fontSize="9" fill="#33475b">{miles(d.cantidad)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- mapa ----------
const pin = (c) => L.divIcon({ className: 'pin', html: '<i style="background:' + c + '"></i>', iconSize: [14, 14], iconAnchor: [7, 7] });
// Muestra oficinas y, si se pasa onElegir, deja marcar un punto con un clic (para fijar la ubicacion).
export function Mapa({ oficinas, seleccion, onElegirOficina, punto, onPunto, bajo }) {
  const el = useRef(null); const mapa = useRef(null); const capa = useRef(null); const marca = useRef(null);
  useEffect(() => {
    const m = L.map(el.current, { center: [-16.7, -64.6], zoom: 5, scrollWheelZoom: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
    capa.current = L.layerGroup().addTo(m); mapa.current = m;
    setTimeout(() => m.invalidateSize(), 50);
    return () => m.remove();
  }, []);
  useEffect(() => {
    const m = mapa.current; if (!m || !onPunto) return undefined;
    const h = (e) => onPunto({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
    m.on('click', h); return () => m.off('click', h);
  }, [onPunto]);
  useEffect(() => {
    capa.current.clearLayers();
    const pts = [];
    oficinas.filter((o) => o.lat != null && o.lng != null).forEach((o) => {
      const c = o.id === seleccion ? COL.naranja : o.tipo === 'brigada' ? COL.morado : !o.activa ? COL.gris : o.pais !== 'Bolivia' ? COL.verde : COL.azul;
      const mk = L.marker([o.lat, o.lng], { icon: pin(c) }).bindTooltip(o.nombre + (o.tipo === 'brigada' ? ' (brigada)' : '')).addTo(capa.current);
      if (onElegirOficina) mk.on('click', () => onElegirOficina(o));
      pts.push([o.lat, o.lng]);
    });
    if (pts.length && !punto) { try { mapa.current.fitBounds(pts, { padding: [30, 30], maxZoom: 12 }); } catch { /* sin puntos validos */ } }
  }, [oficinas, seleccion]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (marca.current) { marca.current.remove(); marca.current = null; }
    if (punto && punto.lat != null && punto.lng != null) { marca.current = L.marker([punto.lat, punto.lng], { icon: pin(COL.naranja) }).addTo(mapa.current); mapa.current.setView([punto.lat, punto.lng], Math.max(mapa.current.getZoom(), 13)); }
  }, [punto && punto.lat, punto && punto.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={el} className={'mapa' + (bajo ? ' bajo' : '')} />;
}
export const Leyenda = () => (
  <p className="mut" style={{ margin: '6px 0' }}>
    {[['Oficina Bolivia', COL.azul], ['Exterior', COL.verde], ['Brigada', COL.morado], ['Inactiva', COL.gris]].map(([t, c]) => <span key={t} style={{ marginRight: 14 }}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: c, marginRight: 4 }} />{t}</span>)}
  </p>
);
