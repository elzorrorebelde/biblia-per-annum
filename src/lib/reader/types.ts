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

import type { Note } from '../types.ts';

/** Notas del margen de un versículo, en orden de lectura. */
export interface MarginNoteItem {
  anchor: string;
  verse: number;
  notes: Note[];
}

/** Estado guardado en cada entrada del historial (ver `App.PageState`). */
export type HistoryState = App.PageState;

/** Destino de scroll pendiente tras cargar el contenido de un día. */
export interface ScrollTarget {
  ref?: string;
  anchor?: string;
  offset?: number;
  flash?: boolean;
}

/** Posición de lectura a la que vuelve el botón «Volver a la lectura». */
export interface ReturnTarget {
  day: number;
  anchor?: string;
  offset?: number;
}

/** Altura aproximada del encabezado fijo cuando aún no está en el DOM. */
export const HEADER_OFFSET = 92;

/** Días del plan de lectura. */
export const TOTAL_DAYS = 365;

/** day === 0: se llegó al final del plan (día 366 de un año bisiesto). */
export const PLAN_FINISHED = 0;

/**
 * Tolerancia (px) para dar por «empezado» un versículo justo bajo la barra.
 * El encabezado mide fracciones de píxel y el scroll es entero: tras
 * recolocar un versículo bajo la barra su borde puede quedar unas décimas
 * por encima del límite y perder el ancla en el siguiente ajuste.
 */
export const ANCHOR_SLOP = 2;
