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
 * Evita que la pantalla se apague mientras la pestaña está visible y enfocada
 * (Screen Wake Lock API), pensado para leer en el móvil.
 *
 * El navegador puede no soportar la API o negar el bloqueo (ahorro de batería,
 * pestaña sin foco…): en ese caso no pasa nada y la lectura sigue igual. Al
 * ocultar la pestaña o perder el foco se suelta, y al volver se pide de nuevo.
 *
 * Devuelve la función que lo desactiva (para `$effect`).
 */
export function keepScreenAwake(): () => void {
  let sentinel: WakeLockSentinel | null = null;
  let pending = false;
  let stopped = false;

  const allowed = () => !stopped && document.visibilityState === 'visible' && document.hasFocus();

  const release = () => {
    const current = sentinel;
    sentinel = null;
    if (current) void current.release().catch(() => {});
  };

  const acquire = async () => {
    if (!allowed() || sentinel || pending) return;
    if (!('wakeLock' in navigator)) return;
    pending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!allowed()) {
        // Mientras se resolvía la petición la pestaña perdió el foco o se ocultó.
        void lock.release().catch(() => {});
        return;
      }
      sentinel = lock;
      lock.addEventListener('release', () => {
        if (sentinel === lock) sentinel = null;
      });
    } catch {
      // Petición rechazada (ahorro de batería, permisos…): se ignora.
    } finally {
      pending = false;
    }
  };

  const update = () => {
    if (allowed()) void acquire();
    else release();
  };

  document.addEventListener('visibilitychange', update);
  window.addEventListener('focus', update);
  window.addEventListener('blur', update);
  // Algunos navegadores sólo conceden el bloqueo tras un toque: se reintenta.
  document.addEventListener('pointerdown', update, { passive: true });
  update();

  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('focus', update);
    window.removeEventListener('blur', update);
    document.removeEventListener('pointerdown', update);
    release();
  };
}
