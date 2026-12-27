import { Camera, ChevronRight, HandHeart, LifeBuoy, MapPin, Package, type LucideIcon } from 'lucide-react';
import HomeMore, { Situation } from './HomeMore';

function Door({ to, icon: Icon, name, sub }: { to: string; icon: LucideIcon; name: string; sub: string }) {
  return (
    <li>
      <a className="pub-door" href={`#${to}`}>
        <Icon size={26} strokeWidth={2.25} aria-hidden="true" />
        <span>
          <span className="pub-news__name">{name}</span>
          <span className="pub-door__sub">{sub}</span>
        </span>
        <ChevronRight size={22} strokeWidth={2.25} aria-hidden="true" />
      </a>
    </li>
  );
}

/** Dos partes con los mismos nombres del menú de abajo: Ayuda e Información. Una sola acción principal. */
export default function Home() {
  return (
    <>
      <div className="pub-home">
        <div className="pub-home__ask">
          <h1 className="pub-home__title" tabIndex={-1}>¿Qué necesitas?</h1>
          <p className="pub-home__lead">Por las inundaciones en Ecuador. Gratis y sin registro.</p>
        </div>
        <section className="pub-home__help" aria-labelledby="inicio-ayuda">
          <h2 className="pub-h2 pub-home__part" id="inicio-ayuda"><HandHeart size={26} strokeWidth={2.25} aria-hidden="true" /> Ayuda</h2>
          <nav aria-label="Qué quieres hacer">
            <a className="pub-sign pub-sign--ayuda" href="#ayuda">
              <LifeBuoy size={44} strokeWidth={2} aria-hidden="true" />
              <span>
                <span className="pub-sign__name">Necesito ayuda</span>
                <span className="pub-sign__sub">Agua, comida, medicinas o techo</span>
              </span>
            </a>
            <ul>
              <Door to="donde-hay-ayuda" icon={MapPin} name="Dónde hay ayuda" sub="Albergues y lugares donde la entregan" />
              <Door to="donar" icon={Package} name="Quiero donar" sub="Dónde y qué llevar" />
              <Door to="reportar" icon={Camera} name="Reportar" sub="Una vía cerrada o un daño" />
            </ul>
          </nav>
          <p className="pub-home__track">¿Ya pediste ayuda? <a href="#seguimiento">Consultar mi pedido</a></p>
        </section>
        <Situation />
      </div>
      <HomeMore />
    </>
  );
}
