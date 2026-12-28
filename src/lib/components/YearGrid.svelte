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
  import { squareFor } from '#lib/streak.svelte.ts';

  let {
    years,
    onPick
  }: {
    years: { year: number; days: number; today: number | null; read: number[] }[];
    onPick: (year: number, day: number) => void;
  } = $props();

  function stateClass(day: number, today: number | null, read: number[]): string {
    const state = today === null ? 'pending' : squareFor(day, today, read);
    return `year-cell year-${state}`;
  }

  function titleFor(year: number, day: number): string {
    const label = new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }).format(new Date(year, 0, day));
    return `${label} — día ${day} del plan`;
  }
</script>

<div class="year-scroller" role="region" aria-label="Histórico de lectura">
  {#each years as y (y.year)}
    <div class="year-grid">
      <p class="year-label">{y.year}</p>
      <div class="year-cells">
        {#each Array.from({ length: y.days }, (_, i) => i + 1) as day (day)}
          <button
            type="button"
            class={stateClass(day, y.today, y.read)}
            title={titleFor(y.year, day)}
            aria-label={`Día ${day} del plan de ${y.year}`}
            onclick={() => onPick(y.year, day)}
          ></button>
        {/each}
      </div>
    </div>
  {/each}
</div>
