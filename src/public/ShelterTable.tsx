import { ChevronRight } from 'lucide-react';
import { placesOf } from '../lib/situationGroups';
import { formatDay, type Item } from './data';

/** Desde cuántos albergues conviene elegir primero la provincia. */
export const MANY_SHELTERS = 10;

const MONTHS_SHORT = / de (\p{L}{3})\p{L}*$/u;

/** Una fila por provincia, con la que más albergues tiene arriba. */
export function byProvince(items: Item[]) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const name = item.provinces[0] ?? '';
    if (name) groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return [...groups]
    .map(([province, list]) => ({
      province,
      count: list.length,
      places: placesOf(list),
      latest: list.reduce((last, i) => ((Date.parse(i.at) || 0) > (Date.parse(last) || 0) ? i.at : last), ''),
    }))
    .sort((a, b) => b.count - a.count || a.province.localeCompare(b.province, 'es'));
}

/** Con decenas de albergues en el país, una lista no dice dónde hay uno cerca. Se toca la provincia y salen los suyos. */
export function ShelterTable({ items, onProvince }: { items: Item[]; onProvince: (province: string) => void }) {
  return (
    <table className="pub-groups">
      <caption className="pub-groups__caption">Albergues por provincia</caption>
      <thead>
        <tr><th scope="col">Provincia</th><th scope="col">Cuántos</th><th scope="col">Último</th></tr>
      </thead>
      <tbody>
        {byProvince(items).map((row) => (
          <tr className="pub-groups__row" key={row.province}>
            <th scope="row">
              <button type="button" onClick={() => onProvince(row.province)}>
                {row.province} {row.places && <span className="pub-groups__note">{row.places}</span>}
              </button>
            </th>
            <td className="pub-groups__count">{row.count}</td>
            <td className="pub-groups__when">
              {row.latest && <time dateTime={row.latest}>{formatDay(row.latest).replace(MONTHS_SHORT, ' $1')}</time>}
              <ChevronRight size={24} aria-hidden="true" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
