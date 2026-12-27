import type { LatLng } from '../data/roadStretches';
import { PROVINCES, readZone, type Parish } from './boundaries';
import type { Drawing } from './cantonDrawing';
import type { Item } from './data';

/** Alertas de un cantón: las que lo nombran y las que cubren toda su provincia. */
export interface CantonAlerts { province: string; canton: string; dpa: string; path: string; named: Item[]; wide: Item[] }

export type AlertLevel = 'severe' | 'some' | 'wide';
/** El color más fuerte es para el peligro, no para la cantidad: basta una alerta grave. */
export const alertLevel = ({ named, wide }: CantonAlerts): AlertLevel => ([...named, ...wide].some((i) => i.severe) ? 'severe' : named.length ? 'some' : 'wide');

const NOWHERE: Parish['geometry'] = { type: 'MultiPolygon', coordinates: [] };

/** Cuántos albergues conocemos en el cantón: cuatro o más, dos o tres, o uno. */
export const shelterLevel = ({ named }: CantonAlerts): 'many' | 'some' | 'wide' => (named.length >= 4 ? 'many' : named.length >= 2 ? 'some' : 'wide');

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Reparte los albergues por el cantón de su ciudad. Si la ciudad no se reconoce, queda solo en la lista. */
export function sheltersByCanton(items: Item[], drawing: Drawing): CantonAlerts[] {
  // Los cantones van al final: Sucre es un cantón y también la cabecera de 24 de Mayo
  const cities = new Map([
    ...drawing.cantons.filter((c) => c.seat).map((c) => [`${c.province}|${plain(c.seat!)}`, c.canton] as const),
    ...drawing.cantons.map((c) => [`${c.province}|${plain(c.canton)}`, c.canton] as const),
  ]);
  const placed = items.flatMap((item) => (item.city && item.provinces.length === 1
    ? [{ ...item, area: undefined, zone: { provinces: item.provinces, text: cities.get(`${item.provinces[0]}|${plain(item.city)}`) ?? item.city } }]
    : []));
  return alertsByCanton(placed, drawing).filter((c) => c.named.length).map((c) => ({ ...c, wide: [] }));
}

/** Reparte las alertas por cantón, con la misma regla con que se pinta una sola (`readZone`). Los que no tienen ninguna no salen. */
export function alertsByCanton(items: Item[], { cantons }: Drawing): CantonAlerts[] {
  const places = new Map<string, Parish[]>();
  for (const { province, canton, dpa, rural } of cantons) {
    const parish = (parroquia: string, tipo: string): Parish => ({ properties: { dpa_parroquia: `${dpa}|${parroquia}`, parroquia, tipo, dpa_canton: dpa, canton }, geometry: NOWHERE });
    places.set(province, [
      ...(places.get(province) ?? []),
      parish(canton, 'cabecera_cantonal'),
      ...rural.split(',').filter(Boolean).map((name) => parish(name, 'rural')),
    ]);
  }
  const found = new Map<string, CantonAlerts>(cantons.map(({ province, canton, dpa, path }) => [dpa, { province, canton, dpa, path, named: [], wide: [] }]));
  for (const item of items) {
    // Un aviso con contorno propio cubre zonas amplias: al elegirlo se ve su contorno
    const zone = item.zone ?? (item.area && { provinces: item.provinces, text: '' });
    if (!zone) continue;
    const { areas } = readZone(zone, zone.provinces.filter((p) => places.has(p)).map((province) => ({ province, parishes: places.get(province)! })));
    for (const { name, parishes } of areas) {
      const list = Object.hasOwn(PROVINCES, name) ? 'wide' : 'named';
      for (const dpa of new Set(parishes.map((p) => p.properties.dpa_canton!))) {
        const at = found.get(dpa)!;
        if (!at.named.includes(item)) at[list].push(item);
      }
    }
  }
  return [...found.values()].filter((c) => c.named.length || c.wide.length);
}

/** Deshace la proyección del dibujo (src/data/ecuadorProvinces.ts) para ponerlo sobre el mapa. */
export function drawingRings({ province, path }: Pick<CantonAlerts, 'province' | 'path'>): LatLng[][] {
  const [scale, west, north] = province === 'Galápagos' ? [31, 91.67, 0.65] : [99.555, 81.01301, 1.434312];
  return path.split('z').filter(Boolean).map((ring) => {
    let [x, y] = [0, 0];
    return ring.slice(1).split('l').map((step) => {
      const [dx, dy] = step.split(' ').map(Number);
      x += dx;
      y += dy;
      return [north - (y - 12) / scale, (x - 12) / scale - west];
    });
  });
}
