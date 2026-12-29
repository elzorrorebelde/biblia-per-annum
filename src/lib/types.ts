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

export interface CanonBook {
  chapters: number;
  aliases: string[];
  /** Nombre completo por idioma ("Libro segundo de los Macabeos") */
  names: Record<string, string>;
  /** Nombre corto por idioma ("II Macabeos") */
  short: Record<string, string>;
  order: number;
}

export interface Canon {
  books: Record<string, CanonBook>;
  order: string[];
  aliases: Record<string, string>;
}

export interface EditionMeta {
  id: string;
  lang: string;
  title: string;
  creator: string;
  /** Año de la edición (dc:date del EPUB). */
  date?: string | null;
  books: number;
  verses: number;
  notes: number;
  /** Palabras totales de las notas (texto sin HTML). */
  noteWords?: number;
}

export interface Index {
  languages: Record<string, { name: string; editions: string[]; defaultEdition?: string }>;
  editions: EditionMeta[];
  extras?: Record<string, { chapters: number; in: string[] }>;
}

export interface RangeEnd {
  ch: number;
  v?: number;
}

export interface Ref {
  book: string;
  from: RangeEnd;
  to: RangeEnd;
}

export interface Day {
  n: number;
  date: string;
  raw: Record<string, string>;
  ot: Ref[];
  psalms_wisdom: Ref[];
  nt: Ref[];
}

export interface PlanWarning {
  date: string;
  book: string;
  raw: string;
  asked: number;
  clampedTo: number;
  reason: string;
}

export interface Plan {
  version: number;
  source: string;
  days: Day[];
  warnings: PlanWarning[];
}

export interface Note {
  /** Rótulo de autor (Menochius, Wujek…) si la edición lo trae */
  src?: string;
  /** Número de nota de la edición ("1", "2"…) */
  n?: string;
  html: string;
}

/** Marca de nota al pie dentro del versículo: número y offset en `Verse.t`. */
export interface VerseMark {
  n: string;
  i: number;
}

export interface Verse {
  v: number;
  t: string;
  marks?: VerseMark[];
  h?: string[];
  p?: string[];
  notes?: Note[];
}

export interface Chapter {
  ch: number;
  title: string;
  arg?: string;
  tail?: string;
  verses: Verse[];
}

export interface BookDoc {
  book: string;
  lang: string;
  edition: string;
  name?: string;
  intro?: string;
  chapters: Chapter[];
}
