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
  import type { Verse, VerseMark } from '#lib/types.ts';

  let { verse, book, ch }: { verse: Verse; book: string; ch: number } = $props();

  let openInline = $state(false);

  const anchor = $derived(`${book}-${ch}-${verse.v}`);

  interface Piece {
    text?: string;
    mark?: { n: string; index: number };
  }

  /** Trocea el texto del versículo por las marcas de nota (offsets de `Verse.t`). */
  function splitMarks(text: string, marks: VerseMark[]): Piece[] {
    const pieces: Piece[] = [];
    let pos = 0;
    marks.forEach((mark, index) => {
      const at = Math.max(pos, Math.min(text.length, mark.i));
      if (at > pos) pieces.push({ text: text.slice(pos, at) });
      pieces.push({ mark: { n: mark.n, index } });
      pos = at;
    });
    if (pos < text.length) pieces.push({ text: text.slice(pos) });
    return pieces;
  }

  const pieces = $derived(splitMarks(verse.t, verse.marks ?? []));

  /** Resalta en el margen la nota correspondiente a la marca pulsada. */
  function flashNote(n: string, index: number): void {
    const aside = document.querySelector<HTMLElement>(`.verse-margin[data-note-for="${anchor}"]`);
    if (!aside) return;
    const notes = Array.from(aside.querySelectorAll<HTMLElement>('.note'));
    const target = notes.find((el) => el.dataset.noteN === n) ?? notes[index] ?? notes[0] ?? null;
    if (!target) return;
    target.classList.remove('note-flash');
    void target.offsetWidth;
    target.classList.add('note-flash');
    setTimeout(() => target.classList.remove('note-flash'), 1500);
  }
  const notes = $derived(verse.notes ?? []);
  const hasNotes = $derived(notes.length > 0);
</script>

<div class="reading-row verse-row">
  <div class="col-text">
    {#each verse.h ?? [] as heading, i (i)}
      <p class="verse-heading">{heading}</p>
    {/each}
    <p class="verse" id={anchor} data-verse={anchor}>
      <span class="verse-num">{verse.v}</span><span class="verse-text">
        {#each pieces as piece, i (i)}{#if piece.mark}<button
              type="button"
              class="verse-mark"
              aria-label={m.reader_note_aria({ verse: verse.v })}
              onclick={() => flashNote(piece.mark!.n, piece.mark!.index)}
            >
              {piece.mark.n}
            </button>{:else}{piece.text}{/if}{/each}
      </span>{#if hasNotes}<button
          type="button"
          class="note-toggle"
          aria-expanded={openInline}
          aria-label={m.reader_note_aria({ verse: verse.v })}
          onclick={() => (openInline = !openInline)}
        >
          {openInline ? m.reader_hide_note() : m.reader_read_note()}
        </button>{/if}
    </p>
    {#if hasNotes}
      <div class="note-inline {openInline ? 'note-open' : ''}">
        {#each notes as note, i (i)}
          <div class="note">
            {#if note.src}<span class="note-src">{note.src}</span>{/if}
            <!-- eslint-disable-next-line svelte/no-at-html-tags -- HTML de las notas saneado en el build -->
            {@html note.html}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
