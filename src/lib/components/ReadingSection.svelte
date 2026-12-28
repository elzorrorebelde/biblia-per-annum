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
  import { chapterLabel } from '#lib/format.ts';
  import type { PreparedRef } from '#lib/reading.ts';
  import VerseRow from './VerseRow.svelte';

  let { refs, lang }: { refs: PreparedRef[]; lang: string } = $props();
</script>

{#if refs.length > 0}
  <section class="reading-section">
    {#each refs as ref (ref.key)}
      <article class="ref" data-book={ref.book}>
        <div class="reading-row">
          <h2 class="col-text ref-citation" data-citation-key={ref.key}>{ref.citation}</h2>
        </div>
        {#each ref.parts as part (part.ch)}
          {#if ref.parts.length > 1}
            <div class="reading-row">
              <h3 class="col-text chapter-mark">{chapterLabel(part.ch, lang)}</h3>
            </div>
          {/if}
          {#if part.arg}
            <div class="reading-row">
              <section class="col-text chapter-arg" aria-label="Argumento del capítulo">
                <p>{part.arg}</p>
              </section>
            </div>
          {/if}
          {#each part.verses as verse (verse.v)}
            <VerseRow {verse} book={ref.book} ch={part.ch} />
          {/each}
        {/each}
      </article>
    {/each}
  </section>
{/if}
