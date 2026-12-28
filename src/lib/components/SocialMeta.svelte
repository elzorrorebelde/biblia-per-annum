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
  import { getLocale, locales } from '#lib/paraglide/runtime';
  import { assetUrl, canonicalUrl, ogLocale } from '#lib/site.ts';

  let { title, description }: { title: string; description: string } = $props();

  const IMAGE_WIDTH = 1200;
  const IMAGE_HEIGHT = 630;

  const locale = $derived.by(() => {
    void page.url;
    return getLocale();
  });
  const canonical = $derived.by(() => {
    void page.url;
    return canonicalUrl(page.url.pathname);
  });
  const alternateLocales = $derived(locales.filter((l) => l !== locale).map(ogLocale));
  /** Tarjeta social compuesta para el idioma activo (scripts/build-cards.py). */
  const image = $derived(assetUrl(`cards/${locale}.jpg`));
</script>

<svelte:head>
  <link rel="canonical" href={canonical} />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image} />
  <meta name="twitter:image:alt" content={m.card_image_alt()} />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={m.app_title()} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={image} />
  <meta property="og:image:width" content={String(IMAGE_WIDTH)} />
  <meta property="og:image:height" content={String(IMAGE_HEIGHT)} />
  <meta property="og:image:alt" content={m.card_image_alt()} />
  <meta property="og:locale" content={ogLocale(locale)} />
  {#each alternateLocales as alt (alt)}
    <meta property="og:locale:alternate" content={alt} />
  {/each}
</svelte:head>
