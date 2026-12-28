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

/**
 * Caché de los textos (`static/data/**`) con la Cache API.
 *
 * El nombre de la caché lleva la versión de los datos del build: al cambiar los
 * JSON cambia el nombre y las cachés viejas se podan antes de leer, así nunca se
 * sirve una copia de un build anterior. El service worker no toca estas
 * respuestas: los datos los posee únicamente esta capa.
 */

const DATA_PREFIX = 'bp-data-';
const DATA_CACHE = `${DATA_PREFIX}${__DATA_VERSION__}`;

let opened: Promise<Cache | null> | null = null;
let persisted = false;

/** Abre la caché del build actual y poda las de versiones anteriores (una vez). */
function openDataCache(): Promise<Cache | null> {
  if (opened) return opened;
  opened = (async (): Promise<Cache | null> => {
    if (typeof caches === 'undefined') return null;
    try {
      const cache = await caches.open(DATA_CACHE);
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(DATA_PREFIX) && name !== DATA_CACHE)
          .map((name) => caches.delete(name))
      );
      return cache;
    } catch {
      return null;
    }
  })();
  return opened;
}

/** Guarda la respuesta en la caché del build; ignora cuota llena o `put` fallido. */
async function putSafe(cache: Cache, url: string, res: Response): Promise<void> {
  if (!res.ok) return;
  try {
    await cache.put(url, res.clone());
  } catch {
    /* cuota llena o almacenamiento deshabilitado: seguimos sin cachear */
  }
}

/**
 * GET de un JSON con caché: primero la caché del build, luego la red (y se
 * guarda). Pensado para llamarse en el cliente, después de montar.
 */
export async function cachedJson<T>(url: string): Promise<T> {
  const cache = await openDataCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) return (await hit.json()) as T;
    } catch {
      /* entrada corrupta: se ignora y se pide a la red */
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar ${url} (HTTP ${res.status})`);
  if (cache) void putSafe(cache, url, res);
  return (await res.json()) as T;
}

/** ¿Tiene sentido bajar textos en segundo plano? (ahorro de datos, 2G, offline) */
export function canPrefetch(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (navigator.onLine === false) return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return false;
  return true;
}

/** Pide al navegador que no desaloje la caché si hay presión de espacio. */
export function requestPersistence(): void {
  if (persisted) return;
  persisted = true;
  void navigator.storage?.persist?.().catch(() => {
    /* el navegador puede negarse; no es un error */
  });
}

/**
 * Rellena la caché con las URLs que falten (las ya guardadas se saltan).
 * Nunca rechaza: si se llena la cuota o falla la red, se detiene en silencio.
 */
export async function prefetchUrls(urls: string[], concurrency = 4): Promise<void> {
  const cache = await openDataCache();
  if (!cache) return;

  const pending: string[] = [];
  for (const url of urls) {
    try {
      if (!(await cache.match(url))) pending.push(url);
    } catch {
      pending.push(url);
    }
  }
  if (pending.length === 0) return;

  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < pending.length) {
      const url = pending[next++];
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        await cache.put(url, res);
      } catch {
        /* cuota llena, red caída o almacenamiento deshabilitado: paramos */
        return;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, worker));
}
