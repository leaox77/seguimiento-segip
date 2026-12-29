import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEPTOS } from './catalogo';

// Contornos: public/geo/bolivia_departamentos.geojson (geoBoundaries ADM1) y public/geo/paises.geojson (Natural Earth)
const cache = {};
const cargar = (url) => (cache[url] = cache[url] || fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^el /, '');
const PAIS_EN = { Bolivia: 'bolivia', Argentina: 'argentina', Brasil: 'brazil', Chile: 'chile', 'España': 'spain', Peru: 'peru', 'Estados Unidos': 'united states of america', Italia: 'italy' };
const AZUL = '#044C7E';

// puntos: [{ id, lat, lng, color, popup }]; foco: { dep } | { pais } | { punto: [lat,lng] }
export default function MapaOps({ puntos = [], foco, onDep, alto, paisesResaltados = [] }) {
  const div = useRef(null);
  const ref = useRef({});
  useEffect(() => {
    const map = L.map(div.current, { zoomControl: true, worldCopyJump: true, scrollWheelZoom: false }).setView([-16.7, -64.7], 5);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri' }).addTo(map);
    ref.current.map = map;
    ref.current.capaPuntos = L.layerGroup().addTo(map);
    cargar(import.meta.env.BASE_URL + 'geo/paises.geojson').then((g) => {
      if (!g || !ref.current.map) return;
      const quiero = new Set(['bolivia', ...paisesResaltados.map((p) => PAIS_EN[p] || norm(p))]);
      ref.current.paises = L.geoJSON({ ...g, features: g.features.filter((f) => quiero.has(norm(f.properties.ADMIN || f.properties.NAME || f.properties.name))) }, { style: { color: AZUL, weight: 2, fillColor: AZUL, fillOpacity: 0.04 } }).addTo(map);
      ref.current.paises.bringToBack();
      aplicarFoco();
    });
    cargar(import.meta.env.BASE_URL + 'geo/bolivia_departamentos.geojson').then((g) => {
      if (!g || !ref.current.map) return;
      ref.current.deps = L.geoJSON(g, {
        style: { color: AZUL, weight: 1.5, fillColor: AZUL, fillOpacity: 0.06 },
        onEachFeature: (f, capa) => {
          const nombre = f.properties.shapeName || f.properties.NAME_1 || f.properties.name;
          const cod = Object.keys(DEPTOS).find((k) => norm(DEPTOS[k]) === norm(nombre)) || '';
          capa.cod = cod;
          capa.bindTooltip(DEPTOS[cod] || nombre, { sticky: true });
          capa.on('click', () => { if (onDep) onDep(cod); });
        },
      }).addTo(map);
      aplicarFoco();
    });
    return () => { map.remove(); ref.current = {}; };
  }, []);

  function aplicarFoco() {
    const { map, deps, paises } = ref.current;
    if (!map) return;
    if (deps) deps.eachLayer((c) => c.setStyle(foco && foco.dep && c.cod === foco.dep ? { color: AZUL, weight: 4, fillOpacity: 0.18 } : { color: AZUL, weight: 1.5, fillOpacity: 0.06 }));
    if (foco && foco.punto) map.flyTo(foco.punto, 17, { duration: 0.8 });
    else if (foco && foco.dep && deps) { let b = null; deps.eachLayer((c) => { if (c.cod === foco.dep) b = c.getBounds(); }); if (b) map.flyToBounds(b, { padding: [20, 20], duration: 0.8 }); }
    else if (foco && foco.pais && paises) { let b = null; paises.eachLayer((c) => { if (norm(c.feature.properties.ADMIN || c.feature.properties.NAME) === (PAIS_EN[foco.pais] || norm(foco.pais))) b = c.getBounds(); }); if (b) map.flyToBounds(b, { padding: [20, 20], duration: 0.8 }); }
    else if (foco && foco.bounds && foco.bounds.length) map.flyToBounds(foco.bounds, { padding: [30, 30], maxZoom: 13, duration: 0.8 });
  }
  useEffect(aplicarFoco, [JSON.stringify(foco)]);

  useEffect(() => {
    const g = ref.current.capaPuntos;
    if (!g) return;
    g.clearLayers();
    puntos.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)).forEach((p) => {
      const m = L.circleMarker([p.lat, p.lng], { radius: p.radio || 7, color: '#fff', weight: 2, fillColor: p.color || AZUL, fillOpacity: 0.95 });
      if (p.popup) m.bindPopup(p.popup);
      if (p.circulo) L.circle([p.lat, p.lng], { radius: p.circulo, color: p.color || AZUL, weight: 1, fillOpacity: 0.08 }).addTo(g);
      m.addTo(g);
    });
  }, [JSON.stringify(puntos.map((p) => [p.id, p.lat, p.lng, p.color, p.popup]))]);

  return <div ref={div} className={'ops-mapa' + (alto === 'bajo' ? ' bajo' : '')} />;
}
