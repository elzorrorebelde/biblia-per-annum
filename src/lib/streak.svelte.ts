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
 * Racha de lectura derivada de los días marcados como leídos (store.readDays).
 * El plan arranca el 1 de enero, así que la racha se cuenta hacia atrás desde
 * el día de hoy; un día marcado a futuro no rompe la racha de ayer.
 */
import { SvelteSet } from 'svelte/reactivity';

/** Números de día (1-365) marcados como leídos. */
export type ReadDays = number[];

/** Año en curso localmente; útil para etiquetas ("… del 2026"). */
export const currentYear = new Date().getFullYear(); // eslint-disable-line svelte/prefer-svelte-reactivity -- constante de módulo, no estado

/** Primer año que se muestra en el mapa de rachas. */
export const MAP_START_YEAR = 2026;

/** Día del año local (1-366). */
/* eslint-disable-next-line svelte/prefer-svelte-reactivity -- valor por defecto del parámetro, no estado reactivo */
export function dayOfYear(date = new Date()): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((today - start) / 86_400_000) + 1;
}

/**
 * Racha actual: días consecutivos terminando hoy (o ayer, si hoy aún no se
 * marca: una racha no se rompe hasta que pasa el día).
 */
export function currentStreak(read: ReadDays, today: number): number {
  const set = new SvelteSet(read);
  let cursor = set.has(today) ? today : today - 1;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

/** Mejor racha histórica dentro de un mismo año del plan. */
export function longestStreak(read: ReadDays): number {
  const sorted = [...new SvelteSet(read)].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const day of sorted) {
    run = run > 0 && day === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/**
 * Racha final de un año cerrado: días consecutivos terminando en `lastDay`
 * (0 si ese último día no está leído; el año ya terminó, no hay tolerancia).
 */
export function finalStreak(read: ReadDays, lastDay: number): number {
  const set = new SvelteSet(read);
  let cursor = lastDay;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

/** Estado del cuadro de un día para el histórico visual. */
export type DaySquare = 'done' | 'missed' | 'today' | 'pending';

export function squareFor(day: number, today: number, read: ReadonlySet<number>): DaySquare {
  if (read.has(day)) return 'done';
  if (day === today) return 'today';
  if (day < today) return 'missed';
  return 'pending';
}

/** Estado del cuadro de un día de un año cerrado. */
export type ClosedSquare = 'done' | 'closed';

export function closedSquareFor(day: number, read: ReadonlySet<number>): ClosedSquare {
  return read.has(day) ? 'done' : 'closed';
}
