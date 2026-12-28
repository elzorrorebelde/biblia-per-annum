/*
  Copyright 2026 Jorge Javier Araya Navarro <jorge@esavara.cr>

  This program is free software: you can redistribute it and/or modify
  it under the terms of the GNU Affero General Public License as published by
  the Free Software Foundation, either version 3 of the License, or
  (at your option) any later version.

  This program is distributed in the hope that it will be useful,
  but WITHOUT ANY WARRANTY; without even the implied warranty of
  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
  GNU Affero General Public License for more details.

  You should have received a copy of the GNU Affero General Public License
  along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
/**
 * Sustituye las páginas de redirección que SvelteKit prerenderiza para `/`,
 * `/b` y `/privacy` por un HTML con la tarjeta social del idioma inglés.
 *
 * `/`, `/b` y `/privacy` no son páginas reales (redirigen al idioma del navegador o a `/en`, `/en/b` y `/en/privacy`), así que el
 * HTML que genera SvelteKit no lleva metaetiquetas y los crawlers no ven
 * ninguna tarjeta. Este stub conserva la redirección (JS + meta refresh) y añade
 * las etiquetas twitter y og con la tarjeta inglesa (`cards/en.jpg`), la primera edición del
 * sitio, para mostrar algo en lugar de nada.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT: string = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT: string = path.join(ROOT, 'build');
const ORIGIN: string = (
  process.env.VITE_SITE_ORIGIN ?? 'https://biblia-per-annum.jorgearaya.dev'
).replace(/\/$/, '');
const BASE: string = (process.env.VITE_SITE_BASE ?? '').replace(/\/$/, '');

interface EnglishMessages {
  app_title: string;
  app_subtitle: string;
  card_image_alt: string;
}
const en = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'messages', 'en.json'), 'utf8')
) as EnglishMessages;

interface InlangSettings {
  baseLocale: string;
  locales: string[];
}
const settings = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'project.inlang', 'settings.json'), 'utf8')
) as InlangSettings;
const baseLocale: string = settings.baseLocale;

const esc = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// El favicon se emite con hash: se reutiliza el href del HTML ya generado.
const refHtml: string = path.join(OUT, 'es.html');
const faviconMatch: RegExpExecArray | null = fs.existsSync(refHtml)
  ? /<link rel="icon" href="([^"]+)"/.exec(fs.readFileSync(refHtml, 'utf8'))
  : null;
const faviconTag: string = faviconMatch?.[1]
  ? `    <link rel="icon" href="${esc(faviconMatch[1])}" />\n`
  : '';

const title: string = en.app_title;
const description: string = en.app_subtitle;
const imageAlt: string = en.card_image_alt;
const image: string = `${ORIGIN}${BASE}/cards/en.jpg`;
const imageWidth = 1200;
const imageHeight = 630;

interface StubOptions {
  /** Sufijo de la ruta localizada: `''` para `/`, `'/b'` para `/b`. */
  route: string;
  metaRefresh: boolean;
}

/**
 * Página stub con tarjeta social (inglés) y redirección al idioma del usuario:
 * cookie `PARAGLIDE_LOCALE` (elección manual previa) → `navigator.languages`
 * (primer idioma soportado) → locale base (`en`).
 */
function stub({ route, metaRefresh }: StubOptions): string {
  const defaultTarget: string = `/${baseLocale}${route}`;
  const canonical: string = `${ORIGIN}${BASE}${defaultTarget}`;
  const localesJson: string = JSON.stringify(settings.locales);
  const baseJson: string = JSON.stringify(baseLocale);
  const redirect: string = `var locales = ${localesJson};
        var cookieName = 'PARAGLIDE_LOCALE';
        var fromCookie = document.cookie.split('; ').map(function (c) {
          return c.split('=');
        }).filter(function (c) { return c[0] === cookieName; }).map(function (c) {
          return c[1];
        })[0];
        var want = locales.indexOf(fromCookie) !== -1 ? fromCookie : (
          (navigator.languages || [navigator.language || '']).map(function (l) {
            return String(l).toLowerCase().split('-')[0];
          }).find(function (l) { return locales.indexOf(l) !== -1; }) || ${baseJson}
        );
        location.replace(${JSON.stringify(BASE + '/')} + want + ${JSON.stringify(route)} + location.search + location.hash);`;
  const refresh: string = metaRefresh
    ? `    <meta http-equiv="refresh" content="0; url=${esc(defaultTarget)}" />\n`
    : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
${faviconTag}    <link rel="canonical" href="${esc(canonical)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(image)}" />
    <meta name="twitter:image:alt" content="${esc(imageAlt)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(title)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:image" content="${esc(image)}" />
    <meta property="og:image:width" content="${imageWidth}" />
    <meta property="og:image:height" content="${imageHeight}" />
    <meta property="og:image:alt" content="${esc(imageAlt)}" />
    <meta property="og:locale" content="en_US" />
${refresh}    <script>
      ${redirect}
    </script>
  </head>
  <body>
    <p><a href="${esc(defaultTarget)}">${esc(title)}</a></p>
  </body>
</html>
`;
}

const pages: (StubOptions & { file: string })[] = [
  { file: 'index.html', route: '', metaRefresh: true },
  { file: 'b.html', route: '/b', metaRefresh: false },
  { file: 'privacy.html', route: '/privacy', metaRefresh: false }
];

for (const page of pages) {
  const file: string = path.join(OUT, page.file);
  if (!fs.existsSync(path.dirname(file))) {
    console.warn(`build-redirects: no existe ${path.dirname(file)}; se omite ${page.file}`);
    continue;
  }
  fs.writeFileSync(file, stub(page));
  console.log(
    `build-redirects: ${page.file} (tarjeta en inglés, redirección al locale del navegador o /${baseLocale}${page.route})`
  );
}
