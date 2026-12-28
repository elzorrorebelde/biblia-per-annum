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

import { building } from '$app/env';
import { redirect } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';

// La app es 100 % estática: todas las rutas se prerenderan en build.
export const prerender = true;
export const trailingSlash = 'never';

/**
 * Canonicalización: toda URL lleva su prefijo de idioma. La raíz y el lector
 * sin prefijo (`/`, `/b`) redirigen a su versión en el locale base `/es`.
 */
export const load: LayoutLoad = ({ url }) => {
  if (url.pathname === '/' || url.pathname === '/b') {
    // En prerender no se puede leer `url.search`; las entradas de build no
    // llevan query de todas formas.
    const search = building ? '' : url.search;
    // SvelteKit usa `throw redirect(...)` para redirigir desde un load.
    /* eslint-disable-next-line @typescript-eslint/only-throw-error -- API de SvelteKit */
    throw redirect(308, `/es${url.pathname === '/' ? '' : url.pathname}${search}`);
  }
  return {};
};
