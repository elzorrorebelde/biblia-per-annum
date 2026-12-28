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
  import ThemePicker from '#lib/components/ThemePicker.svelte';
  import { m } from '#lib/paraglide/messages';
  import { READER_SCALES, readerScaleFactor } from '#lib/reader-scale.ts';

  let {
    step,
    onPreview,
    onCommit
  }: {
    /** Índice de la parada activa (0…READER_SCALES.length - 1) */
    step: number;
    /** Vista previa inmediata mientras se arrastra el deslizador */
    onPreview: (step: number) => void;
    /** Persistencia al soltar el deslizador */
    onCommit: (step: number) => void;
  } = $props();

  const MAX_STEP = READER_SCALES.length - 1;
  /** Índices de las paradas, para pintar una marca por parada. */
  const STEPS = READER_SCALES.map((_, i) => i);

  let open = $state(false);
  let root = $state<HTMLElement | null>(null);

  const levelLabel = $derived(`${Math.round(readerScaleFactor(step) * 100)}%`);

  function onWindowClick(event: MouseEvent): void {
    if (!open) return;
    if (root && !root.contains(event.target as Node)) open = false;
  }

  function onWindowKeydown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') open = false;
  }
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<div class="reader-scale" bind:this={root}>
  {#if open}
    <div class="reader-scale-panel" role="group" aria-label={m.reader_scale_label()}>
      <p class="reader-scale-title">{m.reader_scale_label()}</p>
      <div class="reader-scale-row">
        <span class="reader-scale-edge reader-scale-edge-sm" title={m.reader_scale_smaller()}>
          A<span aria-hidden="true">a</span>
        </span>
        <div class="flex min-w-0 flex-1 flex-col">
          <input
            class="reader-scale-range range range-primary"
            type="range"
            min="0"
            max={MAX_STEP}
            step="1"
            value={step}
            aria-label={m.reader_scale_label()}
            aria-valuetext={levelLabel}
            oninput={(event) => onPreview(Number(event.currentTarget.value))}
            onchange={(event) => onCommit(Number(event.currentTarget.value))}
          />
          <div class="mt-2 flex justify-between px-2.5 text-xs opacity-60" aria-hidden="true">
            {#each STEPS as i (i)}
              <span>|</span>
            {/each}
          </div>
        </div>
        <span class="reader-scale-edge reader-scale-edge-lg" title={m.reader_scale_larger()}>
          A<span aria-hidden="true">a</span>
        </span>
      </div>
      <p class="reader-scale-title mt-3">{m.theme_label()}</p>
      <ThemePicker />
    </div>
  {/if}

  <button
    type="button"
    class="reader-scale-fab btn btn-circle"
    aria-haspopup="true"
    aria-expanded={open}
    aria-label={m.reader_scale_open_aria()}
    title={m.reader_scale_open_aria()}
    onclick={() => (open = !open)}
  >
    <span aria-hidden="true">Aa</span>
  </button>
</div>
