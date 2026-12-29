import { useState, useMemo } from 'react';
import { HashRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Ctx, useApp, useBase, ToastProvider } from './hooks.jsx';
import { crearSesion, puede, oficinasVisibles } from './lib/permisos.js';
import { modoDatos, db } from './data/index.js';
import { Aviso, Cargando } from './ui.jsx';
import Login from './pages/Login.jsx';
import Panel from './pages/Panel.jsx';
import Ingresos from './pages/Ingresos.jsx';
import Produccion from './pages/Produccion.jsx';
import Historico from './pages/Historico.jsx';
import Eda from './pages/Eda.jsx';
import Oficinas from './pages/Oficinas.jsx';
import Brigadas from './pages/Brigadas.jsx';
import Operadores from './pages/Operadores.jsx';
import Personal from './pages/Personal.jsx';
import Cargar from './pages/Cargar.jsx';
import Catalogo from './pages/Catalogo.jsx';
import Configuracion from './pages/Configuracion.jsx';

const KEY = 'segip_ops_sesion';

function Marco({ sesion, salir }) {
  const { base } = useApp();
  const admin = puede(sesion, 'excel.cargar');
  const enlaces = [
    ['Control', [['/', 'Panel nacional'], ['/ingresos', 'Ingreso de produccion'], ['/produccion', 'Produccion'], ['/eda', 'Cajeros EDA'], ['/historico', 'Historico']]],
    ['Red', [['/oficinas', 'Oficinas'], ['/brigadas', 'Brigadas'], ['/operadores', 'Operadores'], ['/personal', 'Personal y puestos']]],
    ['Datos', [admin && ['/cargar', 'Cargar Excel'], ['/catalogo', 'Catalogo'], puede(sesion, 'config.editar') && ['/config', 'Configuracion']]],
  ];
  return (
    <div className="app">
      <nav className="lateral">
        <img src="./segip-logo.png" alt="SEGIP" />
        {enlaces.map(([g, ls]) => <div key={g}><div className="grupo">{g}</div>{ls.filter(Boolean).map(([a, t]) => <NavLink key={a} to={a} end={a === '/'}>{t}</NavLink>)}</div>)}
        <div className="pie">
          <b>{sesion.nombre}</b><br />{sesion.puestoNombre}<br />
          {sesion.rol === 'departamental' && <>Dep. {sesion.dep}<br /></>}
          <div style={{ marginTop: 6 }}><button className="chico sec" onClick={salir}>Cambiar de usuario</button></div>
          <div style={{ marginTop: 6 }}>Datos: <b>{modoDatos}</b>{modoDatos === 'demo' && puede(sesion, 'datos.reiniciar') && <> · <button className="enlace" onClick={() => { if (window.confirm('Se borran los cambios y vuelven los datos de prueba. Continuar?')) db.reiniciar(); }}>reiniciar</button></>}</div>
        </div>
      </nav>
      <main className="contenido">
        <Routes>
          <Route path="/" element={<Panel />} />
          <Route path="/ingresos" element={<Ingresos />} />
          <Route path="/produccion" element={<Produccion />} />
          <Route path="/eda" element={<Eda />} />
          <Route path="/historico" element={<Historico />} />
          <Route path="/oficinas" element={<Oficinas />} />
          <Route path="/brigadas" element={<Brigadas />} />
          <Route path="/operadores" element={<Operadores />} />
          <Route path="/personal" element={<Personal />} />
          <Route path="/cargar" element={admin ? <Cargar /> : <Navigate to="/" />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/config" element={puede(sesion, 'config.editar') ? <Configuracion /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const base = useBase();
  const [guardada, setGuardada] = useState(() => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; } });
  const sesion = useMemo(() => {
    if (!base || base.error || !guardada) return null;
    const p = base.personas.find((x) => x.id === guardada.personaId);
    const a = base.asignaciones.find((x) => x.id === guardada.asignacionId);
    return p && a ? crearSesion(p, a, base.puestos.find((x) => x.codigo === a.puesto)) : null;
  }, [base, guardada]);
  const entrar = (personaId, asignacionId) => { const g = { personaId, asignacionId }; try { sessionStorage.setItem(KEY, JSON.stringify(g)); } catch { /* sin almacenamiento */ } setGuardada(g); };
  const salir = () => { try { sessionStorage.removeItem(KEY); } catch { /* nada */ } setGuardada(null); };

  if (!base) return <div className="login"><Cargando /></div>;
  if (base.error) return <div className="login"><div className="tarjeta"><Aviso tipo="error">No se pudo leer la base de datos: {base.error}</Aviso></div></div>;
  const ctx = { base, sesion, oficinasVisibles: sesion ? oficinasVisibles(sesion, base.oficinas) : [] };
  return (
    <ToastProvider>
      <Ctx.Provider value={ctx}>
        <HashRouter>{sesion ? <Marco sesion={sesion} salir={salir} /> : <Login base={base} entrar={entrar} />}</HashRouter>
      </Ctx.Provider>
    </ToastProvider>
  );
}
