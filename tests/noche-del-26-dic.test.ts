import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { EL_NINO_2026_RECORDS } from '../server/elNino2026Seed.ts';
import { PROVINCES, readBoundaries, readZone } from '../src/public/boundaries.ts';
import { jsonFetch, startTestServer } from './helpers.ts';

const ESTADOS = { 'v-84': 'escalada', 'v-85': 'paso_parcial', 'v-86': 'cerrada_total', 'v-87': 'vigente' };
const registro = (id: string) => EL_NINO_2026_RECORDS.find((r) => r.id === id)!;

describe('avisos de la noche del 26 de diciembre', { timeout: 60000 }, () => {
  it('salen en público con su estado y sin punto', async () => {
    const server = await startTestServer();
    try {
      const { body } = await jsonFetch(`${server.baseUrl}/api/v1/intake?curation_state=aprobado`);
      const publicos = new Map((body.items as any[]).map((i) => [i.id, i]));
      for (const [id, estado] of Object.entries(ESTADOS)) {
        assert.equal(publicos.get(`in_seed_${id}`)?.operational_status, estado, id);
        assert.equal(publicos.get(`in_seed_${id}`).latitude, null, id);
      }
    } finally {
      await server.stop();
    }
  });

  it('la evacuación dice que es obligatoria, qué hacer, y pinta toda la provincia', () => {
    const r = registro('v-84');
    assert.match(r.title, /evacuación obligatoria/);
    assert.match(r.summary, /911/);
    // Los 15 sectores de la nota: si falta uno, alguien puede creer que no tiene que salir.
    for (const sector of ['El Embudo', 'El Regocijo', 'San Jorge Alto', 'Las Orquídeas', 'Colinas del Sol', 'San Martín de Porres alto y bajo', 'Tercer Piso', 'San Pedro', 'Coquito Alto', 'Aire Libre', 'Lucha de los Pobres', 'Winchele', 'Achilube', 'Nuevo Tábule', 'Pines']) {
      assert.ok(r.summary.includes(sector), sector);
    }
    const { parishes } = readBoundaries(JSON.parse(fs.readFileSync(`public/geo/parroquias/${PROVINCES.Esmeraldas.code}.geojson`, 'utf8')).features);
    assert.equal(readZone({ provinces: [r.province], text: r.city }, [{ province: r.province, parishes }]).whole, true);
  });

  it('la evacuación nombra a dónde ir, y cada lugar está abierto en la lista de albergues', async () => {
    const server = await startTestServer();
    try {
      const { body } = await jsonFetch(`${server.baseUrl}/api/v1/intake?curation_state=aprobado`);
      const publicos = new Map((body.items as any[]).map((i) => [i.id, i]));
      for (const [id, lugar] of [['a-43', 'Margarita Cortés'], ['a-76', 'Tabiazo'], ['a-89', 'Luis Vargas Torres'], ['a-90', 'Consuelo Benavides']] as const) {
        assert.ok(registro('v-84').summary.includes(lugar), lugar);
        assert.ok(registro(id).title.includes(lugar), id);
        assert.equal(publicos.get(`in_seed_${id}`)?.operational_status, 'activo', id);
      }
      assert.equal(publicos.get('in_seed_a-89').latitude, 0.9547403);
      assert.equal(publicos.get('in_seed_a-90').latitude, null);
    } finally {
      await server.stop();
    }
  });

  it('las viviendas inundadas de cada isla suman el total', () => {
    const [total, huacas, pongalillo] = registro('v-87').summary.match(/\d+/g)!.map(Number);
    assert.equal(huacas + pongalillo, total);
  });
});
