import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { formatStamp } from '../lib/situation';
import { HELP_HOURS, HELP_TYPES, helpWindow, type CenterHelp, type HelpType } from '../types/centerHelp';
import { Actions, Button, Check, Fields, LoadError, Notice, Section, Skeleton, Status, TextAreaField, TextField } from './ui/admin';

export type OwnHelp = CenterHelp & { expires_at: string; current: boolean };
type Draft = Pick<CenterHelp, 'types' | 'hours' | 'notes'>;

const draftOf = (help: OwnHelp | null): Draft => (help ? { types: help.types, hours: help.hours, notes: help.notes } : { types: [], hours: '', notes: '' });
const same = (a: Draft, b: Draft) => a.hours.trim() === b.hours && a.notes.trim() === b.notes && [...a.types].sort().join() === [...b.types].sort().join();

/** Lo que el centro entrega a la gente. Se confirma cada día con un toque; si nadie lo hace, deja de salir. */
export default function CenterHelpForm({ load, save, closed, busy }: {
  load: () => Promise<OwnHelp | null>;
  /** `null` lo retira. Devuelve si se guardó. */
  save: (gives: Draft | null, done: string) => Promise<boolean>;
  closed: boolean;
  busy: boolean;
}) {
  const [help, setHelp] = useState<OwnHelp | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft>(draftOf(null));

  const read = useCallback(async (keepDraft = false) => {
    setFailed(false);
    try {
      const found = await load();
      setHelp(found);
      if (!keepDraft) setDraft(draftOf(found));
    } catch {
      setFailed(true);
    }
    // `load` cambia en cada dibujo, pero siempre pide este mismo centro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => void read(), [read]);

  // El gestor puede dejar el formulario abierto durante todo el turno. No recargamos su borrador.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!help?.current) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [help]);
  const phase = help?.current ? helpWindow(help.expires_at, now) : 'expired';
  const current = phase !== 'expired';

  const publish = async (e: FormEvent) => {
    e.preventDefault();
    if (await save(draft, 'Publicado: ya sale en «Dónde hay ayuda».')) await read();
  };
  // Confirmar repite lo publicado, no lo que esté a medio escribir
  const renew = async () => { if (await save(draftOf(help!), current ? 'Confirmado: sigue en «Dónde hay ayuda».' : 'Confirmado: vuelve a salir en «Dónde hay ayuda».')) await read(true); };
  const withdraw = async () => { if (await save(null, 'Listo: ya no sale en «Dónde hay ayuda».')) await read(); };

  return (
    <Section
      title="Qué entrega a la gente"
      hint={`Sale en «Dónde hay ayuda», para quien la necesita. No es lo mismo que recibir donaciones. Confírmalo cada día: a las ${HELP_HOURS} horas sin confirmar deja de salir.`}
    >
      {failed ? <LoadError what="lo que entrega" onRetry={() => void read()} /> : help === undefined ? <Skeleton rows={2} /> : (
        <>
          {help ? (
            <>
              <div className="pub-stack" style={{ gap: '0.25rem' }}>
                <div>{current && !closed ? <Status tone="success">Se ve en público</Status> : <Status tone="warn">No se ve en público</Status>}</div>
                <p>
                  {/* La hora termina en «p. m.»: por eso va en medio de la frase o al final de una sin punto. */}
                  {current && !closed ? `Desde el ${formatStamp(help.confirmed_at)} hasta el ${formatStamp(help.expires_at)}`
                    : current ? 'El centro está cerrado: vuelve a salir cuando lo abras.'
                      : `Desde el ${formatStamp(help.confirmed_at)} nadie lo confirma. Si sigue igual, confírmalo y vuelve a salir.`}
                </p>
              </div>
              {!closed && phase === 'expiring' && (
                <Notice tone="warn" title="La publicación está por vencer" live="status">
                  <p>Revisa lo que entregas y el horario. Si nada cambió, pulsa «Sigue igual». Si se agotó, pulsa «Ya no se entrega».</p>
                </Notice>
              )}
              <Actions>
                <Button busy={busy} onClick={() => void renew()}>Sigue igual</Button>
                <Button variant="quiet" busy={busy} onClick={() => void withdraw()}>Ya no se entrega</Button>
              </Actions>
            </>
          ) : <p>Este centro no sale como lugar para recibir ayuda.</p>}
          <form onSubmit={(e) => void publish(e)}>
            <Fields>
              <fieldset className="pub-field">
                <legend className="pub-label">Aquí se entrega</legend>
                {HELP_TYPES.map((t) => (
                  <Check key={t.id} label={t.words.charAt(0).toUpperCase() + t.words.slice(1)} checked={draft.types.includes(t.id)} onChange={(e) => {
                    const on = e.target.checked;
                    setDraft((d) => ({ ...d, types: on ? [...d.types, t.id] : d.types.filter((id: HelpType) => id !== t.id) }));
                  }} />
                ))}
              </fieldset>
              <TextField label="A qué hora se entrega" placeholder="Todos los días, de 9:00 a 13:00" required minLength={3} maxLength={120} value={draft.hours} onChange={(e) => setDraft((d) => ({ ...d, hours: e.target.value }))} />
              <TextAreaField label="Qué hay que saber (opcional)" hint="Por ejemplo, qué llevar o cuánto dan por familia. Lo ve cualquiera: no pongas nombres, teléfonos ni correos." rows={3} maxLength={240} value={draft.notes} onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))} />
              <div><Button type="submit" variant={help ? 'quiet' : 'primary'} busy={busy} disabled={!draft.types.length || (!!help && same(draft, draftOf(help)))}>{help ? 'Guardar cambios' : 'Publicar'}</Button></div>
            </Fields>
          </form>
        </>
      )}
    </Section>
  );
}
