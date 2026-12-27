/**
 * Medición de uso con Google Analytics, solo si la persona acepta (docs/ANALITICA.md).
 * Nunca sale lo que alguien escribe, qué ayuda pide, su teléfono, su ubicación, un código ni el # completo.
 */
import { useEffect, useRef } from 'react';
import { GA_ID } from '../lib/analyticsId';

export type FlowName = 'pedir_ayuda' | 'reportar' | 'ya_ayude';
export type Step = 'opcion' | 'lugar' | 'fotos' | 'detalles' | 'telefono' | 'permiso' | 'publicar_como' | 'enviar';

/** Todo lo que se puede medir. Un evento o un dato que no está aquí no compila. */
export interface Events {
  flujo_inicio: { flujo: FlowName };
  flujo_paso: { flujo: FlowName; paso: Step };
  /** Qué campos faltaban al enviar: nombres de campo, nunca su contenido. */
  flujo_error: { flujo: FlowName; campos: string };
  flujo_fallo: { flujo: FlowName; motivo: 'servidor' | 'telefono' };
  flujo_fin: { flujo: FlowName; resultado: 'enviado' | 'en_espera' | 'borrador'; segundos: number };
  flujo_abandono: { flujo: FlowName; paso: Step; segundos: number };
  llamar_911: object;
  llamar_centro: object;
  como_llegar: object;
  abrir_whatsapp: object;
  abrir_fuente: { sitio: string };
  abrir_ficha: object;
  cambiar_tema: { tema: string };
  filtrar_lugar: { tipo: 'cerca' | 'provincia' | 'todo_el_pais'; provincia?: string };
  descargar_datos: object;
}

/** Aquí no se mide nada: hay claves privadas, el código de una donación o un pedido cifrado dentro de la dirección. */
const SILENT = new Set(['seguimiento', 'relevo', 'mi-donacion']);
export const isSilent = (view: string) => SILENT.has(view);

/** Última barrera: si por error llega un teléfono, un código, un correo o un texto largo, no sale. */
export function cleanParams(params: object): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) =>
    typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.length > 0 && v.length <= 80 && !/@|\d{5,}/.test(v)));
}

/** Solo las etiquetas de campaña de nuestros propios enlaces. Lo demás de la dirección se descarta. */
export function campaign(search: string): string {
  const from = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const value = from.get(name);
    if (value && /^[\w.-]{1,40}$/.test(value) && !/\d{5,}/.test(value)) kept.set(name, value);
  }
  const text = kept.toString();
  return text && `?${text}`;
}

/** Del sitio que trajo a la persona, solo su dominio. */
export function referrerOrigin(referrer: string, own: string): string {
  try {
    const { origin, protocol } = new URL(referrer);
    return /^https?:$/.test(protocol) && origin !== own ? `${origin}/` : '';
  } catch {
    return '';
  }
}

/** Qué se midió al tocar algo, según a dónde lleva. */
export function clickEvent(href: string | null, own: string): [keyof Events, object] | null {
  if (!href) return null;
  if (/^tel:911$/.test(href)) return ['llamar_911', {}];
  if (href.startsWith('tel:')) return ['llamar_centro', {}];
  let url: URL;
  try { url = new URL(href, own); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.origin === own) return null;
  const site = url.hostname.replace(/^www\./, '');
  if (/^(?:wa\.me|(?:api|chat|web)\.whatsapp\.com)$/.test(site)) return ['abrir_whatsapp', {}];
  if (site === 'maps.app.goo.gl' || site === 'waze.com' || /^maps\.google\./.test(site) || (/^google\./.test(site) && url.pathname.startsWith('/maps'))) return ['como_llegar', {}];
  return ['abrir_fuente', { sitio: site }];
}

// ── Permiso ──────────────────────────────────────────────────────────────

const KEY = 'ayudaec_medicion';
export type Permission = 'si' | 'no' | null;

/** `null`: todavía no contesta. Si el navegador ya pide que no lo sigan, es un no. */
export function readPermission(): Permission {
  try {
    if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return 'no';
    const saved = localStorage.getItem(KEY);
    return saved === 'si' || saved === 'no' ? saved : null;
  } catch {
    // Sin dónde guardar la respuesta, preguntaría en cada visita.
    return 'no';
  }
}

