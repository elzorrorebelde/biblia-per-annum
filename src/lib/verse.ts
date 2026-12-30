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

import type { VerseMark } from '#lib/types.ts';

export interface Piece {
  text?: string;
  mark?: { n: string; index: number };
}

/** Trocea el texto del versículo por las marcas de nota (offsets de `Verse.t`). */
export function splitMarks(text: string, marks: VerseMark[]): Piece[] {
  const pieces: Piece[] = [];
  let pos = 0;
  marks.forEach((mark, index) => {
    const at = Math.max(pos, Math.min(text.length, mark.i));
    if (at > pos) pieces.push({ text: text.slice(pos, at) });
    pieces.push({ mark: { n: mark.n, index } });
    pos = at;
  });
  if (pos < text.length) pieces.push({ text: text.slice(pos) });
  return pieces;
}

/** Resalta en el margen la nota correspondiente a la marca pulsada. */
export function flashMarginNote(anchor: string, n: string, index: number): void {
  const aside = document.querySelector<HTMLElement>(`.verse-margin[data-note-for="${anchor}"]`);
  if (!aside) return;
  const notes = Array.from(aside.querySelectorAll<HTMLElement>('.note'));
  const target = notes.find((el) => el.dataset.noteN === n) ?? notes[index] ?? notes[0] ?? null;
  if (!target) return;
  target.classList.remove('note-flash');
  void target.offsetWidth;
  target.classList.add('note-flash');
  setTimeout(() => target.classList.remove('note-flash'), 1500);
}
