<!--
Copyright 2026-2027 Jorge Javier Araya Navarro <jorgearaya@pm.me>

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
  import { goto } from '$app/navigation';
  import { getLocale } from '#lib/paraglide/runtime';
  import { appHref } from '#lib/urls.ts';
  import DataModal from '#lib/components/DataModal.svelte';
  import LocalePicker from '#lib/components/LocalePicker.svelte';
  import ThemePicker from '#lib/components/ThemePicker.svelte';
  import SiteFooter from '#lib/components/SiteFooter.svelte';
  import SocialMeta from '#lib/components/SocialMeta.svelte';
  import YearGrid from '#lib/components/YearGrid.svelte';
  import { createBackup } from '#lib/backup.ts';
  import { m } from '#lib/paraglide/messages';
  import {
    currentStreak,
    currentYear,
    dayOfYear,
    finalStreak,
    longestStreak,
    MAP_START_YEAR
  } from '#lib/streak.svelte.ts';
  import { SvelteSet } from 'svelte/reactivity';
  import { store } from '#lib/state.svelte.ts';

  const TOTAL_DAYS = 365;

  let todayDoy = dayOfYear();
  let today = $state<{ doy: number; day: number } | null>(null);
  let drawerOpen = $state(false);
  let importOpen = $state(false);

  /** El plan tiene 365 días; en año bisiesto el 366 muestra el fin de plan. */
  const todayPlanDay = $derived(todayDoy > TOTAL_DAYS ? null : todayDoy);

  /** Días leídos del año en curso: base de la racha, el récord y el progreso. */
  const currentRead = $derived(store.readDaysFor(currentYear));

  /** Todos los años del mapa (desde 2026), en orden ascendente. */
  const years = $derived.by(() => {
    const list = Object.keys(store.readDaysByYear).map(Number);
    for (let year = MAP_START_YEAR; year <= currentYear; year++) {
      if (!list.includes(year)) list.push(year);
    }
    if (!list.includes(currentYear)) list.push(currentYear);
    return list
      .sort((a, b) => a - b)
      .map((year) => {
        const read = store.readDaysFor(year);
        return {
          year,
          days: TOTAL_DAYS,
          today: year === currentYear ? (today?.doy ?? null) : null,
          read: new SvelteSet(read),
          closed: year < currentYear,
          readCount: read.length,
          best: longestStreak(read),
          finalStreak: finalStreak(read, TOTAL_DAYS)
        };
      })
      .filter((y) => !y.closed || y.readCount > 0);
  });

  const done = $derived(currentRead.length);
  const streak = $derived(today ? currentStreak(currentRead, today.doy) : 0);
  const best = $derived(longestStreak(currentRead));

  function goToReadings(): void {
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- appHref ya devuelve la ruta localizada
    void goto(appHref('/b', getLocale()));
  }

  function pickDay(year: number, day: number): void {
    // Los años cerrados son histórico no navegable.
    if (year !== currentYear) return;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- appHref ya devuelve la ruta localizada
    void goto(`${appHref('/b', getLocale())}?d=${day}`);
  }

  function openImport(): void {
    drawerOpen = false;
    importOpen = true;
  }

  function downloadBackup(): void {
    const backup = createBackup(store.readDaysByYear, getLocale(), store.editionByLang);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `bible-a-year-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    drawerOpen = false;
  }

  // Al volver del lector (que persiste al ocultarse) se releen los datos.
  function refreshOnVisible(): void {
    if (document.visibilityState === 'visible') store.init();
  }

  $effect(() => {
    if (today === null) {
      const doy = dayOfYear();
      today = { doy, day: doy > TOTAL_DAYS ? 0 : doy };
    }
    store.init();
  });
</script>

<svelte:window onvisibilitychange={refreshOnVisible} onfocus={refreshOnVisible} />

<svelte:head>
  <title>{m.browser_title()}</title>
  <meta name="description" content={m.app_subtitle()} />
</svelte:head>

<SocialMeta title={m.app_title()} description={m.app_subtitle()} />

<div class="drawer min-h-dvh">
  <input id="data-drawer" type="checkbox" class="drawer-toggle" bind:checked={drawerOpen} />
  <div class="drawer-content flex min-h-dvh flex-col overflow-x-clip">
    <div class="mx-auto flex w-full max-w-4xl justify-start px-3 pt-3">
      <button
        type="button"
        class="btn btn-square btn-ghost btn-sm"
        aria-label={m.dashboard_menu_open_aria()}
        onclick={() => (drawerOpen = true)}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>
    </div>

    <main class="mx-auto w-full max-w-4xl flex-1 px-4 pt-4 pb-10">
      <header class="mb-10 text-center">
        <h1 class="text-5xl">{m.app_title()}</h1>
        <p class="mt-3 text-lg opacity-70">
          {m.app_subtitle()}
        </p>
        <div class="mt-6">
          <button type="button" class="btn btn-lg btn-primary" onclick={goToReadings}>
            {#if todayPlanDay}
              {m.dashboard_cta({ day: String(todayPlanDay).padStart(3, '0'), year: currentYear })}
            {:else}
              {m.dashboard_cta_generic()}
            {/if}
          </button>
        </div>
      </header>

      <section class="about-band" aria-label={m.about_title()}>
        <p class="leading-relaxed opacity-80">
          {m.about_plan()}
          <a
            class="link link-primary"
            href="https://scriptura.fsspx.org/"
            rel="noopener noreferrer"
            target="_blank"
          >
            {m.about_scriptura()}
          </a>{m.about_plan_after()}
        </p>
        <p class="mt-3 text-sm opacity-60">{m.about_no_affiliation()}</p>
      </section>

      <section class="mb-10" aria-labelledby="streak-title">
        <div class="mb-3 flex items-end justify-between gap-4">
          <div>
            <h2 id="streak-title" class="text-xl">{m.dashboard_streak_title()}</h2>
            <p class="text-sm opacity-60">
              {m.dashboard_streak_hint()}
            </p>
          </div>
          {#if done > 0}
            <dl class="flex gap-6 text-center">
              <div>
                <dt class="text-xs opacity-60">{m.dashboard_stat_streak()}</dt>
                <dd class="text-2xl font-bold">{streak}</dd>
              </div>
              <div>
                <dt class="text-xs opacity-60">{m.dashboard_stat_record()}</dt>
                <dd class="text-2xl font-bold">{best}</dd>
              </div>
              <div>
                <dt class="text-xs opacity-60">{m.dashboard_stat_done()}</dt>
                <dd class="text-2xl font-bold">
                  {done}<span class="text-sm opacity-50">/{TOTAL_DAYS}</span>
                </dd>
              </div>
            </dl>
          {/if}
        </div>
        <YearGrid {years} onPick={pickDay} />
      </section>

      <section class="mt-10" aria-labelledby="sites-title">
        <h2 id="sites-title" class="mb-3 text-xl">{m.sites_title()}</h2>
        <ul class="grid gap-4 sm:grid-cols-2">
          <li class="rounded-box border border-base-300 bg-base-200/40 p-5">
            <a
              class="link font-semibold link-primary"
              href="https://scriptura.fsspx.org/"
              target="_blank"
              rel="noopener noreferrer"
            >
              scriptura.fsspx.org
            </a>
            <p class="mt-2 text-sm leading-relaxed opacity-80">{m.sites_scriptura()}</p>
          </li>
          <li class="rounded-box border border-base-300 bg-base-200/40 p-5">
            <a
              class="link font-semibold link-primary"
              href="https://calmet.cc/"
              target="_blank"
              rel="noopener noreferrer"
            >
              calmet.cc
            </a>
            <p class="mt-2 text-sm leading-relaxed opacity-80">{m.sites_calmet()}</p>
          </li>
          <li class="rounded-box border border-base-300 bg-base-200/40 p-5">
            <a
              class="link font-semibold link-primary"
              href="https://sermonry.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              sermonry.com
            </a>
            <p class="mt-2 text-sm leading-relaxed opacity-80">{m.sites_sermonry()}</p>
          </li>
          <li class="rounded-box border border-base-300 bg-base-200/40 p-5">
            <a
              class="link font-semibold link-primary"
              href="https://sacra-traditio.org/"
              target="_blank"
              rel="noopener noreferrer"
            >
              sacra-traditio.org
            </a>
            <p class="mt-2 text-sm leading-relaxed opacity-80">{m.sites_sacra()}</p>
          </li>
        </ul>
      </section>
    </main>

    <SiteFooter />
  </div>

  <div class="drawer-side z-50">
    <label for="data-drawer" class="drawer-overlay" aria-label={m.picker_close()}></label>
    <aside class="min-h-full w-72 bg-base-200">
      <div class="menu w-full p-4">
        <h2 class="menu-title">{m.locale_picker_aria()}</h2>
        <LocalePicker />
        <h2 class="mt-4 menu-title">{m.theme_label()}</h2>
        <ThemePicker />
        <h2 class="mt-4 menu-title">{m.dashboard_menu_title()}</h2>
        <ul>
          <li>
            <button type="button" onclick={openImport}>{m.dashboard_menu_import()}</button>
          </li>
          <li>
            <button type="button" onclick={downloadBackup}>{m.dashboard_menu_export()}</button>
          </li>
        </ul>
        <p class="mt-3 px-2 text-xs leading-relaxed opacity-60">{m.dashboard_menu_hint()}</p>
      </div>
    </aside>
  </div>
</div>

<DataModal bind:open={importOpen} />
