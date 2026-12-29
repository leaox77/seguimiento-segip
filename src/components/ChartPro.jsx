import { Pag } from './ui';
import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts';
const PAL = ['#044C7E', '#F18624', '#1E9E6A', '#9673A6', '#C0392B', '#2A9DB5', '#8C6D1F', '#555B6E'];
export default function ChartPro({ titulo, data, xKey, series, altura = 320 }) {
  const [vis, setVis] = useState({}); const [modo, setModo] = useState('grafico'); const [etq, setEtq] = useState(false);
  const on = (s) => (vis[s.key] === undefined ? s.on !== false : vis[s.key]);
  const act = series.filter(on); const der = act.some(s => s.eje === 'der');
  const fmt = (v, s) => (v === undefined || v === null ? '-' : Number(v).toLocaleString() + (s.sufijo || ''));
  const csv = () => {
    const cab = [xKey, ...act.map(s => s.name)].join(',');
    const filas = data.map(d => [d[xKey], ...act.map(s => (d[s.key] === undefined ? '' : d[s.key]))].join(','));
    const url = URL.createObjectURL(new Blob([cab + '\n' + filas.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = (titulo || 'datos') + '.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <h3 style={{ margin: 0 }}>{titulo}</h3>
        <div className="fila tabs" style={{ margin: 0 }}>
          {[['grafico', 'Grafico'], ['tabla', 'Datos'], ['ambos', 'Ambos']].map(([k, t]) => <button key={k} className={modo === k ? 'on' : ''} onClick={() => setModo(k)}>{t}</button>)}
          <button onClick={csv}>Descargar CSV</button>
        </div>
      </div>
      <div className="fila" style={{ fontSize: 13, gap: 14 }}>
        {series.map((s, i) => <label key={s.key} style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={on(s)} onChange={e => setVis({ ...vis, [s.key]: e.target.checked })} /><span style={{ color: s.color || PAL[i % PAL.length], fontWeight: 600 }}>{s.name}</span></label>)}
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={etq} onChange={e => setEtq(e.target.checked)} />Mostrar valores en el grafico</label>
      </div>
      {modo !== 'tabla' && <div style={{ width: '100%', height: altura }}><ResponsiveContainer>
        <LineChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#e6ebf0" strokeDasharray="3 3" /><XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
          <YAxis yAxisId="izq" tick={{ fontSize: 12 }} />{der && <YAxis yAxisId="der" orientation="right" tick={{ fontSize: 12 }} />}
          <Tooltip /><Legend />
          {act.map(s => <Line key={s.key} yAxisId={s.eje === 'der' ? 'der' : 'izq'} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || PAL[series.indexOf(s) % PAL.length]} strokeWidth={s.dash ? 2 : 3} strokeDasharray={s.dash ? '6 4' : undefined} dot={data.length < 40} connectNulls label={etq ? { fontSize: 10, position: 'top' } : false} />)}
        </LineChart></ResponsiveContainer></div>}
      {modo !== 'grafico' && <div style={{ overflow: 'auto', maxHeight: 340, marginTop: 8 }}><Pag><table>
        <thead><tr><th>{xKey}</th>{act.map(s => <th key={s.key}>{s.name}</th>)}</tr></thead>
        <tbody>{data.map(d => <tr key={d[xKey]}><td>{d[xKey]}</td>{act.map(s => <td key={s.key}>{fmt(d[s.key], s)}</td>)}</tr>)}</tbody>
      </table></Pag></div>}
    </div>
  );
}
