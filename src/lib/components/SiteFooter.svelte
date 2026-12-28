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
  import { getLocale } from '#lib/paraglide/runtime';
  import { appHref } from '#lib/urls.ts';
  import { m } from '#lib/paraglide/messages';

  const SOURCE_URL = 'https://github.com/elzorrorebelde/biblia-per-annum';
  const SCRIPTURA_URL = 'https://scriptura.fsspx.org/';
  const PLAN_URL =
    'https://nsti.com/module-2/worksheet-read-new-testament-1-year/nsti-read-bible-in-a-year/';
  const PLAN_CSV_URL = 'https://gist.github.com/elzorrorebelde/b047ef24dbc6ec2dea79adbf5d537ed0';
  const ART_URL =
    'https://commons.wikimedia.org/wiki/File:Caravaggio_-_La_inspiraci%C3%B3n_de_San_Mateo_(San_Luigi_dei_Francesi,_Roma).jpg';

  let locale = $derived(getLocale());
  let homeHref = $derived(appHref('/', locale));
  let readerHref = $derived(appHref('/b', locale));
  let privacyHref = $derived(appHref('/privacy', locale));
  let day1Href = $derived(`${readerHref}?d=1`);
</script>

<footer class="mt-8 w-full bg-black text-white">
  <div class="mx-auto w-full max-w-4xl px-4 pt-8 pb-10 text-sm">
    <!-- Sin `footer-horizontal`: fuerza `grid-auto-flow: column`, que con
         `grid-cols-2` manda las dos últimas columnas a pistas implícitas y
         estrangula las explícitas (el texto se solapaba en tablet). -->
    <div class="footer gap-8 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <h2 class="section-label">{m.footer_project_title()}</h2>
        <p class="font-semibold">{m.app_title()}</p>
        <p class="max-w-xs leading-relaxed opacity-70">{m.card_subtitle()}</p>
        <p class="max-w-xs text-xs leading-relaxed opacity-60">{m.footer_privacy()}</p>
        <p class="max-w-xs text-xs leading-relaxed opacity-60">
          {m.footer_privacy_no_ads()}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
          <a class="link link-hover" href={privacyHref}><s>{m.footer_privacy_tracking()}</s></a>
        </p>
      </div>

      <nav aria-label={m.footer_reading_title()}>
        <h2 class="section-label">{m.footer_reading_title()}</h2>
        <!-- appHref ya devuelve la URL localizada (con base), por eso no aplica resolve(). -->
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a class="link link-hover" href={homeHref}>{m.footer_home()}</a>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a class="link link-hover" href={readerHref}>{m.reader_today()}</a>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a class="link link-hover" href={day1Href}>{m.plan_start_day1()}</a>
      </nav>

      <nav aria-label={m.footer_code_title()}>
        <h2 class="section-label">{m.footer_code_title()}</h2>
        <a class="link link-hover" href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
          {m.footer_source()}
        </a>
        <p class="max-w-xs text-xs leading-relaxed opacity-60">{m.footer_free_software()}</p>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a class="link link-hover" href={privacyHref}>{m.privacy_title()}</a>
      </nav>

      <nav aria-label={m.footer_credits_title()}>
        <h2 class="section-label">{m.footer_credits_title()}</h2>
        <p class="max-w-xs opacity-80">
          <a class="link link-hover" href={PLAN_URL} target="_blank" rel="noopener noreferrer">
            {m.footer_credit_plan()}
          </a>
          (<a class="link link-hover" href={PLAN_CSV_URL} target="_blank" rel="noopener noreferrer">
            CSV
          </a>)
        </p>
        <a class="link link-hover" href={SCRIPTURA_URL} target="_blank" rel="noopener noreferrer">
          {m.footer_credit_scriptura()}
        </a>
        <a class="link link-hover" href={ART_URL} target="_blank" rel="noopener noreferrer">
          {m.footer_credit_art()}
        </a>
        <p class="max-w-xs opacity-80">{m.footer_credit_favicon()}</p>
      </nav>
    </div>

    <p class="mt-8 border-t border-white/15 pt-6 text-xs leading-relaxed opacity-60">
      {m.footer_copyright()}
    </p>
  </div>
</footer>
