import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { Item } from '../src/public/data.ts';
import { byProvince } from '../src/public/ShelterTable.tsx';

it('la tabla de albergues cuenta todos, con la provincia que más tiene arriba', () => {
  const shelter = (province: string, city: string, at: string) => ({ provinces: [province], city, at }) as Item;
  const rows = byProvince([
    shelter('Manabí', 'Manta', '2026-12-22T09:00:00-05:00'),
    shelter('Los Ríos', 'Babahoyo', '2026-12-25T16:20:00-05:00'),
    shelter('Los Ríos', 'Babahoyo', '2026-12-19T09:00:00-05:00'),
    shelter('Azuay', 'Cuenca', ''),
  ]);
  assert.deepEqual(rows, [
    { province: 'Los Ríos', count: 2, places: 'Babahoyo', latest: '2026-12-25T16:20:00-05:00' },
    { province: 'Azuay', count: 1, places: 'Cuenca', latest: '' },
    { province: 'Manabí', count: 1, places: 'Manta', latest: '2026-12-22T09:00:00-05:00' },
  ]);
});
