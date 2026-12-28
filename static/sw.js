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

// Service worker: guarda el «shell» (documentos y recursos inmutables) para
// que la app instalada abra sin conexión. Los textos de `data/**` NO pasan por
// aquí a propósito: los administra la capa de caché de la página, con nombre
// versionado por build (ver src/lib/data-cache.ts).
const SHELL_CACHE = 'bp-shell-v1';
// Prefijos que este service worker no debe borrar: los datos son de la página.
const DATA_PREFIX = 'bp-data-';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => !name.startsWith('bp-shell') && !name.startsWith(DATA_PREFIX))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

/** Cache-first para recursos con hash: si está, se sirve; si no, va a la red. */
async function cacheFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) void cache.put(request, res.clone()).catch(() => {});
  return res;
}

/**
 * Network-first para navegaciones: el HTML siempre se intenta fresco (el build
 * cambia y los chunks llevan hash). Sin red, se cae al documento guardado
 * ignorando la query (`?d=N`), que es el mismo shell.
 */
async function navigate(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) void cache.put(request, res.clone()).catch(() => {});
    return res;
  } catch {
    const cached =
      (await cache.match(request)) ?? (await cache.match(request, { ignoreSearch: true }));
    return cached ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request));
    return;
  }

  // Sólo los recursos inmutables del build (`/_app/immutable/…`).
  if (url.pathname.includes('/_app/immutable/')) {
    event.respondWith(cacheFirst(request));
  }

  // Todo lo demás (incluidos los JSON de `data/**`) lo resuelve la página.
});
