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

import { sectionCitation } from './format';
import type { BookDoc, Canon, Day, Ref, Verse } from './types';

export interface PreparedPart {
  ch: number;
  arg?: string;
  verses: Verse[];
}

export interface PreparedRef {
  key: string;
  book: string;
  name: string;
  citation: string;
  parts: PreparedPart[];
  /** Referencia original del plan (rangos from/to). */
  ref: Ref;
}

export type SectionKey = 'ot' | 'psalms_wisdom' | 'nt';
export type Reading = Record<SectionKey, PreparedRef[]>;

export const SECTION_KEYS: SectionKey[] = ['ot', 'psalms_wisdom', 'nt'];

function prepareRef(
  ref: Ref,
  index: number,
  docs: Record<string, BookDoc>,
  canon: Canon,
  lang: string
): PreparedRef | null {
  const doc = docs[ref.book];
  if (!doc) return null;
  const name = canon.books[ref.book]?.names[lang] ?? doc.name ?? ref.book;
  const parts: PreparedPart[] = [];
  const verseRange = ref.from.v !== undefined || ref.to.v !== undefined;
  const multiChapter = ref.from.ch !== ref.to.ch;

  for (let ch = ref.from.ch; ch <= ref.to.ch; ch++) {
    const chapter = doc.chapters.find((c) => c.ch === ch);
    if (!chapter) continue;
    let verses = chapter.verses;
    if (verseRange && !multiChapter) {
      const first = ref.from.v ?? 1;
      const last = ref.to.v ?? Number.MAX_SAFE_INTEGER;
      verses = verses.filter((v) => v.v >= first && v.v <= last);
    }
    parts.push({ ch, arg: chapter.arg, verses });
  }

  return {
    key: `${ref.book}:${ref.from.ch}:${ref.to.ch}:${ref.from.v ?? ''}:${ref.to.v ?? ''}:${index}`,
    book: ref.book,
    name,
    citation: sectionCitation(name, ref, lang),
    parts,
    ref
  };
}

export function buildReading(
  day: Day,
  docs: Record<string, BookDoc>,
  canon: Canon,
  lang: string
): Reading {
  const reading: Reading = { ot: [], psalms_wisdom: [], nt: [] };
  for (const key of SECTION_KEYS) {
    reading[key] = day[key]
      .map((ref, i) => prepareRef(ref, i, docs, canon, lang))
      .filter((ref): ref is PreparedRef => ref !== null);
  }
  return reading;
}

/** Libros únicos que necesita un día, en orden de aparición. */
export function booksOfDay(day: Day): string[] {
  const seen = new Set<string>();
  for (const key of SECTION_KEYS) {
    for (const ref of day[key]) seen.add(ref.book);
  }
  return [...seen];
}
