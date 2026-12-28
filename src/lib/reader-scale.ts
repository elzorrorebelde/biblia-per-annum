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

/** Paradas del deslizador de tamaño de texto del lector (estilo Kindle). */
export const READER_SCALES = [1, 1.12, 1.26, 1.41, 1.59, 1.78, 2] as const;

/**
 * Nivel por defecto: la primera parada (factor 1, «sin modificar»), de modo que
 * quien nunca toque el deslizador vea exactamente la tipografía de siempre.
 */
export const DEFAULT_SCALE_INDEX = 0;

/** Normaliza un índice de parada (fuera de rango o no numérico → por defecto). */
export function clampScaleIndex(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return DEFAULT_SCALE_INDEX;
  return Math.min(Math.max(value, 0), READER_SCALES.length - 1);
}

/** Multiplicador de tipografía para un índice de parada. */
export function readerScaleFactor(index: number): number {
  return READER_SCALES[clampScaleIndex(index)];
}
