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

import { asset } from '$app/paths';
import { cachedJson, prefetchUrls } from './data-cache.ts';
import type { BookDoc, Canon, Index, Plan } from './types';

const cache = new Map<string, Promise<unknown>>();

// Los JSON de static/data se generan en tiempo de build, así que no aparecen en el
// union de AssetPath que SvelteKit conoce; `asset()` sólo les antepone la base.
type StaticAsset = Parameters<typeof asset>[0];
const dataUrl = (rel: string) => asset(`data/${rel}` as StaticAsset);

function loadJson<T>(rel: string): Promise<T> {
  const url = dataUrl(rel);
  let pending = cache.get(url) as Promise<T> | undefined;
  if (!pending) {
    pending = cachedJson<T>(url).catch((err) => {
      cache.delete(url);
      throw err;
    });
    cache.set(url, pending);
  }
  return pending;
}

export const loadIndex = () => loadJson<Index>('index.json');
export const loadCanon = () => loadJson<Canon>('canon.json');
export const loadPlan = () => loadJson<Plan>('plan.json');

export const loadBook = (lang: string, edition: string, book: string) =>
  loadJson<BookDoc>(`${lang}/${edition}/${book}.json`);

/** Prefetch ya lanzado por `lang/edition`, para no repetirlo en la sesión. */
const prefetched = new Set<string>();

/**
 * Baja en segundo plano todos los libros de una edición (más índice, canon y
 * plan) para poder leer sin conexión. Silencioso y sin bloquear la lectura.
 */
export function prefetchEdition(lang: string, edition: string, bookIds: string[]): Promise<void> {
  const key = `${lang}/${edition}`;
  if (prefetched.has(key)) return Promise.resolve();
  prefetched.add(key);
  const urls = [
    dataUrl('index.json'),
    dataUrl('canon.json'),
    dataUrl('plan.json'),
    ...bookIds.map((book) => dataUrl(`${key}/${book}.json`))
  ];
  return prefetchUrls(urls).catch(() => {
    prefetched.delete(key);
  });
}
