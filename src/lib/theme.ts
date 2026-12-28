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
 * Temas disponibles (deben coincidir con los declarados en `src/app.css`).
 *
 * `base100` es el `--color-base-100` de cada tema en hex, para el
 * `<meta name="theme-color">`. El script inline de `src/app.html` repite este
 * mapa porque no puede importar módulos.
 */
export const THEMES = [
  { id: 'nord', base100: '#eceff4' },
  { id: 'retro', base100: '#ece3ca' },
  { id: 'dracula', base100: '#282a36' },
  { id: 'black', base100: '#000000' }
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

/** Preferencia del usuario: un tema concreto o `null` (seguir al sistema). */
export type ThemeChoice = ThemeId | null;

/** Tema claro por defecto (sustituye a `light`). */
export const LIGHT_THEME: ThemeId = 'nord';

/** Tema oscuro por defecto (sustituye a `dark`). */
export const DARK_THEME: ThemeId = 'dracula';

/** Valida un id de tema leído de `localStorage` (o de cualquier origen). */
export function isTheme(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((t) => t.id === value);
}

/** `theme-color` (hex) de un tema. */
export function themeColor(id: ThemeId): string {
  return THEMES.find((t) => t.id === id)?.base100 ?? '#000000';
}

/** Tema del sistema: `dracula` en oscuro, `nord` en claro. */
export function systemTheme(): ThemeId {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? DARK_THEME : LIGHT_THEME;
}

/** Tema efectivo para una preferencia (puede ser `null` = automático). */
export function resolveTheme(choice: ThemeChoice): ThemeId {
  return choice ?? systemTheme();
}

/** Fija `data-theme` en `<html>` y el `<meta name="theme-color">`. */
export function applyTheme(choice: ThemeChoice): void {
  const id = resolveTheme(choice);
  document.documentElement.dataset.theme = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor(id));
}
