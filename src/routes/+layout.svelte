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
  import '../app.css';
  import { onMount } from 'svelte';
  import { dev } from '$app/env';
  import favicon from '#lib/assets/favicon.svg';
  import { getLocale } from '#lib/paraglide/runtime';
  import { m } from '#lib/paraglide/messages';
  import { SITE_BASE } from '#lib/site.ts';
  import { appHref } from '#lib/urls.ts';
  import { store } from '#lib/state.svelte.ts';
  import { applyTheme, LIGHT_THEME, themeColor } from '#lib/theme.ts';
  import type { LayoutProps } from './$types';

  let { children }: LayoutProps = $props();

  let manifestHref = $derived(`${SITE_BASE}${appHref('/manifest.webmanifest', getLocale())}`);

  // Aplica el tema elegido (o el del sistema si no hay elección). El script
  // inline de app.html ya lo fijó antes de pintar; esto mantiene el estado
  // sincronizado cuando cambia la preferencia o el esquema del sistema.
  $effect(() => {
    applyTheme(store.theme);
  });

  onMount(() => {
    // El service worker sólo hace falta para que el navegador ofrezca instalar
    // el sitio como aplicación; en desarrollo no se registra.
    if (dev || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register(`${SITE_BASE}/sw.js`).catch(() => {
      // Sin service worker la app funciona igual, sólo que no se ofrece instalar.
    });
  });
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <link rel="manifest" href={manifestHref} />
  <link rel="apple-touch-icon" href={`${SITE_BASE}/icons/apple-touch-icon.png`} />
  <meta id="theme-color" name="theme-color" content={themeColor(LIGHT_THEME)} />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content={m.app_short_name()} />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  {#if !dev}
    <!-- GoatCounter: analítica sin cookies, sólo en producción (ver /<idioma>/privacy). -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- etiqueta <script> literal, sin datos externos -->
    {@html `<script data-goatcounter="https://biblia-per-annum.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`}
  {/if}
</svelte:head>

{@render children()}
