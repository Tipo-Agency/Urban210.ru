import { SITE_URL } from '../data/site';
import { promos, trainers } from '../data/content';

// Дата сборки как lastmod для страниц без своей даты: сайт пересобирается при каждом изменении
const BUILD = new Date().toISOString().slice(0, 10);

const pages = ['/', '/price/', '/zones/', '/zones/cardio/', '/zones/free-weights/', '/zones/functional/', '/zal/', '/group/', '/spa/', '/trainers/', '/personal/', '/promo/', '/contacts/', '/virtual-tour/', '/policy/', '/rules/', '/oferta/', ...trainers.map((t) => `/trainers/${t.photo.split('/').pop()!.replace(/\.[a-z]+$/, '')}/`)];

export async function GET() {
  const urls = [
    ...pages.map((p) => ({ loc: p, lastmod: BUILD })),
    ...promos.map((p) => ({ loc: `/promo/${p.slug}/`, lastmod: BUILD })),
  ];
  const body = urls.map((u) => `  <url><loc>${SITE_URL}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
