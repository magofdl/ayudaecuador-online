import { useEffect, useState } from 'react';
import { Check, Package, TriangleAlert } from 'lucide-react';
import { LoadError, Notice } from './design/ui';
import { DONOR_STATUS, readLabel, type DonationLabel } from './myDonations';

/** Muchos centros ya llevan su provincia en el nombre. */
export const destination = ({ center, province }: DonationLabel) => (center.includes(province) ? center : `${center}, ${province}`);

/** Dónde va una donación, para quien la envió o quien escanea la caja. */
export function DonationStatus({ folio, onLabel }: { folio: string; onLabel?: (label: DonationLabel) => void }) {
  const [label, setLabel] = useState<DonationLabel | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const active = new AbortController();
    setLabel(undefined);
    setFailed(false);
    readLabel(folio, active.signal).then((found) => {
      if (active.signal.aborted) return;
      setLabel(found);
      if (found) onLabel?.(found);
    }, () => !active.signal.aborted && setFailed(true));
    return () => active.abort();
  }, [folio, attempt]);

  if (failed) return <LoadError what="el estado de la donación" onRetry={() => setAttempt((n) => n + 1)} />;
  if (label === undefined) return <p role="status">Buscando la donación…</p>;
  if (!label) return <Notice tone="warn" icon={TriangleAlert} title="No encontramos esta donación" live="status"><p>Revisa el código {folio}.</p></Notice>;
  const { title, arrived } = DONOR_STATUS[label.status];
  return (
    <Notice tone={arrived ? 'success' : 'info'} icon={arrived ? Check : Package} title={title} live="status">
      <p>{arrived ? 'La recibió' : 'Destino'}: {destination(label)}.</p>
      <p>{arrived ? 'Gracias por ayudar.' : 'Esto cambia cuando el centro escanea el código.'}</p>
    </Notice>
  );
}
