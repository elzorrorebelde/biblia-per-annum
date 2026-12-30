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

import { citation } from '../format.ts';
import { SECTION_KEYS, type PreparedRef, type Reading } from '../reading.ts';
import type { Canon, Day } from '../types.ts';
import type { MarginNoteItem } from './types.ts';

/** Nombre corto del libro en el idioma de la edición ("II Macabeos"). */
export function shortBookName(canon: Canon | null, book: string, lang: string): string {
  const info = canon?.books[book];
  return info?.short?.[lang] || info?.names?.[lang] || book;
}

/** Cita con el nombre corto del libro ("II Macabeos 3-4"). */
export function shortCitation(canon: Canon | null, prepared: PreparedRef, lang: string): string {
  return citation(shortBookName(canon, prepared.book, lang), prepared.ref);
}

export interface HeaderLineInput {
  canon: Canon;
  dayObj: Day;
  dateLabel: string;
  year: number;
  lang: string;
}

/** "domingo, 27 de diciembre 2026: II Macabeos 5-6; Eclesiástico 47; Apocalipsis 18." */
export function headerLine(input: HeaderLineInput): string {
  const { canon, dayObj, dateLabel, year, lang } = input;
  const parts: string[] = [];
  for (const key of SECTION_KEYS) {
    for (const ref of dayObj[key]) {
      parts.push(citation(shortBookName(canon, ref.book, lang), ref));
    }
  }
  return `${dateLabel} ${year}: ${parts.join('; ')}.`;
}

/**
 * Notas del margen en orden de lectura, para renderizarlas en una columna
 * aparte (fuera del flujo de los versículos). Así el DOM agrupa todas las
 * notas y seleccionar texto en una nota no arrastra versículos intercalados
 * (ni al contrario).
 */
export function buildMarginNotes(reading: Reading | null): MarginNoteItem[] {
  if (!reading) return [];
  const items: MarginNoteItem[] = [];
  for (const key of SECTION_KEYS) {
    for (const ref of reading[key]) {
      for (const part of ref.parts) {
        for (const verse of part.verses) {
          if (!verse.notes?.length) continue;
          items.push({
            anchor: `${ref.book}-${part.ch}-${verse.v}`,
            verse: verse.v,
            notes: verse.notes
          });
        }
      }
    }
  }
  return items;
}