export function savePermission(value: 'si' | 'no') {
  try { localStorage.setItem(KEY, value); } catch { /* vale solo por esta visita */ }
  if (value === 'si') return;
  pause();
  // Google deja «_ga» y «_ga_…» en el dominio principal: hay que borrarlas en cada nivel.
  const parts = location.hostname.split('.');
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga(?:_|$)/.test(n))) {
    for (const domain of ['', ...parts.slice(0, -1).map((_, i) => `; domain=.${parts.slice(i).join('.')}`)]) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
}

// ── Envío ────────────────────────────────────────────────────────────────

type Win = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean>;
const win = () => window as unknown as Win;
let loaded = false;
let page: { page_location: string; page_title: string; page_referrer: string } | null = null;

function gtag(..._args: unknown[]) {
  // Google exige el objeto `arguments`, no un arreglo.
  // eslint-disable-next-line prefer-rest-params
  (win().dataLayer ??= []).push(arguments);
}

function load() {
  if (loaded) return;
  loaded = true;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('set', page);
  gtag('js', new Date());
  gtag('config', GA_ID, {
    send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
    cookie_expires: 90 * 24 * 3600, cookie_flags: 'SameSite=Lax;Secure',
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.append(script);
}

/** Detiene todo envío: en páginas privadas, en el panel y si la persona dice que no. */
export function pause() {
  page = null;
  if (GA_ID) win()[`ga-disable-${GA_ID}`] = true;
}

export function trackPage(view: string, title: string) {
  if (!GA_ID || isSilent(view) || readPermission() !== 'si') { pause(); return; }
  win()[`ga-disable-${GA_ID}`] = false;
  const { origin, search } = location;
  // Una dirección escrita por nosotros: nunca la real, que puede llevar un pedido o un código después del #.
  page = {
    page_location: `${origin}/${view}${loaded ? '' : campaign(search)}`,
    page_title: title,
    page_referrer: loaded ? '' : referrerOrigin(document.referrer, origin),
  };
  load();
  gtag('set', page);
  gtag('event', 'page_view', page);
}

export function track<E extends keyof Events>(event: E, params: Events[E]) {
  if (page) gtag('event', event, { ...cleanParams(params), ...page });
}

/** Enlaces y fichas de toda la app pública, en un solo lugar. */
export function trackClick(e: MouseEvent) {
  const target = e.target instanceof Element ? e.target : null;
  const found = clickEvent(target?.closest('a')?.getAttribute('href') ?? null, location.origin);
  if (found) track(found[0], found[1] as never);
  else if (target?.closest('.pub-item__head[aria-expanded="false"]')) track('abrir_ficha', {});
}

// ── Flujos ───────────────────────────────────────────────────────────────

type Send = <E extends keyof Events>(event: E, params: Events[E]) => void;

/** Sigue un formulario: cuándo empieza, qué pasos toca, dónde se atasca y si termina o se va. */
export function createFlow(flujo: FlowName, send: Send = track, now: () => number = Date.now) {
  let started: number | null = null;
  let last: Step = 'opcion';
  const seen = new Set<Step>();
  const seconds = () => Math.round((now() - started!) / 1000);
  const reset = () => { started = null; seen.clear(); };
  return {
    step(paso: Step) {
      if (started === null) {
        started = now();
        send('flujo_inicio', { flujo });
      }
      last = paso;
      if (seen.has(paso)) return;
      seen.add(paso);
      send('flujo_paso', { flujo, paso });
    },
    invalid(fields: string[]) { send('flujo_error', { flujo, campos: fields.join(',') }); },
    failed(motivo: 'servidor' | 'telefono') { send('flujo_fallo', { flujo, motivo }); },
    finish(resultado: Events['flujo_fin']['resultado']) {
      if (started === null) return;
      send('flujo_fin', { flujo, resultado, segundos: seconds() });
      reset();
    },
    leave() {
      if (started === null) return;
      send('flujo_abandono', { flujo, paso: last, segundos: seconds() });
      reset();
    },
  };
}

export function useFlow(flujo: FlowName) {
  const ref = useRef<ReturnType<typeof createFlow> | null>(null);
  const flow = (ref.current ??= createFlow(flujo));
  useEffect(() => {
    window.addEventListener('pagehide', flow.leave);
    return () => {
      window.removeEventListener('pagehide', flow.leave);
      flow.leave();
    };
  }, [flow]);
  return flow;
}
