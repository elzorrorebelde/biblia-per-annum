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
  import { store } from '#lib/state.svelte.ts';
  import { describeBackup, validateBackup, type BackupFile } from '#lib/backup.ts';
  import { m } from '#lib/paraglide/messages';

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let fileName = $state('');
  let parsed = $state<BackupFile | null>(null);
  let errors = $state<string[]>([]);
  let addedDays = $state<number | null>(null);

  function close(): void {
    open = false;
  }

  function reset(): void {
    fileName = '';
    parsed = null;
    errors = [];
    addedDays = null;
  }

  async function onFile(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    reset();
    fileName = file.name;
    const result = validateBackup(await file.text());
    if (result.ok) {
      parsed = result.data;
    } else {
      errors = result.errors.map((e) => translateError(e));
    }
  }

  /** Los mensajes de validación llegan en español desde backup.ts: se traducen por clave. */
  function translateError(error: string): string {
    if (error.includes('JSON válido')) return m.err_invalid_json();
    if (error.includes('objeto JSON')) return m.err_not_object();
    if (error.includes('campo «app»')) return m.err_not_backup();
    if (error.includes('version»')) return m.err_bad_version();
    if (error.includes('readDaysByYear», el objeto')) return m.err_missing_readDaysByYear();
    if (error.includes('«readDaysByYear» contiene')) {
      const match = /contiene (\d+)/.exec(error);
      return m.err_bad_readDaysByYear({ count: match?.[1] ?? '?' });
    }
    if (error.includes('readDays», la lista')) return m.err_missing_readDays();
    if (error.includes('enteros entre 1 y 365')) {
      const match = /contiene (\d+)/.exec(error);
      return m.err_bad_readDays({ count: match?.[1] ?? '?' });
    }
    if (error.includes('«lang»')) return m.err_lang_type();
    if (error.includes('objeto idioma')) return m.err_bad_editions();
    if (error.includes('no son texto')) {
      const match = /contiene (\d+)/.exec(error);
      return m.err_bad_editions_values({ count: match?.[1] ?? '?' });
    }
    return error;
  }

  function combine(): void {
    if (!parsed) return;
    addedDays = store.importData(parsed);
  }

  function onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) close();
  }

  function onKeydown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') close();
  }

  $effect(() => {
    if (!open) reset();
  });
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
  <!-- el overlay cierra con Escape (listener global) o Cancelar -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="unmark-overlay" role="presentation" onclick={onOverlayClick}>
    <div
      class="unmark-dialog"
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      aria-labelledby="merge-title"
      onclick={(e) => e.stopPropagation()}
    >
      <h3 id="merge-title" class="text-lg">{m.import_title()}</h3>
      <p class="mt-2 text-sm opacity-70">{m.import_hint()}</p>

      <input
        type="file"
        accept="application/json,.json"
        class="file-input mt-4 w-full file-input-sm"
        onchange={onFile}
      />

      {#if fileName && !parsed && errors.length === 0}
        <p class="mt-3 text-sm opacity-60">{m.import_reading({ file: fileName })}</p>
      {/if}

      {#if errors.length > 0}
        <div class="mt-4 alert text-sm alert-error">
          <span>
            {errors[0]}{#if errors.length > 1}&nbsp;{m.err_more_errors({
                count: errors.length - 1
              })}{/if}
          </span>
        </div>
      {:else if parsed}
        <div class="mt-4 alert text-sm">
          <span>
            <strong>{fileName}</strong>: {m.import_summary({
              file: fileName,
              summary: describeBackup(parsed)
            })}
          </span>
        </div>
      {/if}

      {#if addedDays !== null}
        <div class="mt-4 alert text-sm alert-success">
          <span>
            {addedDays === 1
              ? m.import_done_one({ total: store.totalRead() })
              : m.import_done_many({ added: addedDays, total: store.totalRead() })}
          </span>
        </div>
      {/if}

      <div class="mt-5 flex justify-end gap-2">
        {#if addedDays === null}
          <button type="button" class="btn btn-ghost" onclick={close}>{m.import_cancel()}</button>
          <button type="button" class="btn btn-primary" disabled={!parsed} onclick={combine}>
            {m.import_combine()}
          </button>
        {:else}
          <button type="button" class="btn btn-primary" onclick={close}>{m.import_close()}</button>
        {/if}
      </div>
    </div>
  </div>
{/if}
