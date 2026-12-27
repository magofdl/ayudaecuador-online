import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { analyticsCsp, GA_ID } from '../src/lib/analyticsId.ts';
import { campaign, cleanParams, clickEvent, createFlow, isSilent, referrerOrigin } from '../src/public/measure.ts';

const OWN = 'https://app.ayudaecuador.online';
const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

describe('medición de uso', () => {
  it('el ID está vacío o tiene el formato de Google, y sin ID la CSP no abre nada', () => {
    assert.match(GA_ID, /^(?:G-[A-Z0-9]{6,12})?$/);
    assert.deepEqual(analyticsCsp(''), { script: '', connect: '', img: '' });
    const open = Object.values(analyticsCsp('G-PRUEBA1')).join('');
    assert.doesNotMatch(open, /doubleclick|googlesyndication|https:\/\/\*\.google\.com|unsafe/);
  });

  it('un teléfono, un correo, un código o un texto largo no salen aunque lleguen por error', () => {
    assert.deepEqual(cleanParams({
      a: '0991234567', b: 'yo@example.invalid', c: 'x'.repeat(81), d: 'DON-EC-20261226-ab12', e: '', f: NaN, provincia: 'Los Ríos', segundos: 12,
    }), { provincia: 'Los Ríos', segundos: 12 });
  });

  it('de la dirección solo quedan las etiquetas de campaña', () => {
    assert.equal(campaign('?utm_source=whatsapp&utm_medium=grupo&fbclid=abc&tel=0991234567'), '?utm_source=whatsapp&utm_medium=grupo');
    assert.equal(campaign('?utm_source=0991234567'), '');
    assert.equal(campaign('?utm_campaign=<b>'), '');
  });

  it('del sitio de origen solo queda el dominio', () => {
    assert.equal(referrerOrigin('https://www.facebook.com/grupo/123?persona=x', OWN), 'https://www.facebook.com/');
    assert.equal(referrerOrigin(`${OWN}/`, OWN), '');
    assert.equal(referrerOrigin('android-app://com.whatsapp', OWN), '');
    assert.equal(referrerOrigin('', OWN), '');
  });

  it('distingue los toques sin mandar números ni direcciones completas', () => {
    assert.deepEqual(clickEvent('tel:911', OWN), ['llamar_911', {}]);
    assert.deepEqual(clickEvent('tel:+593991234567', OWN), ['llamar_centro', {}]);
    assert.deepEqual(clickEvent('https://www.google.com/maps/dir/?api=1&destination=-1,-80', OWN), ['como_llegar', {}]);
    assert.deepEqual(clickEvent('https://wa.me/593991234567?text=hola', OWN), ['abrir_whatsapp', {}]);
    assert.deepEqual(clickEvent('https://www.primicias.ec/nota?id=1', OWN), ['abrir_fuente', { sitio: 'primicias.ec' }]);
    for (const href of [null, '#ayuda', '/api/x', 'mailto:a@example.invalid']) assert.equal(clickEvent(href, OWN), null);
  });

  it('un formulario deja inicio, pasos sin repetir y un solo final', () => {
    const sent: [string, object][] = [];
    let now = 0;
    const flow = createFlow('pedir_ayuda', (event, params) => { sent.push([event, params]); }, () => now);
    flow.leave();
    assert.equal(sent.length, 0, 'abrir y salir sin tocar nada no es abandonar');
    flow.step('opcion');
    flow.step('opcion');
    now = 30_000;
    flow.step('telefono');
    flow.leave();
    flow.leave();
    assert.deepEqual(sent, [
      ['flujo_inicio', { flujo: 'pedir_ayuda' }],
      ['flujo_paso', { flujo: 'pedir_ayuda', paso: 'opcion' }],
      ['flujo_paso', { flujo: 'pedir_ayuda', paso: 'telefono' }],
      ['flujo_abandono', { flujo: 'pedir_ayuda', paso: 'telefono', segundos: 30 }],
    ]);
    sent.length = 0;
    flow.step('enviar');
    flow.finish('enviado');
    flow.leave();
    assert.equal(sent.at(-1)![0], 'flujo_fin');
  });

  it('no mide la consulta de pedidos, los pedidos que se llevan, el panel ni la búsqueda de personas', () => {
    assert.ok(isSilent('seguimiento') && isSilent('relevo'));
    const users = (fs.readdirSync(path.resolve(import.meta.dirname, '../src'), { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file) && /from '[^']*\/measure'/.test(read(`src/${file}`)));
    assert.ok(users.length > 3);
    for (const file of users) assert.match(file.replaceAll('\\', '/'), /^public\//);
    assert.doesNotMatch(users.join(), /Seguimiento|Relevo/);
  });
});
