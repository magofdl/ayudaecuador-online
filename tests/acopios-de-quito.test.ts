import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACOPIOS_QUITO } from '../server/acopiosQuito.ts';
import { jsonFetch, startTestServer } from './helpers.ts';

describe('puntos de acopio de Quito', { timeout: 60000 }, () => {
  it('son nueve, cada uno con dirección, horario y qué recibe', () => {
    assert.equal(ACOPIOS_QUITO.length, 9);
    assert.equal(new Set(ACOPIOS_QUITO.map((r) => r.address_or_ref)).size, 9);
    for (const r of ACOPIOS_QUITO) {
      assert.match(r.operating_hours!, /^Lunes a viernes, de \d\d:\d\d a \d\d:\d\d/, r.id);
      assert.match(r.items_or_capacity!, /agua/, r.id);
      assert.equal(r.public_contact, null, r.id);
    }
  });

  it('solo el Bicentenario atiende el fin de semana', () => {
    assert.deepEqual(ACOPIOS_QUITO.filter((r) => /Sábados y domingos/.test(r.operating_hours!)).map((r) => r.id), ['a-79']);
  });

  it('salen en público y solo los ubicados con certeza llevan punto', async () => {
    const server = await startTestServer();
    try {
      const { body } = await jsonFetch(`${server.baseUrl}/api/v1/intake?curation_state=aprobado`);
      const publicos = new Map((body.items as any[]).map((i) => [i.id, i]));
      for (const r of ACOPIOS_QUITO) assert.equal(publicos.get(`in_seed_${r.id}`)?.city, 'Quito', r.id);
      assert.deepEqual(ACOPIOS_QUITO.filter((r) => publicos.get(`in_seed_${r.id}`).latitude !== null).map((r) => r.id), ['a-82', 'a-83']);
    } finally {
      await server.stop();
    }
  });
});
