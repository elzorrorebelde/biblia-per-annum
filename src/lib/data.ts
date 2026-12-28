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
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`No se pudo cargar ${rel} (HTTP ${res.status})`);
        return res.json() as Promise<T>;
      })
      .catch((err) => {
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
