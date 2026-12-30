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

import { ANCHOR_SLOP, HEADER_OFFSET, type ScrollTarget } from './types.ts';

/** Posición guardada de lectura (compatible con `ScrollPos` del store). */
export interface SavedPosition {
  anchor?: string;
  offset?: number;
  ratio: number;
}

/** Ancla capturada antes de cambiar el tamaño de texto. */
export interface ScaleAnchor {
  anchor?: string;
  /** Offset en pantalla del ancla; `null` si ya había un versículo empezado. */
  keepOffset: number | null;
}

/** Todos los versículos renderizados, en orden del DOM. */
export function collectVerseEls(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-verse]'));
}

/**
 * Scroll máximo del contenido de lectura: la posición en la que los botones
 * del final (marcar/desmarcar y regresar) quedan a la vista. Lo que quede
 * debajo (el pie del sitio) no cuenta ni para el progreso ni para la posición.
 */
export function readingScrollMax(mainEl: HTMLElement | null): number {
  const footer = mainEl?.querySelector<HTMLElement>('[data-reading-footer]');
  const end = footer ?? mainEl?.lastElementChild ?? mainEl;
  if (!end) return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const endBottom = end.getBoundingClientRect().bottom + window.scrollY;
  return Math.max(1, Math.round(endBottom - window.innerHeight));
}

/** Scroll efectivo de lectura: descarta lo que se pase del final del contenido. */
export function readingScrollY(max: number): number {
  return Math.min(window.scrollY, max);
}

/** Altura real del encabezado fijo (varía según el ancho de la ventana). */
export function headerBottom(): number {
  const header = document.querySelector<HTMLElement>('header');
  return header ? Math.round(header.getBoundingClientRect().bottom) : HEADER_OFFSET;
}

/**
 * Último versículo cuyo borde superior ya pasó el encabezado a ese scroll, o
 * `null` si todavía no ha empezado ninguno (estamos en la cabecera de la
 * lectura: título, cita, argumento del capítulo…).
 *
 * El límite es la altura real del encabezado fijo (no una constante): si se
 * usa un valor fijo, un versículo que queda tapado a medias por la barra no
 * cuenta como «ya empezado» y el lector pierde su ancla al cambiar el texto
 * de tamaño.
 */
export function anchorElAtTop(verseEls: HTMLElement[], scroll: number): HTMLElement | null {
  if (!verseEls.length) return null;
  let lo = 0;
  let hi = verseEls.length - 1;
  let best: HTMLElement | null = null;
  const limit = scroll + headerBottom() + ANCHOR_SLOP;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const docTop = verseEls[mid].getBoundingClientRect().top + window.scrollY;
    if (docTop <= limit) {
      best = verseEls[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

/** Último versículo cuyo borde superior ya pasó el encabezado a ese scroll. */
export function currentAnchorEl(verseEls: HTMLElement[], scroll: number): HTMLElement | undefined {
  return anchorElAtTop(verseEls, scroll) ?? verseEls[0];
}

/** Busca un versículo por su `data-verse` («libro-capítulo-versículo»). */
export function verseByAnchor(
  verseEls: HTMLElement[],
  anchor: string | undefined
): HTMLElement | null {
  if (!anchor) return null;
  return (
    verseEls.find((node) => node.dataset.verse === anchor) ??
    document.querySelector<HTMLElement>(`[data-verse="${anchor}"]`)
  );
}

/** Busca un versículo del DOM por referencia `book:ch[:v]`. */
export function findVerseEl(ref: string): HTMLElement | null {
  const [book, ch, verse] = ref.split(':');
  const selector = verse
    ? `[data-verse="${book}-${ch}-${verse}"]`
    : `[data-verse^="${book}-${ch}-"]`;
  return document.querySelector<HTMLElement>(selector);
}

/** Posición de lectura actual (versículo ancla + offset en el viewport). */
export function positionSnapshot(
  mainEl: HTMLElement | null,
  verseEls: HTMLElement[]
): { anchor?: string; offset?: number } {
  const scroll = readingScrollY(readingScrollMax(mainEl));
  const el = currentAnchorEl(verseEls, scroll);
  if (!el) return {};
  return {
    anchor: el.dataset.verse,
    offset: Math.round(el.getBoundingClientRect().top + window.scrollY - scroll)
  };
}

export function scrollToEl(el: HTMLElement): void {
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  window.scrollTo({ top: Math.max(0, top) });
}

export function flash(el: HTMLElement): void {
  el.classList.remove('verse-flash');
  void el.offsetWidth;
  el.classList.add('verse-flash');
  setTimeout(() => el.classList.remove('verse-flash'), 1600);
}

/** Coloca el scroll en un destino pendiente; `false` si el destino no está en el DOM. */
export function scrollToPendingTarget(target: ScrollTarget, verseEls: HTMLElement[]): boolean {
  const el = target.ref
    ? findVerseEl(target.ref)
    : target.anchor
      ? verseByAnchor(verseEls, target.anchor)
      : null;
  if (!el) return false;
  const offset = target.offset ?? HEADER_OFFSET;
  window.scrollTo({
    top: Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - offset))
  });
  if (target.flash) flash(el);
  return true;
}

/** Restaura la última posición guardada de un día; `false` si no había ninguna. */
export function scrollToSaved(
  pos: SavedPosition | undefined,
  verseEls: HTMLElement[],
  max: number
): boolean {
  if (!pos) return false;
  if (pos.anchor) {
    const el = verseByAnchor(verseEls, pos.anchor);
    if (el) {
      const offset = pos.offset ?? -HEADER_OFFSET;
      const top = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, Math.min(Math.round(top), max)) });
      return true;
    }
  }
  window.scrollTo({ top: Math.round(pos.ratio * max) });
  return true;
}

/**
 * Ancla a conservar cuando cambia el tamaño de texto:
 *
 * - Si ya hay un versículo empezado (el que encabeza la zona visible, aunque
 *   el encabezado lo tape a medias) se guarda para recolocarlo justo bajo el
 *   encabezado.
 * - Si todavía no ha empezado ninguno (estamos en la cabecera de la lectura o
 *   en el resumen previo al primer versículo) se conserva la posición en
 *   pantalla de ese primer versículo: el texto que crece por encima no debe
 *   empujarlo fuera de la vista ni dejar sólo el resumen en pantalla.
 */
export function captureScaleAnchor(verseEls: HTMLElement[]): ScaleAnchor {
  const passed = anchorElAtTop(verseEls, window.scrollY);
  const anchorEl = passed ?? verseEls[0] ?? null;
  const anchor = anchorEl?.dataset.verse;
  const keepOffset = passed || !anchorEl ? null : Math.round(anchorEl.getBoundingClientRect().top);
  return { anchor, keepOffset };
}

/** Recoloca el scroll tras cambiar el tamaño de texto según el ancla capturada. */
export function restoreScaleAnchor(captured: ScaleAnchor, verseEls: HTMLElement[]): void {
  window.dispatchEvent(new Event('notes:layout'));
  const el = verseByAnchor(verseEls, captured.anchor);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const target = captured.keepOffset !== null ? top - captured.keepOffset : top - headerBottom();
  window.scrollTo({ top: Math.max(0, Math.round(target)) });
}
