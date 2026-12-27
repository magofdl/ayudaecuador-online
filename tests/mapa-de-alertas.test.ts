import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { alertLevel, alertsByCanton, drawingRings, shelterLevel, sheltersByCanton } from '../src/public/alertMap.ts';
import { EL_NINO_2026_RECORDS } from '../server/elNino2026Seed.ts';
import { PROVINCES } from '../src/public/boundaries.ts';
import { readReviewed, type Item } from '../src/public/data.ts';

const dibujo = JSON.parse(fs.readFileSync('public/geo/cantones-dibujo.json', 'utf8'));
const alerta = (id: string, provinces: string[], text: string): Item => ({
  id, title: id, sub: '', provinces, point: null, zone: { provinces, text }, facts: [], at: '', freshHours: 24, source: null,
});
const reparto = (...items: Item[]) => new Map(alertsByCanton(items, dibujo).map((c) => [`${c.province}|${c.canton}`, c]));

describe('mapa de alertas por cantón', () => {
  it('pinta el cantón que nombra la fuente, y por una parroquia, su cantón', () => {
    assert.deepEqual([...reparto(alerta('a', ['Guayas'], 'Daule (Laurel)')).keys()], ['Guayas|Daule']);
    assert.deepEqual([...reparto(alerta('a', ['Manabí'], 'Charapotó (Cañitas)')).keys()], ['Manabí|Sucre']);
    assert.deepEqual([...reparto(alerta('a', ['Esmeraldas'], 'Cube')).keys()], ['Esmeraldas|Quinindé']);
  });

  it('una alerta de toda la provincia pinta todos sus cantones, con el color más claro', () => {
    const cantones = reparto(alerta('amplia', ['Esmeraldas', 'Los Ríos'], 'Perfil costero'), alerta('a', ['Esmeraldas'], 'Atacames'));
    assert.equal(cantones.size, dibujo.cantons.filter((c: any) => ['Esmeraldas', 'Los Ríos'].includes(c.province)).length);
    assert.equal(alertLevel(cantones.get('Los Ríos|Babahoyo')!), 'wide');
    assert.equal(alertLevel(cantones.get('Esmeraldas|Atacames')!), 'some');
    assert.deepEqual(cantones.get('Esmeraldas|Atacames')!.wide.map((i) => i.id), ['amplia']);
  });

  it('el color más fuerte sale con una sola alerta grave, no por la cantidad', () => {
    const tres = ['a', 'b', 'c'].map((id) => alerta(id, ['Manabí'], 'Manta'));
    assert.equal(alertLevel(reparto(...tres).get('Manabí|Manta')!), 'some');
    assert.equal(alertLevel(reparto({ ...alerta('evacuar', ['Manabí'], 'Portoviejo'), severe: true }).get('Manabí|Portoviejo')!), 'severe');
    assert.equal(alertLevel(reparto({ ...alerta('amplia', ['Carchi'], ''), severe: true }).get('Carchi|Tulcán')!), 'severe');
  });

  it('una alerta es grave si el equipo la marcó «escalada»', () => {
    const registro = { curation_state: 'aprobado', category: 'alerta', province: 'Manabí', city: 'Portoviejo', title: 'Evacuar' };
    const { alertas } = readReviewed({ items: [{ ...registro, id: 'x', operational_status: 'escalada' }, { ...registro, id: 'y', operational_status: 'vigente' }] });
    assert.deepEqual(alertas.map((i) => !!i.severe), [true, false]);
  });

  it('un aviso con contorno propio cuenta para sus provincias, y uno sin lugar no pinta nada', () => {
    const { zone, ...sinZona } = alerta('a', ['Carchi'], '');
    assert.equal(reparto(sinZona).size, 0);
    assert.equal(alertLevel(reparto({ ...sinZona, area: [] }).get('Carchi|Tulcán')!), 'wide');
  });

  it('el dibujo cae sobre su provincia en el mapa', () => {
    const margen = 0.03;
    for (const c of dibujo.cantons) {
      const [oeste, sur, este, norte] = PROVINCES[c.province].box;
      for (const [lat, lng] of drawingRings(c).flat()) {
        assert.ok(lat > sur - margen && lat < norte + margen && lng > oeste - margen && lng < este + margen, `${c.canton}: ${lat}, ${lng}`);
      }
    }
  });
});

describe('mapa de albergues por cantón', () => {
  const albergue = (id: string, province: string, city?: string): Item => ({ id, title: id, sub: '', provinces: [province], city, point: null, facts: [], at: '', freshHours: 48, source: null });
  const cuenta = (...items: Item[]) => new Map(sheltersByCanton(items, dibujo).map((c) => [`${c.province}|${c.canton}`, c]));

  it('cuenta cada albergue en el cantón de su ciudad, aunque la cabecera se llame distinto', () => {
    const cantones = cuenta(albergue('a', 'Manabí', 'Bahía de Caráquez'), albergue('b', 'Manabí', 'Sucre'), albergue('c', 'Galápagos', 'Puerto Ayora'), albergue('d', 'Esmeraldas', 'Coronel Carlos Concha Torres'));
    assert.deepEqual([...cantones.keys()].sort(), ['Esmeraldas|Esmeraldas', 'Galápagos|Santa Cruz', 'Manabí|Sucre']);
    assert.deepEqual(cantones.get('Manabí|Sucre')!.named.map((i) => i.id), ['a', 'b']);
  });

  it('una ciudad que no se reconoce no pinta nada, ni la provincia entera', () => {
    assert.equal(cuenta(albergue('a', 'Manabí', 'Por confirmar'), albergue('b', 'Manabí'), albergue('c', 'Azuay', 'Manta')).size, 0);
  });

  it('el color sube con dos y con cuatro albergues', () => {
    const nivel = (n: number) => shelterLevel(cuenta(...Array.from({ length: n }, (_, i) => albergue(String(i), 'Manabí', 'Manta'))).get('Manabí|Manta')!);
    assert.deepEqual([1, 2, 3, 4].map(nivel), ['wide', 'some', 'some', 'many']);
  });

  it('todos los albergues publicados caen en el cantón de su registro', () => {
    for (const r of EL_NINO_2026_RECORDS.filter((x) => x.category === 'albergue' && x.is_public && x.dpa_canton)) {
      assert.deepEqual(sheltersByCanton([albergue(r.id, r.province, r.city)], dibujo).map((c) => c.dpa), [r.dpa_canton], r.id);
    }
  });
});
