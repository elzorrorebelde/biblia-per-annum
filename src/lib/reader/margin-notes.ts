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

/** Caché no reactiva de métricas de fuente para alinear líneas base. */
const baselineCache: Record<string, number> = {};

/** Distancia desde el borde superior del bloque hasta la línea base de su primera línea. */
export function firstBaseline(el: HTMLElement): number {
  const cs = getComputedStyle(el);
  const key = `${cs.fontStyle}|${cs.fontWeight}|${cs.fontSize}|${cs.fontFamily}|${cs.lineHeight}`;
  const cached = baselineCache[key];
  if (cached !== undefined) return cached;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return 0;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText('Hg');
  const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
  const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
  const lineHeight = cs.lineHeight === 'normal' ? ascent + descent : parseFloat(cs.lineHeight);
  const offset = (lineHeight - (ascent + descent)) / 2 + ascent;
  baselineCache[key] = offset;
  return offset;
}

/**
 * Apila las notas del margen: cada una arranca a la altura de su versículo y,
 * si se solapan con la anterior, se desplaza hacia abajo. Al estar fuera del
 * flujo no estiran las filas de texto.
 */
export function layoutNotes(): void {
  const rail = document.querySelector<HTMLElement>('.margin-rail');
  const notes = Array.from(document.querySelectorAll<HTMLElement>('.verse-margin'));
  const spacer = document.querySelector<HTMLElement>('[data-notes-spacer]');
  if (spacer) spacer.style.height = '0px';
  if (!notes.length || !rail) return;
  if (!window.matchMedia('(min-width: 768px)').matches) {
    for (const note of notes) note.style.top = '';
    return;
  }
  const railTop = rail.getBoundingClientRect().top + window.scrollY;
  let lastBottom = -Infinity;
  for (const note of notes) {
    const anchorId = note.dataset.noteFor;
    const anchorEl = anchorId
      ? document.querySelector<HTMLElement>(`[data-verse="${anchorId}"]`)
      : null;
    if (!anchorEl) continue;
    const wrap = note.querySelector<HTMLElement>('.note-wrap');
    const clip = note.querySelector<HTMLElement>('.note-clip');
    const isOpen = wrap?.classList.contains('is-open') ?? false;
    if (wrap && clip && !isOpen) {
      wrap.dataset.overflow = clip.scrollHeight > clip.clientHeight + 2 ? '1' : '';
    }
    note.classList.toggle('has-overflow', wrap?.dataset.overflow === '1');
    note.style.top = '';
    const anchorTop = anchorEl.getBoundingClientRect().top + window.scrollY;
    const gap = 10;
    const anchored = lastBottom + gap <= anchorTop - 2;
    let top = anchored ? anchorTop - 2 : lastBottom + gap;
    note.style.top = `${Math.round(top - railTop)}px`;
    if (anchored) {
      // alinear la línea base de la primera línea de la nota con la del versículo
      const noteText = note.querySelector<HTMLElement>('.note');
      if (noteText) {
        const noteBaseline =
          noteText.getBoundingClientRect().top + window.scrollY + firstBaseline(noteText);
        const verseBaseline = anchorTop + firstBaseline(anchorEl);
        top += verseBaseline - noteBaseline;
        note.style.top = `${Math.round(top - railTop)}px`;
      }
    }
    lastBottom = top + note.offsetHeight;
  }
  if (spacer) {
    const footer = document.querySelector<HTMLElement>('[data-reading-footer]');
    const footerTop = footer
      ? footer.getBoundingClientRect().top + window.scrollY
      : document.documentElement.scrollHeight;
    spacer.style.height = `${Math.max(0, Math.ceil(lastBottom + 28 - footerTop))}px`;
  }
}
