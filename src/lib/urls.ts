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

import { deLocalizeUrl, localizeHref, setLocale, type Locale } from '#lib/paraglide/runtime';

/**
 * URL localizada de una ruta de la app. A diferencia de `localizeHref`, el
 * locale base (`es`) también lleva prefijo (`/es/...`): todas las URLs van
 * siempre con su idioma y `/` redirige a `/es`.
 */
export function appHref(path: string, locale: Locale): string {
  const href = localizeHref(path, { locale });
  if (locale !== 'es') return href;
  if (
    href === '/es' ||
    href.startsWith('/es/') ||
    href.startsWith('/es?') ||
    href.startsWith('/es#')
  ) {
    return href;
  }
  return href === '/' ? '/es' : `/es${href}`;
}

/**
 * Cambia la locale de la interfaz: fija la cookie y navega (carga completa) a la
 * URL localizada equivalente conservando ruta, query y hash, para que el
 * servidor renderice los textos y `<html lang>` en el idioma nuevo.
 */
export async function changeLocale(locale: Locale): Promise<void> {
  await setLocale(locale, { reload: false });
  const plain = deLocalizeUrl(window.location.href);
  const href = appHref(`${plain.pathname}${plain.search}`, locale);
  window.location.assign(href + plain.hash);
}
