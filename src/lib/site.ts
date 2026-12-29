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

/**
 * Origen público del sitio para URLs absolutas (tarjetas sociales, canonical).
 * Se configura con `VITE_SITE_ORIGIN` en el build; por defecto, el dominio propio
 * publicado con GitHub Pages.
 */
export const SITE_ORIGIN = (
  (import.meta.env.VITE_SITE_ORIGIN as string | undefined) ??
  'https://biblia-per-annum.jorgearaya.dev'
).replace(/\/$/, '');

/**
 * Prefijo público del sitio sin barra final (`''` en dev, `/<repo>` en GitHub
 * Pages). Se pasa con `VITE_SITE_BASE` en el build (mismo valor que BASE_PATH).
 */
export const SITE_BASE = ((import.meta.env.VITE_SITE_BASE as string | undefined) ?? '').replace(
  /\/$/,
  ''
);

/** Nombre fijo de la app instalada (PWA), igual en todos los idiomas. */
export const APP_INSTALL_NAME = 'Biblia per annum';

/** URL absoluta de un archivo de `static/` (p. ej. `twitter-card.jpg`). */
export function assetUrl(file: string): string {
  return `${SITE_ORIGIN}${SITE_BASE}/${file.replace(/^\//, '')}`;
}

/** URL canónica absoluta de una ruta (ya localizada) sin duplicar la base. */
export function canonicalUrl(pathname: string): string {
  const prefixed =
    SITE_BASE && pathname !== SITE_BASE && !pathname.startsWith(`${SITE_BASE}/`)
      ? `${SITE_BASE}${pathname}`
      : pathname;
  return `${SITE_ORIGIN}${prefixed}`;
}

/** `og:locale` (idioma_TERRITORIO) por locale de la app. */
const OG_LOCALES: Record<string, string> = {
  es: 'es_ES',
  en: 'en_US',
  de: 'de_DE',
  fr: 'fr_FR',
  it: 'it_IT',
  la: 'la',
  pl: 'pl_PL',
  pt: 'pt_PT'
};

export function ogLocale(locale: string): string {
  return OG_LOCALES[locale] ?? locale;
}
