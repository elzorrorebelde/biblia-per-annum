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
  import { page } from '$app/state';
  import { m } from '#lib/paraglide/messages';
  import { getLocale, type Locale } from '#lib/paraglide/runtime';
  import { changeLocale } from '#lib/urls.ts';

  /** Nombre de cada idioma en su propia lengua. */
  const NAMES: Record<string, string> = {
    es: 'Español',
    en: 'English',
    de: 'Deutsch',
    fr: 'Français',
    it: 'Italiano',
    la: 'Latina',
    pl: 'Polski',
    pt: 'Português'
  };

  // `page.url` como dependencia: al navegar a otra URL localizada cambia el locale.
  const current = $derived.by(() => {
    void page.url;
    return getLocale();
  });
</script>

<select
  class="select w-full select-sm"
  aria-label={m.locale_picker_aria()}
  value={current}
  onchange={(e) => void changeLocale(e.currentTarget.value as Locale)}
>
  {#each Object.entries(NAMES) as [code, name] (code)}
    <option value={code}>{name}</option>
  {/each}
</select>
