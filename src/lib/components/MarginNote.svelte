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
  import type { Note } from '#lib/types.ts';

  let { anchor, verse, notes }: { anchor: string; verse: number; notes: Note[] } = $props();

  let expanded = $state(false);

  function toggle() {
    expanded = !expanded;
    // las alturas cambian: la página re-apila las notas del margen
    requestAnimationFrame(() => window.dispatchEvent(new Event('notes:layout')));
  }
</script>

<aside class="verse-margin" data-note-for={anchor} aria-label={m.reader_notes_aria({ verse })}>
  <div class="note-wrap {expanded ? 'is-open' : ''}">
    <div class="note-clip">
      {#each notes as note, i (i)}
        <div class="note" data-note-n={note.n ?? ''}>
          <!-- el número de la edición ayuda a ligar la nota con su marca -->
          {#if note.src}<span class="note-src">{note.src}</span>{/if}
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- HTML de las notas saneado en el build -->
          {@html note.html}
        </div>
      {/each}
    </div>
  </div>
  <button type="button" class="note-more" aria-expanded={expanded} onclick={toggle}>
    {expanded ? m.reader_note_less() : m.reader_note_more()}
  </button>
</aside>
