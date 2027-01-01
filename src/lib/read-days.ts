/*
 * Copyright 2026-2027 Jorge Javier Araya Navarro <jorgearaya@pm.me>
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
 * Días leídos por año del plan. Los datos guardados antes de existir los años
 * (lista plana `readDays`) se migran al año anterior al de la migración.
 */

/** Números de día (1-365) marcados como leídos, por año. */
export type ReadDaysByYear = Record<number, number[]>;

/** Días del plan de lectura. */
const TOTAL_DAYS = 365;

/** true si el valor es un día del plan válido (entero entre 1 y 365). */
export function isValidDay(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= TOTAL_DAYS;
}

/** Normaliza una lista de días: sólo 1..365, sin duplicados y ordenada. */
export function sanitizeDays(values: unknown[]): number[] {
  const days = new Set<number>();
  for (const value of values) {
    if (isValidDay(value)) days.add(value);
  }
  return [...days].sort((a, b) => a - b);
}

/**
 * Año al que pertenecen los datos legacy sin año: el anterior al momento de la
 * migración (los datos guardados sin año son del plan que acaba de terminar).
 */
export function legacyYear(now = new Date()): number {
  return now.getFullYear() - 1;
}

/** Convierte una lista plana de días sin año (formato v1) al mapa por año. */
export function migrateLegacy(legacy: number[], now = new Date()): ReadDaysByYear {
  const days = sanitizeDays(legacy);
  if (days.length === 0) return {};
  return { [legacyYear(now)]: days };
}

/** Normaliza un objeto año → días (de localStorage o de un respaldo v2). */
export function sanitizeByYear(raw: unknown): ReadDaysByYear {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const result: ReadDaysByYear = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(key) || !Array.isArray(value)) continue;
    const days = sanitizeDays(value);
    if (days.length > 0) result[Number(key)] = days;
  }
  return result;
}

/**
 * Une dos mapas de días leídos por año (sin duplicados) y devuelve cuántos días
 * se añadieron. No muta las entradas.
 */
export function mergeByYear(
  base: ReadDaysByYear,
  incoming: ReadDaysByYear
): { merged: ReadDaysByYear; added: number } {
  const merged: ReadDaysByYear = {};
  for (const [key, days] of Object.entries(base)) {
    merged[Number(key)] = days;
  }
  let added = 0;
  for (const [key, days] of Object.entries(incoming)) {
    const year = Number(key);
    const set = new Set(merged[year] ?? []);
    for (const day of days) {
      if (!set.has(day)) {
        set.add(day);
        added += 1;
      }
    }
    merged[year] = [...set].sort((a, b) => a - b);
  }
  return { merged, added };
}
