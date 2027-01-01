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
  import { m } from '#lib/paraglide/messages';
  import { getLocale } from '#lib/paraglide/runtime';
  import { closedSquareFor, squareFor } from '#lib/streak.svelte.ts';

  let {
    years,
    onPick
  }: {
    years: {
      year: number;
      days: number;
      today: number | null;
      read: ReadonlySet<number>;
      closed: boolean;
      readCount: number;
      best: number;
      finalStreak: number;
    }[];
    onPick: (year: number, day: number) => void;
  } = $props();

  function stateClass(day: number, today: number | null, read: ReadonlySet<number>): string {
    const state = today === null ? 'pending' : squareFor(day, today, read);
    return `year-cell year-${state}`;
  }

  /** Año cerrado: leído en verde atenuado; no leído, tachado con diagonal. */
  function closedClass(day: number, read: ReadonlySet<number>): string {
    const state = closedSquareFor(day, read);
    return `year-cell year-${state} year-past`;
  }

  /** Porcentaje legible (redondeado) de días leídos sobre los del año. */
  function percentOf(done: number, total: number): string {
    return new Intl.NumberFormat(getLocale(), {
      style: 'percent',
      maximumFractionDigits: 0
    }).format(total > 0 ? done / total : 0);
  }

  function titleFor(year: number, day: number): string {
    const label = new Intl.DateTimeFormat(getLocale(), {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }).format(new Date(year, 0, day));
    return `${label} — ${m.reader_day({ day })}`;
  }

  /** Margen (px) que se deja entre el cuadro de hoy y el borde del scroller. */
  const MARGIN = 18;

  let scroller: HTMLDivElement | undefined = $state();
  let settled = false;

  /**
   * Desplaza el carrusel lo justo para que el cuadro de hoy entre en la vista,
   * sin centrarlo y sin tocar el scroll vertical de la página.
   */
  function ensureTodayVisible(smooth: boolean): void {
    if (!scroller) return;
    const cell = scroller.querySelector<HTMLElement>('.year-today');
    if (!cell) return;
    const box = scroller.getBoundingClientRect();
    const r = cell.getBoundingClientRect();
    let delta = 0;
    if (r.left < box.left + MARGIN) delta = r.left - box.left - MARGIN;
    else if (r.right > box.right - MARGIN) delta = r.right - box.right + MARGIN;
    if (delta === 0) return;
    scroller.scrollTo({
      left: scroller.scrollLeft + delta,
      behavior: smooth ? 'smooth' : 'instant'
    });
  }

  // `today` llega en un efecto del padre (SSR lo renderiza como null), así que
  // este efecto se re-ejecuta cuando (`years`) cambia y ya hay `.year-today`.
  $effect(() => {
    void years;
    if (!scroller) return;
    ensureTodayVisible(settled);
    settled = true;
  });

  $effect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      if (settled) ensureTodayVisible(true);
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  });
</script>

<div
  class="year-scroller"
  role="region"
  aria-label={m.dashboard_streak_title()}
  bind:this={scroller}
>
  {#each years as y (y.year)}
    <div class="year-grid">
      <div class="year-head">
        <p class="year-label">{y.year}</p>
        {#if y.closed}
          <dl class="year-stats">
            <div>
              <dt>{m.dashboard_stat_done()}</dt>
              <dd>{y.readCount}/{y.days} ({percentOf(y.readCount, y.days)})</dd>
            </div>
            <div>
              <dt>{m.dashboard_stat_record()}</dt>
              <dd>{y.best}</dd>
            </div>
            <div>
              <dt>{m.dashboard_year_final_streak()}</dt>
              <dd>{y.finalStreak}</dd>
            </div>
          </dl>
        {/if}
      </div>
      <div class="year-cells">
        {#each Array.from({ length: y.days }, (_, i) => i + 1) as day (day)}
          {#if y.closed}
            <span
              class={closedClass(day, y.read)}
              title={titleFor(y.year, day)}
              aria-label={m.picker_day_aria({ day, date: String(y.year), read: '' })}
              role="img"
            ></span>
          {:else}
            <button
              type="button"
              class={stateClass(day, y.today, y.read)}
              title={titleFor(y.year, day)}
              aria-label={m.picker_day_aria({ day, date: String(y.year), read: '' })}
              onclick={() => onPick(y.year, day)}
            ></button>
          {/if}
        {/each}
      </div>
    </div>
  {/each}
</div>
