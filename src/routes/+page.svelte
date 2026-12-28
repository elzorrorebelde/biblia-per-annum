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
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import DataModal from '#lib/components/DataModal.svelte';
  import YearGrid from '#lib/components/YearGrid.svelte';
  import { createBackup } from '#lib/backup.ts';
  import { currentStreak, currentYear, dayOfYear, longestStreak } from '#lib/streak.svelte.ts';
  import { store } from '#lib/state.svelte.ts';

  const TOTAL_DAYS = 365;

  let todayDoy = dayOfYear();
  let today = $state<{ doy: number; day: number } | null>(null);
  let drawerOpen = $state(false);
  let importOpen = $state(false);

  /** El plan tiene 365 días; en año bisiesto el 366 muestra el fin de plan. */
  const todayPlanDay = $derived(todayDoy > TOTAL_DAYS ? null : todayDoy);

  const years = $derived.by(() => {
    return [
      { year: currentYear, days: TOTAL_DAYS, today: today?.doy ?? null, read: store.readDays }
    ];
  });

  const done = $derived(store.readDays.length);
  const streak = $derived(today ? currentStreak(store.readDays, today.doy) : 0);
  const best = $derived(longestStreak(store.readDays));

  function goToReadings(): void {
    void goto(resolve('/b'));
  }

  function pickDay(_year: number, day: number): void {
    void goto(resolve(`/b?d=${day}`));
  }

  function openImport(): void {
    drawerOpen = false;
    importOpen = true;
  }

  function downloadBackup(): void {
    const backup = createBackup(store.readDays, store.lang, store.editionByLang);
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
  <title>Biblia en 1 año</title>
  <meta name="description" content="Plan de lectura de la Biblia católica en un año" />
</svelte:head>

<div class="drawer min-h-dvh">
  <input id="data-drawer" type="checkbox" class="drawer-toggle" bind:checked={drawerOpen} />
  <div class="drawer-content flex min-h-dvh flex-col">
    <div class="mx-auto flex w-full max-w-4xl justify-start px-3 pt-3">
      <button
        type="button"
        class="btn btn-square btn-ghost btn-sm"
        aria-label="Abrir menú de datos"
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
        <h1 class="text-5xl">La Biblia en 1 año</h1>
        <p class="mt-3 text-lg opacity-70">
          El canon de la Biblia de la Iglesia Católica, según los concilios de Hipona
          (393&nbsp;d.&nbsp;C.) y Cartago (397&nbsp;d.&nbsp;C.), para leer en 1 año.
        </p>
        <div class="mt-6">
          <button type="button" class="btn btn-lg btn-primary" onclick={goToReadings}>
            {#if todayPlanDay}
              Ir a las lecturas para el día {String(todayPlanDay).padStart(3, '0')} de {currentYear}
            {:else}
              Ver el plan de lecturas
            {/if}
          </button>
        </div>
      </header>

      <section class="mb-10" aria-labelledby="streak-title">
        <div class="mb-3 flex items-end justify-between gap-4">
          <div>
            <h2 id="streak-title" class="text-xl">Histórico de tu racha de lectura</h2>
            <p class="text-sm opacity-60">
              Un cuadro por día del plan: verde, leído; cuadro vacío, no leído.
            </p>
          </div>
          {#if done > 0}
            <dl class="flex gap-6 text-center">
              <div>
                <dt class="text-xs opacity-60">Racha</dt>
                <dd class="text-2xl font-bold">{streak}</dd>
              </div>
              <div>
                <dt class="text-xs opacity-60">Récord</dt>
                <dd class="text-2xl font-bold">{best}</dd>
              </div>
              <div>
                <dt class="text-xs opacity-60">Leídos</dt>
                <dd class="text-2xl font-bold">
                  {done}<span class="text-sm opacity-50">/{TOTAL_DAYS}</span>
                </dd>
              </div>
            </dl>
          {/if}
        </div>
        <YearGrid {years} onPick={pickDay} />
      </section>

      <section aria-label="Acerca de este proyecto">
        <div class="rounded-box border border-base-300 bg-base-200/40 p-6">
          <p class="leading-relaxed opacity-80">
            El plan de lectura fue desarrollado por el Dr. Taylor Marshall y la fuente de las
            Biblias (ediciones EPUB en ocho idiomas) proviene del proyecto
            <a
              class="link link-primary"
              href="https://scriptura.fsspx.org/"
              rel="noopener noreferrer"
              target="_blank"
            >
              Scriptura
            </a>, de la Fraternidad Sacerdotal San Pío X.
          </p>
          <p class="mt-3 text-sm opacity-60">
            Este proyecto no tiene afiliación con el Dr. Taylor Marshall ni con la Fraternidad
            Sacerdotal San Pío X.
          </p>
        </div>
      </section>
    </main>
  </div>

  <div class="drawer-side z-50">
    <label for="data-drawer" class="drawer-overlay" aria-label="Cerrar menú"></label>
    <aside class="min-h-full w-72 bg-base-200">
      <div class="menu w-full p-4">
        <h2 class="menu-title">Tus datos</h2>
        <ul>
          <li>
            <button type="button" onclick={openImport}>
              Combinar los datos en este dispositivo…
            </button>
          </li>
          <li>
            <button type="button" onclick={downloadBackup}>
              Descargar mis datos para este dispositivo
            </button>
          </li>
        </ul>
        <p class="mt-3 px-2 text-xs leading-relaxed opacity-60">
          Tus días leídos y traducciones viven sólo en este navegador. Descárgalos para pasarlos a
          otro dispositivo o combínalos con un respaldo anterior.
        </p>
      </div>
    </aside>
  </div>
</div>

<DataModal bind:open={importOpen} />
