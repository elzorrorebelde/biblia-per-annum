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

import { PLAN_FINISHED, TOTAL_DAYS, type HistoryState } from './types.ts';

/** Día pedido por `?d=N` en la URL, si es válido (0…365). */
export function initialDay(search: string): number | null {
  const raw = new URLSearchParams(search).get('d');
  if (!raw) return null;
  const param = Number(raw);
  if (Number.isInteger(param) && param >= PLAN_FINISHED && param <= TOTAL_DAYS) return param;
  return null;
}

/** URL de la misma ruta para un día del plan. */
export function dayUrl(pathname: string, n: number): string {
  return `${pathname}?d=${n}`;
}

/** Normaliza un número de día al rango válido del plan. */
export function clampDay(n: number): number {
  return Math.min(TOTAL_DAYS, Math.max(PLAN_FINISHED, n));
}

/** Clave única de una entrada de historial (URL + estado). */
export function navKey(url: string, state: HistoryState): string {
  return `${url}|${JSON.stringify(state)}`;
}
