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

/** Forma del archivo JSON que se exporta e importa entre dispositivos. */
export interface BackupFile {
  app: 'bible-a-year';
  version: number;
  exportedAt: string;
  /** Días del plan (1-365) marcados como leídos. */
  readDays: number[];
  /** Idioma activo al exportar (informativo). */
  lang?: string;
  /** Traducción elegida por idioma (informativo). */
  editionByLang?: Record<string, string>;
}

export type ValidateResult = { ok: true; data: BackupFile } | { ok: false; errors: string[] };

/** Construye el objeto de respaldo a partir del estado del dispositivo. */
export function createBackup(
  readDays: number[],
  lang: string,
  editionByLang: Record<string, string>
): BackupFile {
  const backup: BackupFile = {
    app: 'bible-a-year',
    version: 1,
    exportedAt: new Date().toISOString(),
    readDays: [...readDays].sort((a, b) => a - b)
  };
  if (lang) backup.lang = lang;
  if (Object.keys(editionByLang).length > 0) backup.editionByLang = { ...editionByLang };
  return backup;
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
  if (obj['version'] !== 1) {
    errors.push('Versión de respaldo no compatible (se esperaba «version»: 1).');
  }
  const readDays: unknown[] = Array.isArray(obj['readDays']) ? (obj['readDays'] as unknown[]) : [];
  if (!Array.isArray(readDays)) {
    errors.push('Falta «readDays», la lista de días leídos.');
  } else {
    const bad = readDays.filter(
      (d) => !Number.isInteger(d) || (d as number) < 1 || (d as number) > 365
    ).length;
    if (bad > 0) {
      errors.push(
        `«readDays» contiene ${bad} valor(es) inválidos: deben ser enteros entre 1 y 365.`
      );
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
    version: 1,
    exportedAt: typeof obj['exportedAt'] === 'string' ? obj['exportedAt'] : '',
    readDays: readDays.filter(
      (d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 365
    ),
    lang: typeof obj['lang'] === 'string' ? obj['lang'] : undefined,
    editionByLang:
      editions && !Array.isArray(editions) ? (editions as Record<string, string>) : undefined
  };
  return { ok: true, data };
}

/** Resumen legible del respaldo para el diálogo de combinación. */
export function describeBackup(data: BackupFile): string {
  const parts: string[] = [
    `${data.readDays.length} ${data.readDays.length === 1 ? 'día marcado' : 'días marcados'}`
  ];
  if (data.readDays.length > 0) {
    const fmt = (day: number): string =>
      new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'long' }).format(
        new Date(2025, 0, day)
      );
    parts.push(`del ${fmt(data.readDays[0])} al ${fmt(data.readDays[data.readDays.length - 1])}`);
  }
  const langs = data.editionByLang ? Object.keys(data.editionByLang) : data.lang ? [data.lang] : [];
  if (langs.length > 0) parts.push(`idiomas: ${langs.join(', ')}`);
  return parts.join(' · ');
}
