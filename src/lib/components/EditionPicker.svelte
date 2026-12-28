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
  import { editionLabel, truncateMiddle } from '#lib/format.ts';
  import { m } from '#lib/paraglide/messages';
  import type { Index } from '#lib/types.ts';

  let {
    index,
    value,
    onSelect
  }: {
    index: Index | null;
    /** "lang/edition" de la traducción activa */
    value: string;
    onSelect: (value: string) => void;
  } = $props();

  /** Longitud máxima del nombre de la biblia antes de acortarlo por el medio. */
  const NAME_MAX = 28;

  let open = $state(false);
  let root = $state<HTMLElement | null>(null);

  const [lang, edition] = $derived(value.split('/'));

  // "<idioma> » <biblia (año)>"
  // "<idioma> » <biblia (año)>" con el nombre acortado por el medio si es largo
  const currentLabel = $derived.by(() => {
    const langInfo = index?.languages[lang];
    const meta = index?.editions.find((e) => e.id === edition);
    const name = truncateMiddle(editionLabel(meta?.title) || edition || '', NAME_MAX);
    const years = meta?.date ? ` (${meta.date})` : '';
    return langInfo ? `${langInfo.name} » ${name}${years}` : name + years;
  });

  function editionName(id: string): string {
    const meta = index?.editions.find((e) => e.id === id);
    const name = editionLabel(meta?.title) || id;
    return meta?.date ? `${name} (${meta.date})` : name;
  }

  function choose(code: string, id: string): void {
    open = false;
    if (`${code}/${id}` === value) return;
    onSelect(`${code}/${id}`);
  }

  function onWindowClick(event: MouseEvent): void {
    if (!open) return;
    if (root && !root.contains(event.target as Node)) open = false;
  }

  function onWindowKeydown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') open = false;
  }
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<div class="edition-picker" bind:this={root}>
  <button
    type="button"
    class="btn w-full justify-between gap-2 btn-xs"
    aria-haspopup="listbox"
    aria-expanded={open}
    title={m.picker_translation_title()}
    onclick={() => (open = !open)}
  >
    <span class="truncate">{currentLabel}</span>
    <span class="text-[0.6rem] opacity-60" aria-hidden="true">▾</span>
  </button>

  {#if open}
    <div class="edition-menu" role="listbox" aria-label={m.picker_lang_aria()}>
      {#each Object.entries(index?.languages ?? {}) as [code, langInfo] (code)}
        <div role="group" aria-label={langInfo.name}>
          <p class="edition-group-label">{langInfo.name}</p>
          {#each langInfo.editions as id (id)}
            <button
              type="button"
              role="option"
              aria-selected={code === lang && id === edition}
              class="edition-option {code === lang && id === edition ? 'is-active' : ''}"
              onclick={() => choose(code, id)}
            >
              {editionName(id)}
            </button>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</div>
