import { normalizeText, type SituationAlert, type SituationRoad } from './situation';

/** Una fila de la tabla: un tipo de alerta, el estado de una vía o una provincia. */
export interface SituationGroup<T> {
  key: string;
  label: string;
  /** Dónde pasa o, en una provincia, cuántas vías hay de cada estado. */
  note: string;
  latest: string;
  items: T[];
}

/** El orden importa: gana el primero que coincide. Se busca en el título, que dice lo principal. */
const ALERT_TYPES: [label: string, test: RegExp][] = [
  ['Evacuación', /evacu/],
  ['Deslizamientos', /desliz|derrumb|aluvi/],
  ['Luz y agua potable', /agua potable|cortes? .*(luz|energia|electric|agua)|sin (luz|agua)\b/],
  ['Lluvia y mareas', /marea|pleamar|oleaje|advertencia|tormenta|lluvias (intensas|fuertes)|inamhi/],
  ['Ríos desbordados', /desbord|\brios?\b|\besteros?\b/],
  ['Inundaciones', /inund|anegad|calles con agua/],
];
const OTHER = 'Otros avisos';

export const alertType = (title: string): string => {
  const text = normalizeText(title);
  return ALERT_TYPES.find(([, test]) => test.test(text))?.[0] ?? OTHER;
};

/** Lugares sin repetir. Un kilómetro o «varios tramos» no le dice a nadie dónde es. */
export function placesOf(items: { city?: string }[], max = 3): string {
  const names = new Map<string, string>();
  for (const { city = '' } of items) {
    for (const name of city.split(/\s*(?:[,/]|\sy\s)\s*/)) {
      if (name && !/\d|tramos|destino/i.test(name)) names.set(normalizeText(name), name);
    }
  }
  const all = [...names.values()];
  // «y 1 más» ocupa lo mismo que el nombre
  if (all.length <= max + 1) return all.join(', ');
  return `${all.slice(0, max).join(', ')} y ${all.length - max} más`;
}

const newest = (items: { updatedAt: string }[]) =>
  items.reduce((last, { updatedAt }) => ((Date.parse(updatedAt) || 0) > (Date.parse(last) || 0) ? updatedAt : last), '');

function groupBy<T extends { updatedAt: string }>(items: T[], label: (item: T) => string, note: (items: T[]) => string): SituationGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(label(item), [...(groups.get(label(item)) ?? []), item]);
  return [...groups].map(([name, list]) => ({ key: normalizeText(name), label: name, note: note(list), latest: newest(list), items: list }));
}

/** Por tipo, en el orden de la lista de arriba. Lo que no se reconoce no se pierde: va en «Otros avisos». */
export function groupAlerts(items: SituationAlert[]): SituationGroup<SituationAlert>[] {
  const order = [...ALERT_TYPES.map(([label]) => label), OTHER];
  return groupBy(items, (alert) => alertType(alert.title), placesOf)
    .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
}

const CLOSED = 'Cerradas';
const stateOf = (road: SituationRoad) => {
  if (road.status === 'reportado') return 'Por confirmar';
  const closed = road.stateLabel ? road.stateLabel === 'Cerrada' : /\b(cerrad[oa]|cierre)\b/i.test(`${road.title} ${road.detail}`);
  return closed ? CLOSED : 'Con problemas';
};
const count = (items: SituationRoad[], state: string) => items.filter((road) => stateOf(road) === state).length;

/** En una provincia, por estado. En todo el país, por provincia, con la que tiene más vías cerradas arriba. */
export function groupRoads(items: SituationRoad[], province: string): SituationGroup<SituationRoad>[] {
  if (province) {
    const order = [CLOSED, 'Con problemas', 'Por confirmar'];
    return groupBy(items, stateOf, placesOf).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  }
  return groupBy(items, (road) => road.province || 'Sin provincia', (list) => {
    const closed = count(list, CLOSED);
    if (!closed) return 'Ninguna cerrada';
    return closed === 1 ? '1 cerrada' : `${closed} cerradas`;
  }).sort((a, b) => count(b.items, CLOSED) - count(a.items, CLOSED) || b.items.length - a.items.length || a.label.localeCompare(b.label, 'es'));
}
