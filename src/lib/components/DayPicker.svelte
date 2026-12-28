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
  import type { Day } from '#lib/types.ts';

  let {
    open = $bindable(false),
    days,
    readDays,
    current,
    onSelect
  }: {
    open?: boolean;
    days: Day[];
    readDays: number[];
    current: number;
    onSelect: (n: number) => void;
  } = $props();

  const readSet = $derived(new Set(readDays));

  function close() {
    open = false;
  }

  function pick(n: number) {
    onSelect(n);
    close();
  }
</script>

<svelte:window
  onkeydown={(e: KeyboardEvent) => {
    if (open && e.key === 'Escape') close();
  }}
/>

<div
  class="modal {open ? 'modal-open' : ''}"
  role="dialog"
  aria-modal="true"
  aria-label="Elegir día"
>
  <div class="modal-box max-w-2xl">
    <div class="flex items-start justify-between gap-4">
      <div>
        <h3 class="text-lg">Elegir día</h3>
        <p class="text-xs opacity-60">{readDays.length} de 365 días leídos</p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" onclick={close}>Cerrar</button>
    </div>

    <div class="mt-4 grid max-h-[60vh] grid-cols-6 gap-1.5 overflow-y-auto p-1 sm:grid-cols-10">
      {#each days as day (day.n)}
        <button
          type="button"
          class="day-cell {readSet.has(day.n) ? 'day-read' : ''} {day.n === current
            ? 'day-current'
            : ''}"
          title={day.date}
          aria-label={`Día ${day.n}, ${day.date}${readSet.has(day.n) ? ', leído' : ''}`}
          aria-current={day.n === current ? 'date' : undefined}
          onclick={() => pick(day.n)}
        >
          {day.n}
        </button>
      {/each}
    </div>
  </div>
  <button type="button" class="modal-backdrop" aria-label="Cerrar" onclick={close}></button>
</div>
