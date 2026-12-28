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
import type { Handle } from '@sveltejs/kit/hooks';
import { paraglideMiddleware } from '#lib/paraglide/server';
import {
  baseLocale,
  cookieName,
  getTextDirection,
  locales,
  type Locale
} from '#lib/paraglide/runtime';

/** Devuelve el locale soportado más cercano a una etiqueta (`es-MX` → `es`). */
function asLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const short = value.toLowerCase().split(/[-_]/)[0];
  return (locales as readonly string[]).includes(short) ? (short as Locale) : null;
}

/**
 * Locale para la redirección desde `/` y `/b`: cookie de paraglide (elección
 * previa del usuario) → `Accept-Language` → locale base (`en`).
 */
function preferredLocale(acceptLanguage: string | null, cookie: string | undefined): Locale {
  const fromCookie = asLocale(cookie);
  if (fromCookie) return fromCookie;
  for (const part of (acceptLanguage ?? '').split(',')) {
    const locale = asLocale(part.split(';')[0]?.trim());
    if (locale) return locale;
  }
  return baseLocale;
}

const paraglideHandle: Handle = async ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request: localizedRequest, locale }) =>
    resolve(
      { ...event, request: localizedRequest },
      {
        transformPageChunk: ({ html }: { html: string }) =>
          html
            .replace('%paraglide.lang%', locale)
            .replace('%paraglide.dir%', getTextDirection(locale))
      }
    )
  );

/**
 * `/`, `/b` y `/privacy` sin prefijo de idioma redirigen al idioma del usuario
 * (o a `/en`).
 * Se usa 302 (temporal): la elección depende de cookie/Accept-Language, así que
 * el navegador no debe cachear la redirección. En build (prerender) el stub
 * estático de `scripts/build-redirects.ts` afina el idioma en el navegador.
 */
export const handle: Handle = async (input) => {
  const pathname = input.event.url.pathname;
  if (pathname === '/' || pathname === '/b' || pathname === '/privacy') {
    const locale = building
      ? baseLocale
      : preferredLocale(
          input.event.request.headers.get('accept-language'),
          input.event.cookies.get(cookieName)
        );
    // `url.search` no se puede leer durante el prerender (entradas sin query).
    const search = building ? '' : input.event.url.search;
    /* eslint-disable-next-line @typescript-eslint/only-throw-error -- API de SvelteKit */
    throw redirect(302, `/${locale}${pathname === '/' ? '' : pathname}${search}`);
  }
  return paraglideHandle(input);
};
