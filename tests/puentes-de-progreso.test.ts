import assert from 'node:assert/strict';
import { it } from 'node:test';
import { EL_NINO_2026_RECORDS } from '../server/elNino2026Seed.ts';
import { jsonFetch, startTestServer } from './helpers.ts';

it('los puentes de Progreso salen sin paso, sin punto y con la nota que avisó del colapso', { timeout: 60000 }, async () => {
  const r = EL_NINO_2026_RECORDS.find((i) => i.id === 'v-81')!;
  assert.match(r.summary, /pregunta antes de ir/);
  assert.equal(r.dpa_parroquia, '090152');
  assert.ok(r.earlier![0].published_at < r.published_at);
  const server = await startTestServer();
  try {
    const { body } = await jsonFetch(`${server.baseUrl}/api/v1/intake?curation_state=aprobado`);
    const publico = (body.items as any[]).find((i) => i.id === 'in_seed_v-81');
    assert.equal(publico.operational_status, 'cerrada_total');
    assert.equal(publico.latitude, null);
  } finally {
    await server.stop();
  }
});
