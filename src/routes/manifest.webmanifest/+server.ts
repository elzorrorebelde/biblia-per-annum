/*
 * Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { m } from '#lib/paraglide/messages';
import { baseLocale, getTextDirection, locales, type Locale } from '#lib/paraglide/runtime';
import { APP_INSTALL_NAME, SITE_BASE } from '#lib/site.ts';
import type { RequestHandler } from './$types';

// Se prerenderiza uno por idioma (`/<locale>/manifest.webmanifest`), así la
// descripción con que el móvil instala la app va en su idioma; el nombre es
// siempre el mismo (`Biblia per annum`).
export const prerender = true;

/** Locale del manifiesto según el prefijo de la URL pedida. */
function localeFor(url: URL): Locale {
  let path = url.pathname;
  if (SITE_BASE && (path === SITE_BASE || path.startsWith(`${SITE_BASE}/`))) {
    path = path.slice(SITE_BASE.length) || '/';
  }
  const prefix = path.split('/')[1] ?? '';
  return (locales as readonly string[]).includes(prefix) ? (prefix as Locale) : baseLocale;
}

/** Ruta absoluta desde la raíz del sitio, con la base de despliegue si la hay. */
const sitePath = (path: string): string => `${SITE_BASE}${path}`;

export const GET: RequestHandler = ({ url }) => {
  const locale = localeFor(url);
  const manifest = {
    id: sitePath('/'),
    name: APP_INSTALL_NAME,
    short_name: APP_INSTALL_NAME,
    description: m.app_subtitle({}, { locale }),
    lang: locale,
    dir: getTextDirection(locale),
    start_url: sitePath(`/${locale}`),
    scope: sitePath('/'),
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#4f46e5',
    icons: [
      {
        src: sitePath('/icons/icon-192.png'),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: sitePath('/icons/icon-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: sitePath('/icons/icon-maskable-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'content-type': 'application/manifest+json' }
  });
};
