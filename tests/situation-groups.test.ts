import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alertType, groupAlerts, groupRoads, placesOf } from '../src/lib/situationGroups.ts';
import { joinAlerts } from '../src/lib/reviewedSituation.ts';
import type { SituationAlert, SituationRoad } from '../src/lib/situation.ts';

const alert = (title: string, city = '', updatedAt = '2026-12-25T12:00:00-05:00') => ({ id: title, title, city, updatedAt }) as SituationAlert;
const road = (title: string, province: string, stateLabel: string, city = '') =>
  ({ id: title, title, province, stateLabel, city, detail: '', status: 'en_evaluacion', updatedAt: '2026-12-25T12:00:00-05:00' }) as SituationRoad;

describe('la tabla de «Tu provincia»', () => {
  it('reconoce el tipo por el título', () => {
    const expected: [string, string][] = [
      ['Quinindé: río desbordado en la parroquia Cube', 'Ríos desbordados'],
      ['Balance nacional: 23 ríos desbordados y 29 en aumento', 'Ríos desbordados'],
      ['Esmeraldas: deslizamientos con viviendas colapsadas', 'Deslizamientos'],
      ['Portoviejo: piden evacuar por riesgo de deslizamiento', 'Evacuación'],
      ['Barrios inundados en la ciudad de Esmeraldas', 'Inundaciones'],
      ['Esmeraldas: agua acumulada en la planta de agua potable', 'Luz y agua potable'],
      ['Mareas altas con lluvia: riesgo de inundación en la Costa', 'Lluvia y mareas'],
      ['Advertencia INAMHI N.º 94 por lluvias', 'Lluvia y mareas'],
    ];
    for (const [title, type] of expected) assert.equal(alertType(title), type, title);
  });

  it('no pierde ninguna alerta, aunque no reconozca el tipo', () => {
    const items = [alert('Algo que no conocemos'), alert('Atacames: desbordado el río', 'Atacames'), alert('Muisne: desbordados dos ríos', 'Muisne', '2026-12-26T08:00:00-05:00')];
    const groups = groupAlerts(items);
    assert.deepEqual(groups.map((g) => [g.label, g.items.length, g.note]), [['Ríos desbordados', 2, 'Atacames, Muisne'], ['Otros avisos', 1, '']]);
    assert.equal(groups[0].latest, '2026-12-26T08:00:00-05:00');
  });

  it('resume los lugares sin repetirlos', () => {
    assert.equal(placesOf([{ city: 'Balzar, Colimes, Milagro, Naranjal, Palestina' }, { city: 'Balzar' }]), 'Balzar, Colimes, Milagro y 2 más');
    assert.equal(placesOf([{ city: 'Pallatanga' }, { city: 'km 83' }, { city: 'Paute y Girón' }, {}]), 'Pallatanga, Paute, Girón');
  });

  it('prefiere el cantón que nombra el título, sin confundirlo con una frase', () => {
    const item = (title: string, city: string, province = 'Esmeraldas') => ({ id: title, title, city, sub: '', provinces: [province], facts: [], point: null, at: '', freshHours: 6, source: null });
    const cities = joinAlerts([], [item('Quinindé: río desbordado', 'Cube'), item('Mareas altas con lluvia: riesgo', 'Costa'), item('Guayas: 13 desbordamientos', 'Balzar, Colimes', 'Guayas')]).map((a) => a.city);
    assert.deepEqual(cities, ['Quinindé', 'Costa', 'Balzar, Colimes']);
  });

  it('separa las vías por estado en una provincia y por provincia en el país', () => {
    const items = [road('A', 'Manabí', 'Con problemas'), road('B', 'Esmeraldas', 'Cerrada', 'Atacames'), road('C', 'Esmeraldas', 'Con problemas', 'Muisne'), road('D', 'Manabí', 'Con problemas')];
    assert.deepEqual(groupRoads(items.slice(1, 3), 'Esmeraldas').map((g) => [g.label, g.items.length, g.note]), [['Cerradas', 1, 'Atacames'], ['Con problemas', 1, 'Muisne']]);
    assert.deepEqual(groupRoads(items, '').map((g) => [g.label, g.items.length, g.note]), [['Esmeraldas', 2, '1 cerrada'], ['Manabí', 2, 'Ninguna cerrada']]);
  });
});
