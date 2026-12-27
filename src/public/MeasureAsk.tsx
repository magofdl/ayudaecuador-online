import { Button } from './design/ui';

/** Pide permiso para medir. Los dos botones pesan igual, y no contestar cuenta como un no. */
export default function MeasureAsk({ onAnswer }: { onAnswer: (value: 'si' | 'no') => void }) {
  return (
    <section className="pub-ask" aria-labelledby="medir-titulo">
      <div className="pub-wrap pub-ask__in">
        <div>
          <h2 className="pub-ask__title" id="medir-titulo">¿Podemos contar tu visita?</h2>
          <p className="pub-ask__text">Con Google Analytics vemos qué cuesta usar. No enviamos lo que escribes ni tu teléfono. <a href="#privacidad">Más detalles</a></p>
        </div>
        <div className="pub-ask__actions">
          <Button variant="quiet" compact onClick={() => onAnswer('no')}>No, gracias</Button>
          <Button variant="quiet" compact onClick={() => onAnswer('si')}>Sí, acepto</Button>
        </div>
      </div>
    </section>
  );
}
