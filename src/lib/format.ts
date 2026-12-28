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

import type { Ref } from './types.ts';

/** "La Santa Biblia – Felipe Scío de San Miguel" -> "Felipe Scío de San Miguel" */
export function editionLabel(title: string | undefined): string {
  if (!title) return '';
  const parts = title.split('–');
  return (parts.length > 1 ? parts[parts.length - 1] : title).trim();
}

/** Acorta por el medio los nombres largos: "Douay-Rheims V...ner Revision". */
export function truncateMiddle(text: string, max: number): string {
  if (text.length <= max) return text;
  const dots = '...';
  const available = max - dots.length;
  const head = Math.ceil(available / 2);
  const tail = available - head;
  return `${text.slice(0, head).trimEnd()}${dots}${text.slice(-tail).trimStart()}`;
}

/** Día del año (1-366) en hora local. */
export function dayOfYear(date = new Date()): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((today - start) / 86_400_000) + 1;
}

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
});

/** Fecha real del día n del año ("domingo, 27 de diciembre") en el año indicado. */
export function dateLabelForDay(n: number, year: number): string {
  return dateFormatter.format(new Date(year, 0, n));
}

/** "San Marcos" + {ch:3, v:2}–{ch:3, v:4} -> "San Marcos 3, 2-4" */
export function citation(name: string, ref: Ref): string {
  const { from, to } = ref;
  if (from.v === undefined && to.v === undefined) {
    return from.ch === to.ch ? `${name} ${from.ch}` : `${name} ${from.ch}-${to.ch}`;
  }
  const first = from.v ?? 1;
  const last = to.v;
  if (last === undefined || last === first) return `${name} ${from.ch}, ${first}`;
  return `${name} ${from.ch}, ${first}-${last}`;
}

interface SectionWords {
  chapter: string;
  chapters: string;
  and: string;
  verse: string;
  verses: string;
}

/** Palabras para las citas de sección por idioma de la edición. */
const SECTION_WORDS: Record<string, SectionWords> = {
  es: {
    chapter: 'capítulo',
    chapters: 'capítulos',
    and: 'y',
    verse: 'versículo',
    verses: 'versículos'
  },
  en: { chapter: 'chapter', chapters: 'chapters', and: 'and', verse: 'verse', verses: 'verses' },
  fr: { chapter: 'chapitre', chapters: 'chapitres', and: 'et', verse: 'verset', verses: 'versets' },
  de: { chapter: 'Kapitel', chapters: 'Kapitel', and: 'und', verse: 'Vers', verses: 'Verse' },
  it: {
    chapter: 'capitolo',
    chapters: 'capitoli',
    and: 'e',
    verse: 'versetto',
    verses: 'versetti'
  },
  la: { chapter: 'caput', chapters: 'capita', and: 'et', verse: 'versiculus', verses: 'versiculi' },
  pl: { chapter: 'rozdział', chapters: 'rozdziały', and: 'i', verse: 'werset', verses: 'wersety' },
  pt: {
    chapter: 'capítulo',
    chapters: 'capítulos',
    and: 'e',
    verse: 'versículo',
    verses: 'versículos'
  }
};

function wordsFor(lang: string): SectionWords {
  return SECTION_WORDS[lang] ?? SECTION_WORDS.es;
}

/**
 * Cita larga para el título de una sección de lectura, con la palabra
 * "capítulo(s)" en el idioma de la edición:
 *   "Libro segundo de los Macabeos, capítulos 5 y 6"
 *   "El Eclesiástico, capítulo 47"
 *   "El santo Evangelio según san Mateo, capítulo 5, versículos 1-26"
 */
export function sectionCitation(name: string, ref: Ref, lang: string): string {
  const w = wordsFor(lang);
  const { from, to } = ref;
  if (from.v === undefined && to.v === undefined) {
    if (from.ch === to.ch) return `${name}, ${w.chapter} ${from.ch}`;
    if (to.ch === from.ch + 1) return `${name}, ${w.chapters} ${from.ch} ${w.and} ${to.ch}`;
    return `${name}, ${w.chapters} ${from.ch}-${to.ch}`;
  }
  const first = from.v ?? 1;
  const last = to.v;
  const verses =
    last === undefined || last === first ? `${w.verse} ${first}` : `${w.verses} ${first}-${last}`;
  return `${name}, ${w.chapter} ${from.ch}, ${verses}`;
}

/** Rótulo de capítulo para los cortes internos: "Capítulo 2" / "Chapter 2". */
export function chapterLabel(ch: number, lang: string): string {
  const word = wordsFor(lang).chapter;
  return `${word.charAt(0).toUpperCase()}${word.slice(1)} ${ch}`;
}
