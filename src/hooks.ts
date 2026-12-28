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

import type { Reroute } from '@sveltejs/kit/hooks';
import { deLocalizeUrl } from '#lib/paraglide/runtime';
import { SITE_BASE } from '#lib/site.ts';

/**
 * Con la estrategia `url`, las URLs localizadas (/en/b, /es/b, /fr/b…) se resuelven a
 * la ruta real antes del enrutado de SvelteKit. Con `BASE_PATH` el pathname
 * recibido incluye la base (`/repo/es/b`) y SvelteKit espera que el resultado
 * también la incluya, así que se separa antes de localizar y se vuelve a unir.
 */
export const reroute: Reroute = (request) => {
  let pathname = request.url.pathname;
  if (SITE_BASE && (pathname === SITE_BASE || pathname.startsWith(`${SITE_BASE}/`))) {
    pathname = pathname.slice(SITE_BASE.length) || '/';
  }
  const route = deLocalizeUrl(pathname).pathname;
  if (!SITE_BASE) return route;
  return route === '/' ? SITE_BASE || '/' : `${SITE_BASE}${route}`;
};
