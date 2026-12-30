import logoImg from '../assets/segip-logo.png';
import { useState, useEffect } from 'react';
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth, ROLES } from '../lib/auth';
import { Icon, Esqueleto } from './ui';
import { rutaPermitida } from '../operaciones/store';
import QuienOps from '../operaciones/quien';
const MENU = [
  ['Resumen', [['/panel', 'Panel nacional', 'home', ['admin']], ['/produccion-diaria', 'Ingresos de operaciones', 'upload', ['admin', 'jefe', 'operador']], ['/mi-dia', 'Mi producción', 'user', ['operador']]]],
  ['Oficinas', [['/oficinas', 'Oficinas', 'building', ['admin', 'jefe']], ['/red', 'Oficinas y mapa', 'pin', ['admin', 'jefe', 'operador']], ['/brigadas', 'Brigadas', 'arrow', ['admin', 'jefe', 'operador']]]],
  ['Personal', [['/operadores', 'Operadores', 'users', ['admin', 'jefe']], ['/personal', 'Personal y puestos', 'users', ['admin', 'jefe', 'operador']]]],
  ['Producción', [['/eda', 'Cajeros EDA', 'card', ['admin', 'jefe']], ['/historico', 'Histórico', 'clock', ['admin', 'jefe']]]],
  ['Datos', [['/datos-reales', 'Datos reales', 'database', ['admin']], ['/cargar', 'Cargar Excel', 'upload', ['admin', 'jefe']], ['/catalogo', 'Catálogo', 'book', ['admin']], ['/config-ops', 'Configuración', 'shield', ['admin']]]],
];
export default function Layout() {
  const { rol, salir } = useAuth();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const [listo, setListo] = useState(true);
  useEffect(() => {
    setMenu(false); setListo(false); window.scrollTo(0, 0);
    const t = setTimeout(() => setListo(true), 260);
    return () => clearTimeout(t);
  }, [loc.pathname]);
  if (!rol) return <Navigate to="/login" replace />;
  let act = null;
  MENU.forEach(([g, items]) => items.forEach(m => {
    if ((loc.pathname === m[0] || loc.pathname.startsWith(m[0] + '/')) && (!act || m[0].length > act.to.length)) act = { to: m[0], txt: m[1], grupo: g };
  }));
  return (
    <div className={'app' + (menu ? ' abierto' : '')}>
      <div className="progreso" key={loc.pathname} />
      <div className="velo" onClick={() => setMenu(false)} />
      <nav className="side">
        <div className="marca"><div className="logo-pad"><img src={logoImg} alt="SEGIP" /></div></div>
        {MENU.map(([t, items]) => { const v = items.filter(m => m[3].includes(rol) && rutaPermitida(m[0])); return v.length ? (
          <div key={t} className="grupo"><div className="gtit">{t}</div>
            {v.map(([to, txt, ic]) => <NavLink key={to} to={to} end><Icon n={ic} s={17} />{txt}</NavLink>)}
          </div>) : null; })}
      </nav>
      <div className="main">
        <header className="top">
          <button className="burger" onClick={() => setMenu(m => !m)} aria-label="Menú"><Icon n="menu" /></button>
          <div className="mig">Operaciones<span>/</span><b>{act ? act.txt : ''}</b></div>
          <span className="acciones">
            <QuienOps rol={rol} />
            <button className="btn sec" onClick={salir}><Icon n="logout" s={15} /><span className="txt">Cambiar de usuario</span></button>
          </span>
        </header>
        <div className="cont">
          {act && <div className="eyebrow"><i />{act.grupo}</div>}
          {listo ? <div key={loc.pathname} className="pagina"><Outlet /></div> : <Esqueleto />}
        </div>
      </div>
    </div>
  );
}
