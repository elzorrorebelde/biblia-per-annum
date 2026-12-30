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

import { prefetchEdition } from '#lib/data.ts';
import { canPrefetch, requestPersistence } from '#lib/data-cache.ts';

/**
 * Descarga en segundo plano la edición activa para leer sin conexión. Se hace
 * en tiempo ocioso, después de pintar el día, y se calla si el usuario pidió
 * ahorro de datos o no hay red.
 */
export function schedulePrefetch(
  order: string[] | null | undefined,
  currentLang: string,
  currentEdition: string
): void {
  if (!order || !canPrefetch()) return;
  requestPersistence();
  const run = () => void prefetchEdition(currentLang, currentEdition, order);
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}
