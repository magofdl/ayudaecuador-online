/**
 * ID de medición de Google Analytics 4 («G-…»). Es público: viaja en la página.
 * Vacío, la app no pregunta nada, no carga nada de Google y la CSP sigue cerrada.
 * Antes de ponerlo, lee docs/ANALITICA.md.
 */
export const GA_ID: string = '';

/** Dominios que la CSP abre solo si hay ID. Sin los de publicidad: no se usan. */
export const analyticsCsp = (id: string = GA_ID) => (id
  ? {
    script: ' https://www.googletagmanager.com',
    connect: ' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com',
    img: ' https://*.google-analytics.com https://www.googletagmanager.com',
  }
  : { script: '', connect: '', img: '' });
