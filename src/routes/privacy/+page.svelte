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
  import SiteFooter from '#lib/components/SiteFooter.svelte';
  import SocialMeta from '#lib/components/SocialMeta.svelte';
  import { m } from '#lib/paraglide/messages';

  const GOATCOUNTER_URL = 'https://www.goatcounter.com/help/privacy';
  const CONTACT_EMAIL = 'hey@jorgearaya.dev';

  let locale = $derived(getLocale());
  let homeHref = $derived(appHref('/', locale));
</script>

<svelte:head>
  <title>{m.privacy_title()} · {m.browser_title()}</title>
</svelte:head>

<SocialMeta title={m.privacy_title()} description={m.privacy_meta_description()} />

<div class="flex min-h-dvh flex-col bg-base-100 text-base-content">
  <main class="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-10">
    <p class="text-sm opacity-60">
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- appHref ya devuelve la ruta localizada -->
      <a class="link link-hover" href={homeHref}>{m.app_title()}</a>
    </p>

    <header class="mt-4 mb-8">
      <h1 class="text-2xl font-bold">{m.privacy_title()}</h1>
      <p class="mt-2 text-xs opacity-60">{m.privacy_updated()}</p>
    </header>

    <section class="rounded-box border border-base-300 bg-base-200/40 p-6">
      <p class="leading-relaxed opacity-80">{m.privacy_intro()}</p>
    </section>

    <section class="mt-8">
      <h2 class="mb-3 text-xl">{m.privacy_local_title()}</h2>
      <p class="leading-relaxed opacity-80">{m.privacy_local_body()}</p>
    </section>

    <section class="mt-8">
      <h2 class="mb-3 text-xl">{m.privacy_analytics_title()}</h2>
      <p class="leading-relaxed opacity-80">{m.privacy_analytics_body()}</p>
      <p class="mt-3 text-sm leading-relaxed opacity-60">
        <a
          class="link link-primary"
          href={GOATCOUNTER_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          {m.privacy_analytics_link()}
        </a>
      </p>
    </section>

    <section class="mt-8">
      <h2 class="mb-3 text-xl">{m.privacy_external_title()}</h2>
      <p class="leading-relaxed opacity-80">{m.privacy_external_body()}</p>
    </section>

    <section class="mt-8">
      <h2 class="mb-3 text-xl">{m.privacy_rights_title()}</h2>
      <p class="leading-relaxed opacity-80">{m.privacy_rights_body()}</p>
    </section>

    <section class="mt-8">
      <h2 class="mb-3 text-xl">{m.privacy_contact_title()}</h2>
      <p class="leading-relaxed opacity-80">
        {m.privacy_contact()}
        <a class="link link-primary" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </section>

    <p class="mt-10">
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- appHref ya devuelve la ruta localizada -->
      <a class="btn btn-primary btn-sm" href={homeHref}>{m.dashboard_cta_generic()}</a>
    </p>
  </main>

  <SiteFooter />
</div>
