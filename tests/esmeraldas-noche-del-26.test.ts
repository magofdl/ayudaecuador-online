import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EL_NINO_2026_RECORDS } from '../server/elNino2026Seed.ts';
import { jsonFetch, startTestServer } from './helpers.ts';

const CORTE = '2026-12-26T18:48:40-05:00';

describe('Esmeraldas, informe oficial de la noche del 26', { timeout: 60000 }, () => {
  it('los albergues llevan las personas del informe, y salen abiertos en la lista pública', async () => {
    const server = await startTestServer();
    try {
      const { body } = await jsonFetch(`${server.baseUrl}/api/v1/intake?curation_state=aprobado`);
      const publicos = new Map((body.items as any[]).map((i) => [i.id, i]));
      for (const [id, personas] of [['a-43', 189], ['a-75', 73], ['a-88', 4]] as const) {
        const item = publicos.get(`in_seed_${id}`);
        assert.match(item.summary, new RegExp(`acogía a ${personas} personas`), id);
        assert.equal(item.operational_status, 'activo', id);
        assert.equal(item.verification_tier, 'oficial', id);
        assert.equal(Date.parse(item.last_confirmed_at ?? item.created_at), Date.parse(CORTE), id);
      }
      assert.equal(publicos.get('in_seed_a-88').latitude, null);
    } finally {
      await server.stop();
    }
  });

  it('las personas fallecidas por cantón suman el total del título', () => {
    const { title, summary } = EL_NINO_2026_RECORDS.find((r) => r.id === 'v-63')!;
    const total = Number(/(\d+) personas fallecidas/.exec(title)![1]);
    const [, ciudad, atacames] = /dejaron (\d+) personas fallecidas .* y (\d+) en Súa/.exec(summary)!;
    assert.equal(Number(ciudad) + Number(atacames), total);
  });
});
