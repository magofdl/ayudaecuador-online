import { useRef, useState, type ChangeEvent } from 'react';
import { FileText } from 'lucide-react';
import { compare, describeShelter, readBulletin, type BulletinShelter, type Comparison } from '../lib/bulletin';
import { Button, Check, Fields, List, Notice, Row, Section, TextField } from './ui/admin';

interface Reading extends Comparison { announced: number | null; open: number }

const place = (s: BulletinShelter) => [s.parish, s.canton, s.province].filter((v, i, all) => v && all.indexOf(v) === i).join(', ');
const people = (s: BulletinShelter) => (s.people === null ? 'Sin número de personas' : `${s.people} personas`);
const key = (s: BulletinShelter) => `${s.page}-${s.row}`;

/** El PDF se lee en este equipo. A la cola solo llegan las filas que la persona deja marcadas. */
export default function BulletinReader({ onSent }: { onSent: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState<'read' | 'send' | null>(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  async function read(e: ChangeEvent<HTMLInputElement>) {
    const pdf = e.target.files?.[0];
    e.target.value = '';
    if (!pdf) return;
    setBusy('read');
    setError('');
    setSent('');
    setReading(null);
    setSkip(new Set());
    try {
      const [{ readPdf }, res] = await Promise.all([import('../lib/readPdf'), fetch('/api/v1/intake?curation_state=aprobado')]);
      if (!res.ok) throw new Error('published');
      const bulletin = readBulletin(await readPdf(pdf));
      const { shelters, announced } = bulletin;
      const open = shelters.filter((s) => s.status === 'abierto').length;
      if (!shelters.length) {
        setError('No pudimos leer una tabla de albergues en ese PDF. Funciona con el informe nacional de Gestión de Riesgos; algunos provinciales usan otro formato.');
        return;
      }
      const published = ((await res.json()).items ?? []).filter((i: { category: string }) => i.category === 'albergue');
      setReading({ ...compare(bulletin, published), announced, open });
    } catch (err) {
      setError(err instanceof Error && err.message === 'published'
        ? 'No pudimos cargar los albergues publicados para comparar. Inténtalo otra vez.'
        : 'No pudimos leer ese archivo. Revisa que sea un PDF y que se abra bien.');
    } finally {
      setBusy(null);
    }
  }

  const chosen = reading?.missing.filter((s) => !skip.has(key(s))) ?? [];
  const source = URL.canParse(link.trim()) && link.trim().startsWith('https://') ? new URL(link.trim()).href.replace(/#.*$/, '') : '';

  async function send() {
    if (!source) {
      setError('Pega el enlace del boletín. Cada dato lleva su fuente.');
      return;
    }
    setBusy('send');
    setError('');
    const done = new Set(skip);
    let count = 0;
    for (const s of chosen) {
      try {
        const res = await fetch('/api/v1/intake', {
          method: 'POST',
          // La misma fila del mismo boletín no entra dos veces
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `boletin:${source}:${key(s)}`.slice(-190) },
          body: JSON.stringify({
            raw_input: describeShelter(s), category: 'albergue', province: s.province, city: s.canton,
            address_or_ref: [s.name, s.parish && `parroquia ${s.parish}`].filter(Boolean).join(', '),
            // Abre el PDF en su página. La fila lo distingue de los demás del mismo boletín.
            source_url: `${source}#page=${s.page}&fila=${s.row}`,
          }),
        });
        if (!res.ok) break;
        done.add(key(s));
        count += 1;
      } catch {
        break;
      }
    }
    setBusy(null);
    if (count) {
      setSent(`${count === 1 ? 'Enviamos 1 albergue' : `Enviamos ${count} albergues`} a «Por revisar».`);
      setReading((r) => r && { ...r, missing: r.missing.filter((s) => !done.has(key(s)) || skip.has(key(s))) });
      onSent();
    }
    if (count < chosen.length) setError(`Faltaron ${chosen.length - count}. Siguen marcados: inténtalo otra vez.`);
  }

  const partial = reading && reading.announced !== null && reading.announced !== reading.open;
  return (
    <Section title="Leer un boletín en PDF" hint="Compara los albergues del informe de Gestión de Riesgos con los publicados. Se lee en este equipo: el archivo no se envía.">
      <Fields>
        <input ref={file} type="file" accept="application/pdf" onChange={read} hidden aria-label="Boletín en PDF" />
        <div><Button variant="quiet" icon={FileText} busy={busy === 'read'} onClick={() => file.current?.click()}>{busy === 'read' ? 'Leyendo…' : 'Elegir PDF'}</Button></div>
        {error && <Notice tone="danger" title={error} live="alert" />}
        {sent && <Notice tone="success" title={sent} live="status" />}
        {reading && (
          <>
            <Notice
              tone={partial ? 'warn' : 'info'}
              live="status"
              title={partial
                ? `El boletín dice ${reading.announced} albergues abiertos y leímos ${reading.open}`
                : `Leímos ${reading.open} albergues abiertos. ${reading.same} ya están publicados`}
            >
              {partial && 'Compáralo con el PDF antes de seguir.'}
            </Notice>
            {reading.closed.length > 0 && (
              <div>
                <h3 className="pub-h3">Cerraron y siguen publicados</h3>
                <p className="pub-hint">Compruébalo y ciérralos en «Publicados».</p>
                <List label="Cerraron y siguen publicados">
                  {reading.closed.map(({ shelter, item }) => <Row key={item.id} title={item.title} meta={`En el boletín: ${shelter.name}. Página ${shelter.page}, fila ${shelter.row}`} />)}
                </List>
              </div>
            )}
            {reading.missing.length > 0 ? (
              <fieldset className="adm-fields">
                <legend><strong className="pub-h3">Abiertos que no están publicados</strong></legend>
                {reading.missing.map((s) => (
                  <Check
                    key={key(s)}
                    checked={!skip.has(key(s))}
                    onChange={(e) => {
                      const next = new Set(skip);
                      if (e.target.checked) next.delete(key(s));
                      else next.add(key(s));
                      setSkip(next);
                    }}
                    label={<><strong>{s.name}</strong><br />{place(s)}. {people(s)}</>}
                  />
                ))}
                <TextField label="Enlace del boletín" type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
                <div><Button busy={busy === 'send'} disabled={!chosen.length} onClick={send}>{`Enviar ${chosen.length} a revisión`}</Button></div>
              </fieldset>
            ) : <p>No falta ninguno.</p>}
          </>
        )}
      </Fields>
    </Section>
  );
}
