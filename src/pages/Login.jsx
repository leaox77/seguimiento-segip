import logoImg from '../assets/segip-logo.png';
import IngresoOps from '../operaciones/ingreso';
import { Icon } from '../components/ui';

export default function Login() {
  return (
    <div className="login">
      <div className="login-izq">
        <div className="marca"><div className="logo-pad"><img src={logoImg} alt="SEGIP" /></div></div>
        <div className="login-med">
          <div className="eyebrow eyeb-claro"><i />Gestión operativa · Bolivia</div>
          <h1>Control de oficinas SEGIP</h1>
          <p>Supervisa la emisión de documentos, la productividad y el reporte diario de la red de oficinas.</p>
          <svg className="deco" viewBox="0 0 340 190" fill="none" stroke="#fff">
            <rect x="6" y="6" width="328" height="178" rx="26" strokeOpacity=".06" />
            <rect x="26" y="22" width="288" height="146" rx="22" strokeOpacity=".08" />
            <rect x="46" y="38" width="248" height="114" rx="18" strokeOpacity=".11" />
            <rect x="66" y="54" width="208" height="82" rx="14" strokeOpacity=".15" />
            <rect x="140" y="62" width="60" height="66" rx="12" fill="#1c4a74" strokeOpacity=".4" />
            <g transform="translate(155 80) scale(1.25)" stroke="#cfe2f3" strokeWidth="1.4"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M6 10h4 M6 14h7 M15 10h3" /></g>
            <path d="M10 120v40a8 8 0 0 0 8 8h60" stroke="#F18624" strokeWidth="2" strokeOpacity=".9" />
          </svg>
        </div>
        <div className="pie-izq"><i />Estado Plurinacional de Bolivia</div>
      </div>
      <div className="login-der">
        <div className="login-form">
          <div className="eyebrow"><Icon n="shield" s={14} />Acceso institucional</div>
          <h1>Iniciar sesión</h1>
        <IngresoOps />
          <div className="nota-pie"><Icon n="shield" s={13} />Solo para personal autorizado del SEGIP</div>
        </div>
      </div>
    </div>
  );
}
