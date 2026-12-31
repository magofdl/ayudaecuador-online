import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { OFFICIAL_MTDH_CENTERS } from '../src/data/officialMtdhCenters.ts';
import { HELP_HOURS, helpExpiresAt, helpWindow } from '../src/types/centerHelp.ts';
import { curatorTokenHeader, jsonFetch, sha256Hex, startTestServer } from './helpers.ts';

const HOUR = 3_600_000;

test('el aviso cubre las seis últimas horas, sin incluir el vencimiento', () => {
  const end = helpExpiresAt('2026-12-23T10:00:00.000Z');
  const until = Date.parse(end);
  assert.equal(helpWindow(end, until - 6 * HOUR - 1), 'current');
  assert.equal(helpWindow(end, until - 6 * HOUR), 'expiring');
  assert.equal(helpWindow(end, until - 1), 'expiring');
  assert.equal(helpWindow(end, until), 'expired');
  assert.equal(helpWindow('sin fecha', until), 'expired');
});

test('los avisos respetan las asignaciones, el cierre del centro y la confirmación expresa', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avisos-centros-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const [own, other, fresh, expired] = OFFICIAL_MTDH_CENTERS;
  const now = Date.now();
  const gives = (remaining: number) => ({
    types: ['agua'], hours: 'De 9:00 a 13:00', notes: '', confirmed_at: new Date(now - (HELP_HOURS - remaining) * HOUR).toISOString(),
  });
  const data = { gives: { [own.slug]: gives(3), [other.slug]: gives(1), [fresh.slug]: gives(12), [expired.slug]: gives(-1) } };
  fs.writeFileSync(path.join(dir, 'centers.json'), JSON.stringify({ version: 1, saved_at: new Date(now).toISOString(), data }));

  const server = await startTestServer({
    PERSISTENCE_DIR: dir,
    CURATOR_TOKENS: `coordinator:${sha256Hex('coord')},center_admin:${sha256Hex('manager')},field_reporter:${sha256Hex('reporter')}`,
  });
  t.after(() => server.stop());
  const call = (url: string, token?: string, method = 'GET', body?: object) => jsonFetch(server.baseUrl + '/api/v1/' + url, {
    method, headers: token ? curatorTokenHeader(token) : {}, body: JSON.stringify(body),
  });
  const reminders = (token?: string) => call('centers/help-reminders', token);
  assert.ok([401, 403].includes((await reminders()).res.status));
  assert.equal((await reminders('reporter')).res.status, 403);
  const result = await reminders('coord');
  assert.match(result.res.headers.get('cache-control') ?? '', /no-store/);
  const expected = [other, own].map(c => ({
    slug: c.slug, name: c.name, expires_at: helpExpiresAt(data.gives[c.slug].confirmed_at),
  }));
  assert.deepEqual(result.body.reminders, expected);
  assert.deepEqual((await reminders('manager')).body.reminders, []);
  const [{ account }] = (await call('center-managers', 'coord')).body.managers as { account: string }[];
  const base = 'centers/' + own.slug;
  const assign = (assigned: boolean) => call(base + '/managers', 'coord', 'PUT', { account, assigned });
  assert.equal((await assign(true)).res.status, 200);
  assert.deepEqual((await reminders('manager')).body.reminders, [expected[1]]);
  const update = async (body: object) => assert.equal((await call(base, 'manager', 'PATCH', body)).res.status, 200);
  await update({ operational_status: 'cerrado_temporal' });
  assert.deepEqual((await reminders('manager')).body.reminders, []);
  await update({ operational_status: 'activo' });
  assert.deepEqual((await reminders('manager')).body.reminders, [expected[1]]);
  assert.equal((await assign(false)).res.status, 200);
  assert.deepEqual((await reminders('manager')).body.reminders, []);
  assert.equal((await assign(true)).res.status, 200);
  await update({ gives: data.gives[own.slug] });
  assert.deepEqual((await reminders('manager')).body.reminders, []);
  assert.deepEqual((await reminders('coord')).body.reminders, [expected[0]]);
  assert.equal((await call('centers/' + other.slug, 'coord', 'PATCH', { gives: null })).res.status, 200);
  assert.deepEqual((await reminders('coord')).body.reminders, []);
});
