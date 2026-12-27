import assert from 'node:assert/strict';
import { it } from 'node:test';
import { shelterKind, shelterName } from '../src/public/shelterLook.ts';

it('un albergue se nombra por su edificio, sin repetir «Albergue en…»', () => {
  const cases: [title: string, name: string, kind: string][] = [
    ['Albergue en la Escuela La Inmaculada', 'Escuela La Inmaculada', 'Escuela'],
    ['Refugio en la antigua escuela de San Fernando', 'Antigua escuela de San Fernando', 'Escuela'],
    ['Albergue en el Coliseo 3000', 'Coliseo 3000', 'Coliseo'],
    ['Albergue municipal CAMI Fertisa', 'CAMI Fertisa', 'Centro de salud'],
    ['Alojamiento temporal de Portovelo', 'Alojamiento temporal de Portovelo', 'Albergue'],
    ['Albergue en la UPC de Pimocha', 'UPC de Pimocha', 'Policía'],
    ['Albergue en la sede barrial Entre Ríos', 'Sede barrial Entre Ríos', 'Edificio'],
    ['Refugio en la Casa Comunal El Valle', 'Casa Comunal El Valle', 'Albergue'],
    ['Refugio Las Palmas', 'Refugio Las Palmas', 'Albergue'],
    ['Albergue en la iglesia San Juan Bautista', 'Iglesia San Juan Bautista', 'Iglesia'],
  ];
  for (const [title, name, kind] of cases) {
    assert.equal(shelterName(title), name, title);
    assert.equal(shelterKind(title).label, kind, title);
  }
});
