<!--
Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
-->

<script lang="ts">
  import { store } from '#lib/state.svelte.ts';
  import { THEMES, type ThemeId } from '#lib/theme.ts';

  /**
   * Un cuadro por tema. Tocar el activo lo deselecciona: vuelve a seguir el
   * esquema del sistema (claro → nord, oscuro → dracula).
   */
  function pick(id: ThemeId): void {
    store.setTheme(store.theme === id ? null : id);
  }
</script>

<div class="grid grid-cols-4 gap-2">
  {#each THEMES as theme (theme.id)}
    <!-- data-theme local: el cuadro se pinta con las variables de su tema. -->
    <button
      type="button"
      data-theme={theme.id}
      class="aspect-square w-full rounded-lg border border-base-300 bg-base-100 p-1.5 shadow-sm transition {store.theme ===
      theme.id
        ? 'ring-2 ring-primary ring-offset-2 ring-offset-base-200'
        : 'opacity-80 hover:opacity-100'}"
      aria-pressed={store.theme === theme.id}
      aria-label={theme.id}
      title={theme.id}
      onclick={() => pick(theme.id)}
    >
      <span class="flex h-full w-full items-end justify-start gap-1">
        <span class="h-2 w-2 rounded-full bg-primary"></span>
        <span class="h-2 w-2 rounded-full bg-accent"></span>
        <span class="h-2 w-2 rounded-full bg-base-content"></span>
      </span>
    </button>
  {/each}
</div>
