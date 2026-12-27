import { PUBLIC_ORIGIN, PUBLIC_SITE_URL } from '../src/lib/publicSite.ts';

const escapeXml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
}[char]!));

/**
 * Robots que copian la web para entrenar modelos o revender datos. Es un pedido: los honestos lo cumplen, los demás no.
 * Los que buscan para responderle a una persona (Google, Bing, ChatGPT-User, OAI-SearchBot, PerplexityBot) siguen entrando:
 * por ahí también llega gente que necesita ayuda.
 */
export const BULK_BOTS = [
  'GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'Meta-ExternalAgent',
  'Amazonbot', 'cohere-ai', 'cohere-training-data-crawler', 'Diffbot', 'ImagesiftBot', 'omgili', 'omgilibot', 'Timpibot',
];

/** Solo la portada es una página pública indexable mientras las vistas sigan con #. */
export function robotsTxt(): string {
  return `${BULK_BOTS.map((bot) => `User-agent: ${bot}\n`).join('')}Disallow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${PUBLIC_ORIGIN}/sitemap.xml\n`;
}

export function sitemapXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${escapeXml(PUBLIC_SITE_URL)}</loc>`,
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');
}
