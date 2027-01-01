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

import { getLocale } from '#lib/paraglide/runtime';
import { isValidDay, migrateLegacy, sanitizeByYear, type ReadDaysByYear } from '#lib/read-days.ts';

/** Versión que se exporta; la 1 (sin año) se sigue aceptando al importar. */
const CURRENT_VERSION = 2;

/** Forma del archivo JSON que se exporta e importa entre dispositivos. */
export interface BackupFile {
  app: 'bible-a-year';
  version: number;
  exportedAt: string;
  /** Días del plan (1-365) marcados como leídos, por año. */
  readDaysByYear: ReadDaysByYear;
  /** Idioma activo al exportar (informativo). */
  lang?: string;
  /** Traducción elegida por idioma (informativo). */
  editionByLang?: Record<string, string>;
}

export type ValidateResult = { ok: true; data: BackupFile } | { ok: false; errors: string[] };

/** Construye el objeto de respaldo a partir del estado del dispositivo. */
export function createBackup(
  readDaysByYear: ReadDaysByYear,
  lang: string,
  editionByLang: Record<string, string>
): BackupFile {
  const byYear: ReadDaysByYear = {};
  for (const [key, days] of Object.entries(readDaysByYear)) {
    byYear[Number(key)] = [...days].sort((a, b) => a - b);
  }
  const backup: BackupFile = {
    app: 'bible-a-year',
    version: CURRENT_VERSION,
    exportedAt: new Date().toISOString(),
    readDaysByYear: byYear
  };
  if (lang) backup.lang = lang;
  if (Object.keys(editionByLang).length > 0) backup.editionByLang = { ...editionByLang };
  return backup;
}

/** Cuenta los valores que no son días del plan (1-365). */
function countBadDays(values: unknown[]): number {
  return values.filter((d) => !isValidDay(d)).length;
}

/** Cuenta las entradas de año inválidas (clave de 4 cifras y lista de días 1-365). */
function countBadYears(raw: Record<string, unknown>): number {
  return Object.entries(raw).filter(
    ([year, days]) => !/^\d{4}$/.test(year) || !Array.isArray(days) || countBadDays(days) > 0
  ).length;
}

/**
 * Valida el texto de un respaldo importado; acumula los problemas encontrados.
 * Los mensajes son claves en español: `DataModal` los traduce con los mensajes
 * de paraglide por patrón (el formato del respaldo no cambia por idioma).
 */
export function validateBackup(raw: string): ValidateResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ['El archivo no contiene JSON válido.'] };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, errors: ['El respaldo debe ser un objeto JSON.'] };
  }
  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (obj['app'] !== 'bible-a-year') {
    errors.push('Este archivo no es un respaldo de Biblia en 1 año (falta el campo «app»).');
  }
  if (obj['version'] !== 1 && obj['version'] !== 2) {
    errors.push('Versión de respaldo no compatible (se esperaba «version»: 1 o 2).');
  }
  let readDaysByYear: ReadDaysByYear = {};
  if (obj['version'] === 1) {
    const readDays = obj['readDays'];
    if (!Array.isArray(readDays)) {
      errors.push('Falta «readDays», la lista de días leídos.');
    } else {
      const bad = countBadDays(readDays);
      if (bad > 0) {
        errors.push(
          `«readDays» contiene ${bad} valor(es) inválidos: deben ser enteros entre 1 y 365.`
        );
      } else {
        // Formato v1 (sin año): se migra al año anterior, como el almacenamiento local.
        readDaysByYear = migrateLegacy(readDays as number[]);
      }
    }
  } else if (obj['version'] === 2) {
    const raw = obj['readDaysByYear'];
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      errors.push(
        'Falta «readDaysByYear»: el objeto de días leídos por año (clave = año de 4 cifras).'
      );
    } else {
      const bad = countBadYears(raw as Record<string, unknown>);
      if (bad > 0) {
        errors.push(
          `«readDaysByYear» contiene ${bad} año(s) inválidos: cada clave debe ser un año de 4 cifras y sus días enteros entre 1 y 365.`
        );
      } else {
        readDaysByYear = sanitizeByYear(raw);
      }
    }
  }
  if (obj['lang'] !== undefined && typeof obj['lang'] !== 'string') {
    errors.push('«lang» debe ser texto.');
  }
  const editions = obj['editionByLang'];
  if (
    editions !== undefined &&
    (typeof editions !== 'object' || editions === null || Array.isArray(editions))
  ) {
    errors.push('«editionByLang» debe ser un objeto idioma → traducción.');
  } else if (editions) {
    const bad = Object.values(editions as Record<string, unknown>).filter(
      (v) => typeof v !== 'string'
    ).length;
    if (bad > 0) {
      errors.push(`«editionByLang» contiene ${bad} valor(es) que no son texto.`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };

  const data: BackupFile = {
    app: 'bible-a-year',
    version: CURRENT_VERSION,
    exportedAt: typeof obj['exportedAt'] === 'string' ? obj['exportedAt'] : '',
    readDaysByYear,
    lang: typeof obj['lang'] === 'string' ? obj['lang'] : undefined,
    editionByLang:
      editions && !Array.isArray(editions) ? (editions as Record<string, string>) : undefined
  };
  return { ok: true, data };
}

/** Resumen legible del respaldo para el diálogo de combinación (un bloque por año). */
export function describeBackup(data: BackupFile): string {
  const parts: string[] = [];
  const years = Object.keys(data.readDaysByYear)
    .map(Number)
    .sort((a, b) => a - b);
  for (const year of years) {
    const days = data.readDaysByYear[year] ?? [];
    if (days.length === 0) continue;
    const count = `${year}: ${days.length} ${days.length === 1 ? 'día marcado' : 'días marcados'}`;
    const fmt = (day: number): string =>
      new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'long' }).format(
        new Date(year, 0, day)
      );
    parts.push(`${count} (del ${fmt(days[0])} al ${fmt(days[days.length - 1])})`);
  }
  if (parts.length === 0) parts.push('0 días marcados');
  const langs = data.editionByLang ? Object.keys(data.editionByLang) : data.lang ? [data.lang] : [];
  if (langs.length > 0) parts.push(`idiomas: ${langs.join(', ')}`);
  return parts.join(' · ');
}
