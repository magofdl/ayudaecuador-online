import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { isOld } from './data';
import { asShelter } from './help';
import { ItemList } from './ItemList';

/**
 * Primero lo que alguien confirmó hace poco. Lo demás no se esconde, porque un albergue suele durar semanas,
 * pero va aparte y dice por qué.
 */
export function ShelterList({ items: all, selected, ...rest }: ComponentProps<typeof ItemList>) {
  // En «Dónde hay ayuda» también vienen los centros, que no son albergues
  const items = all.map((i) => (i.gives && !i.dated ? i : asShelter(i)));
  const recent = items.filter((i) => !isOld(i));
  const older = items.filter(isOld);
  const list = { selected, ...rest };
  return (
    <>
      {!!recent.length && <ItemList items={recent} {...list} />}
      {!!older.length && (
        <details className="pub-older" open={!recent.length || older.some((i) => i.id === selected)}>
          <summary>
            {older.length === 1 ? '1 albergue sin confirmar' : `${older.length} albergues sin confirmar`} en los últimos 2 días
            <ChevronDown size={24} aria-hidden="true" />
          </summary>
          <p className="pub-prose">Estaban abiertos cuando lo publicó la fuente y pueden seguir así, pero nadie lo ha vuelto a confirmar. Pregunta antes de ir.</p>
          <ItemList items={older} {...list} />
        </details>
      )}
    </>
  );
}
