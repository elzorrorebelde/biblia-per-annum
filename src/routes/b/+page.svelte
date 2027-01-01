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
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { m } from '#lib/paraglide/messages';
  import { page } from '$app/state';
  import { getLocale, type Locale } from '#lib/paraglide/runtime';
  import { appHref, changeLocale } from '#lib/urls.ts';
  import DayPicker from '#lib/components/DayPicker.svelte';
  import EditionPicker from '#lib/components/EditionPicker.svelte';
  import MarginNote from '#lib/components/MarginNote.svelte';
  import ReadingSection from '#lib/components/ReadingSection.svelte';
  import ReaderScale from '#lib/components/ReaderScale.svelte';
  import SiteFooter from '#lib/components/SiteFooter.svelte';
  import SocialMeta from '#lib/components/SocialMeta.svelte';
  import { loadBook, loadCanon, loadIndex, loadPlan } from '#lib/data.ts';
  import { dateLabelForDay, dayOfYear } from '#lib/format.ts';
  import {
    SECTION_KEYS,
    buildReading,
    booksOfDay,
    type PreparedRef,
    type Reading
  } from '#lib/reading.ts';
  import { store } from '#lib/state.svelte.ts';
  import { currentYear } from '#lib/streak.svelte.ts';
  import { readerScaleFactor } from '#lib/reader-scale.ts';
  import { layoutNotes } from '#lib/reader/margin-notes.ts';
  import { schedulePrefetch } from '#lib/reader/prefetch.ts';
  import {
    captureScaleAnchor,
    collectVerseEls,
    currentAnchorEl,
    findVerseEl,
    flash,
    positionSnapshot as scrollSnapshot,
    readingScrollMax as scrollMaxFor,
    restoreScaleAnchor,
    scrollToEl,
    scrollToPendingTarget,
    scrollToSaved
  } from '#lib/reader/scroll.ts';
  import { clampDay, dayUrl, initialDay, navKey } from '#lib/reader/navigation.ts';
  import {
    buildMarginNotes,
    headerLine as formatHeaderLine,
    shortCitation as formatShortCitation
  } from '#lib/reader/text.ts';
  import {
    HEADER_OFFSET,
    PLAN_FINISHED,
    TOTAL_DAYS,
    type HistoryState,
    type MarginNoteItem,
    type ReturnTarget,
    type ScrollTarget
  } from '#lib/reader/types.ts';
  import type { BookDoc, Canon, Index, Plan } from '#lib/types.ts';
  import { keepScreenAwake } from '#lib/wakelock.ts';

  let index = $state<Index | null>(null);
  let canon = $state<Canon | null>(null);
  let plan = $state<Plan | null>(null);
  let metaError = $state<string | null>(null);
  let loading = $state(true);
  let loadError = $state<string | null>(null);
  let docs = $state<Record<string, BookDoc>>({});
  let day = $state(1);
  /** Día del año de hoy (1-366); 366 = plan terminado. */
  let todayDay = $state<number | null>(null);
  let year = $state<number | null>(null);
  let pickerOpen = $state(false);
  let progress = $state(0);
  let returnTarget = $state<ReturnTarget | null>(null);

  // El idioma de la Biblia sigue al idioma de la interfaz (locale por URL/cookie).
  const lang = $derived.by(() => {
    void page.url;
    return getLocale();
  });
  const dayObj = $derived(plan?.days.find((d) => d.n === day) ?? null);
  const edition = $derived(store.editionFor(lang, index));
  const reading = $derived<Reading | null>(
    dayObj && canon ? buildReading(dayObj, docs, canon, lang) : null
  );

  /** Lecturas del día en orden del plan (AT, Salmos/Sabiduría, NT). */
  const allRefs = $derived(reading ? SECTION_KEYS.flatMap((key) => reading[key]) : []);
  const isRead = $derived(store.isRead(day));
  const dateLabel = $derived(
    day !== PLAN_FINISHED && year !== null ? dateLabelForDay(day, year) : ''
  );
  const todayTarget = $derived(
    todayDay === null ? null : todayDay > TOTAL_DAYS ? PLAN_FINISHED : todayDay
  );

  /** "Día 001 / 365" (tres cifras) */
  const dayPadded = $derived(String(day).padStart(3, '0'));

  /** Día siguiente al mostrado; null si es hoy o está en el futuro. */
  const nextDay = $derived.by(() => {
    if (day >= TOTAL_DAYS) return null;
    // Con historial conocido (todayDay != null), el día siguiente sólo está
    // disponible si el día actual está marcado como leído y es pasado.
    if (todayDay !== null && day >= todayDay) return null;
    return day + 1;
  });

  /** "(ayer)" / "(hace N días)" si el día mostrado está en el pasado. */
  const pastLabel = $derived.by(() => {
    if (todayDay === null || day === PLAN_FINISHED) return '';
    const diff = todayDay - day;
    if (diff <= 0) return '';
    return diff === 1 ? m.reader_yesterday() : m.reader_days_ago({ count: diff });
  });

  /** Cita con el nombre corto del libro ("II Macabeos 3-4"). */
  const shortCitation = $derived((prepared: PreparedRef) =>
    formatShortCitation(canon, prepared, lang)
  );

  /** "domingo, 27 de diciembre 2026: II Macabeos 5-6; Eclesiástico 47; Apocalipsis 18." */
  const headerLine = $derived.by(() => {
    if (day === PLAN_FINISHED || year === null || !canon || !dayObj || !dateLabel) return '';
    return formatHeaderLine({ canon, dayObj, dateLabel, year, lang });
  });

  /** Notas del margen en orden de lectura, para renderizarlas en una columna aparte. */
  const marginNotes = $derived<MarginNoteItem[]>(buildMarginNotes(reading));

  // ---------------------------------------------------------- navegación ----

  /** Última navegación propia; sirve para distinguirla de atrás/adelante. */
  let selfNavigationKey = '';

  /** Navegación "superficial" de SvelteKit: cambia URL/estado sin recargar datos. */
  async function shallowGoto(url: string, state: HistoryState, replace = false): Promise<void> {
    selfNavigationKey = navKey(url, state);
    // URL de la misma ruta con otro query (ya incluye la base): no aplica resolve().
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    await goto(url, { state, shallow: true, replace });
  }

  /**
   * Cambia de día creando una entrada de historial. La entrada actual guarda la
   * posición de lectura, de modo que «Atrás» devuelve al usuario al día y al
   * punto exacto donde estaba.
   */
  function setDay(n: number): void {
    const next = clampDay(n);
    if (next === day) return;
    store.flush();
    const prev = day;
    const snapshot = scrollSnapshot(mainEl, verseEls);
    skipSaveUntil = performance.now() + 600;
    const currentUrl = `${location.pathname}${location.search}`;
    day = next;
    void (async () => {
      await shallowGoto(currentUrl, { day: prev, ...snapshot }, true);
      await shallowGoto(dayUrl(location.pathname, next), { day: next });
    })();
  }

  /**
   * SvelteKit trata los cambios de query (?d=N) como navegación superficial y
   * actualiza `page.url`/`page.state` de forma síncrona (flushSync) incluso en
   * `popstate`, así que no dispara `afterNavigate`. Aquí se detectan las
   * navegaciones que no hemos hecho nosotros (atrás/adelante) comparando con la
   * última clave propia, y se sincronizan día y posición de lectura.
   */
  /** true cuando el lector ya leyó el estado guardado y el día inicial. */
  let readerReady = $state(false);

  // La pantalla no debe apagarse mientras se lee (sólo si el dispositivo lo permite).
  $effect(() => keepScreenAwake());

  $effect(() => {
    const state: HistoryState = page.state ?? {};
    const url = page.url;
    if (!readerReady) return;
    const key = navKey(`${url.pathname}${url.search}`, state);
    if (key === selfNavigationKey) {
      selfNavigationKey = '';
      return;
    }
    const raw = url.searchParams.get('d');
    const parsed = raw ? Number(raw) : null;
    const targetDay =
      typeof state.day === 'number'
        ? state.day
        : parsed !== null && Number.isInteger(parsed)
          ? parsed
          : day;
    const hasPosition = typeof state.anchor === 'string';
    if (!hasPosition && targetDay === day) return;
    returnTarget = null;
    if (hasPosition) pendingTarget = { anchor: state.anchor, offset: state.offset };
    if (targetDay !== day) {
      store.flush();
      skipSaveUntil = performance.now() + 600;
      day = targetDay;
      return;
    }
    if (hasPosition) requestAnimationFrame(() => restoreScroll(day));
  });

  function setTranslation(value: string): void {
    const [nextLang, nextEdition] = value.split('/');
    if (!nextLang || !nextEdition) return;
    if (!index?.languages[nextLang]?.editions.includes(nextEdition)) return;
    store.setTranslation(nextLang, nextEdition);
    // Elegir la Biblia de otro idioma también cambia la locale de la interfaz.
    if (nextLang !== lang) void changeLocale(nextLang as Locale);
  }

  let confirmUnread = $state(false);

  function onUnmarkKeydown(event: KeyboardEvent): void {
    if (confirmUnread && event.key === 'Escape') dismissUnread();
  }

  function toggleRead(): void {
    if (store.isRead(day)) {
      confirmUnread = true;
      return;
    }
    store.toggleRead(day);
  }

  function dismissUnread(): void {
    confirmUnread = false;
  }

  function confirmUnmark(): void {
    confirmUnread = false;
    store.toggleRead(day);
  }

  // ------------------------------------------------------- carga de libros ---

  let loadToken = 0;

  $effect(() => {
    const currentDay = dayObj;
    const currentLang = lang;
    const currentEdition = edition;
    if (!canon || !currentDay || !store.loaded || !currentLang || !currentEdition) return;

    const books = booksOfDay(currentDay);
    const order = canon.order;
    const key = `${currentDay.n}|${currentLang}|${currentEdition}`;
    const token = ++loadToken;
    loading = true;
    loadedKey = '';
    loadError = null;

    Promise.all(
      books.map(async (book) => [book, await loadBook(currentLang, currentEdition, book)] as const)
    )
      .then((pairs) => {
        if (token !== loadToken) return;
        docs = Object.fromEntries(pairs);
        loadedKey = key;
        loading = false;
        schedulePrefetch(order, currentLang, currentEdition);
      })
      .catch((err: unknown) => {
        if (token !== loadToken) return;
        loadError = err instanceof Error ? err.message : String(err);
        loading = false;
      });
  });

  // --------------------------------------------------- posición de lectura ---

  let mainEl = $state<HTMLElement | null>(null);
  let verseEls: HTMLElement[] = [];
  let raf = 0;
  let skipSaveUntil = 0;
  let pendingTarget: ScrollTarget | null = null;
  let restoreKey = '';
  let loadedKey = $state('');

  /**
   * Scroll máximo del contenido de lectura: la posición en la que los botones
   * del final (marcar/desmarcar y regresar) quedan a la vista. Lo que quede
   * debajo (el pie del sitio) no cuenta ni para el progreso ni para la posición.
   */
  function updateScroll(): void {
    const max = scrollMaxFor(mainEl);
    const y = window.scrollY;
    // Al final del contenido scrollY puede quedar unas fracciones/px por debajo
    // de max (redondeos del navegador): lo tratamos como 100 % para que la barra
    // no deje un cabo sin colorear.
    const remaining = max - y;
    const ratio = remaining <= 2 ? 1 : Math.min(1, Math.max(0, y / max));
    progress = ratio;
    // no guardar mientras carga/restaura: el DOM colapsa al skeleton y el
    // navegador fija scrollY=0, lo que pisaría la posición real de lectura
    if (
      loading ||
      !store.loaded ||
      !loadedKey ||
      restoreKey !== loadedKey ||
      performance.now() < skipSaveUntil
    ) {
      return;
    }
    // Si el scroll se pasa del final de la lectura, se guarda el tope.
    const readingY = Math.min(y, max);
    const anchorEl = currentAnchorEl(verseEls, readingY);
    store.setScroll(day, {
      anchor: anchorEl?.dataset.verse,
      offset: anchorEl
        ? Math.round(anchorEl.getBoundingClientRect().top + window.scrollY - readingY)
        : undefined,
      ratio
    });
  }

  /** Parada del deslizador en vista previa (null = usar la persistida). */
  let scalePreview = $state<number | null>(null);
  const scaleStep = $derived(scalePreview ?? store.readerScaleIndex);
  const scaleFactor = $derived(readerScaleFactor(scaleStep));

  /**
   * Cambia el tamaño de texto manteniendo la lectura en su sitio (ver
   * `captureScaleAnchor`/`restoreScaleAnchor`).
   */
  function setReaderScale(next: number, commit: boolean): void {
    const captured = captureScaleAnchor(verseEls);
    if (commit) {
      scalePreview = null;
      store.setReaderScale(next);
    } else {
      scalePreview = next;
    }
    requestAnimationFrame(() => {
      skipSaveUntil = performance.now() + 150;
      restoreScaleAnchor(captured, verseEls);
    });
  }

  function onScroll(): void {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      updateScroll();
    });
  }

  function restoreScroll(n: number): void {
    layoutNotes();
    verseEls = collectVerseEls();
    skipSaveUntil = performance.now() + 150;

    if (pendingTarget) {
      const target = pendingTarget;
      pendingTarget = null;
      if (scrollToPendingTarget(target, verseEls)) return;
    }

    if (scrollToSaved(store.getScroll(n), verseEls, scrollMaxFor(mainEl))) return;
    window.scrollTo({ top: 0 });
  }

  // Restaura la posición cuando los libros del día ya están en el DOM.
  $effect(() => {
    if (loading || !loadedKey) return;
    if (restoreKey === loadedKey) return;
    restoreKey = loadedKey;
    const targetDay = day;
    skipSaveUntil = performance.now() + 400;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => restoreScroll(targetDay));
    });
  });

  // Referencias cruzadas de las notas (data-ref="book:ch[:v]").
  function onMainClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const link = target?.closest<HTMLElement>('a[data-ref]');
    if (!link) return;
    const ref = link.dataset.ref;
    if (!ref) return;
    event.preventDefault();
    void jumpToRef(ref);
  }

  /** Salta a una referencia cruzada recordando la posición desde la que se salta. */
  async function jumpToRef(ref: string): Promise<void> {
    const snapshot = scrollSnapshot(mainEl, verseEls);
    const targetEl = findVerseEl(ref);
    if (targetEl) {
      returnTarget = { day, ...snapshot };
      const url = `${location.pathname}${location.search}`;
      await shallowGoto(url, { day, ...snapshot }, true);
      await shallowGoto(url, { day, anchor: targetEl.dataset.verse, offset: HEADER_OFFSET }, false);
      skipSaveUntil = performance.now() + 150;
      scrollToEl(targetEl);
      flash(targetEl);
      return;
    }
    const [book, ch] = ref.split(':');
    const chapter = Number(ch);
    const planDay = plan?.days.find((d) =>
      [...d.ot, ...d.psalms_wisdom, ...d.nt].some(
        (r) => r.book === book && chapter >= r.from.ch && chapter <= r.to.ch
      )
    );
    if (!planDay) return;
    returnTarget = { day, ...snapshot };
    pendingTarget = { ref, offset: HEADER_OFFSET, flash: true };
    setDay(planDay.n);
  }

  /** Vuelve a la posición desde la que se saltó con una referencia cruzada. */
  function returnToReading(): void {
    const target = returnTarget;
    if (!target) return;
    returnTarget = null;
    pendingTarget = { anchor: target.anchor, offset: target.offset };
    if (target.day !== day) {
      setDay(target.day);
    } else {
      requestAnimationFrame(() => restoreScroll(day));
    }
  }

  onMount(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const persist = () => store.flush();
    mainEl?.addEventListener('click', onMainClick);
    // la altura del documento cambia al apilar notas, expandirlas o cambiar de día:
    // recalcular el progreso aunque no haya evento de scroll
    const resizeObserver = new ResizeObserver(() => onScroll());
    resizeObserver.observe(document.body);
    // al terminar de cargar las fuentes cambian las alturas de texto: recolocar notas
    const relayoutNotes = () => layoutNotes();
    void document.fonts.ready.then(relayoutNotes);
    document.fonts.addEventListener('loadingdone', relayoutNotes);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        layoutNotes();
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('notes:layout', layoutNotes);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mainEl?.removeEventListener('click', onMainClick);
      resizeObserver.disconnect();
      document.fonts.removeEventListener('loadingdone', relayoutNotes);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('notes:layout', layoutNotes);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onVisibility);
      store.flush();
    };
  });

  onMount(async () => {
    store.init();
    const requestedDay = initialDay(location.search);
    try {
      const [idx, cn, pl] = await Promise.all([loadIndex(), loadCanon(), loadPlan()]);
      index = idx;
      canon = cn;
      plan = pl;
      store.sanitize(idx);
      const now = new Date();
      year = now.getFullYear();
      const doy = dayOfYear(now);
      todayDay = doy;
      day = requestedDay ?? (doy > TOTAL_DAYS ? PLAN_FINISHED : doy);
      readerReady = true;
      void shallowGoto(`${location.pathname}${location.search}`, { day }, true);
    } catch (err) {
      metaError = err instanceof Error ? err.message : String(err);
    }
  });
</script>

<svelte:window onkeydown={onUnmarkKeydown} />

<svelte:head>
  <title
    >{day === PLAN_FINISHED ? m.section_label_end() : m.reader_day({ day })} · {m.browser_title()}</title
  >
  <meta name="description" content={m.app_subtitle()} />
</svelte:head>

<SocialMeta title={m.app_title()} description={m.app_subtitle()} />

<div class="min-h-dvh bg-base-100 text-base-content" style={`--reader-scale:${scaleFactor}`}>
  <header
    class="sticky top-0 z-30 border-b border-base-300 bg-base-100/95 px-2 py-1.5 backdrop-blur sm:px-4"
  >
    <div class="mx-auto flex w-full max-w-[60rem] items-stretch">
      <button
        type="button"
        class="btn h-auto w-11 shrink-0 self-stretch btn-ghost px-0 btn-md"
        disabled={day <= 1 && day !== PLAN_FINISHED}
        aria-label={m.reader_prev_day_aria()}
        onclick={() => setDay(day === PLAN_FINISHED ? TOTAL_DAYS : day - 1)}
      >
        ‹
      </button>

      <div class="flex min-w-0 flex-1 flex-col gap-1.5 px-1 py-2">
        <div class="min-w-0">
          <p class="text-sm font-semibold">
            {#if day === PLAN_FINISHED}
              {m.reader_finished()}
            {:else}
              {m.reader_day({ day: dayPadded })}&nbsp;<span class="font-normal opacity-50">
                {m.reader_of_total({ total: TOTAL_DAYS })}
              </span>
              {#if pastLabel}
                <span class="ml-1.5 text-xs font-normal opacity-60">{pastLabel}</span>
              {/if}
              {#if isRead}
                <span class="ml-1.5 badge align-middle badge-xs badge-success">
                  {m.picker_read_suffix().replace(', ', '')}
                </span>
              {/if}
            {/if}
          </p>
          <p class="text-xs leading-snug text-balance opacity-60">
            {day === PLAN_FINISHED ? m.reader_finished_hint() : headerLine}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <EditionPicker {index} value={`${lang}/${edition}`} onSelect={setTranslation} />
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2 px-2">
        {#if todayTarget !== null && day !== todayTarget}
          <button
            type="button"
            class="btn btn-primary btn-xs"
            onclick={() => setDay(todayTarget ?? 1)}
          >
            {m.reader_today()}
          </button>
        {/if}
        <button
          type="button"
          class="btn btn-ghost btn-xs"
          aria-label={m.reader_pick_day()}
          onclick={() => (pickerOpen = true)}
        >
          {m.reader_pick_day()}
        </button>
      </div>

      <button
        type="button"
        class="btn h-auto w-11 shrink-0 self-stretch btn-ghost px-0 btn-md"
        disabled={nextDay === null}
        aria-label={m.reader_next_day_aria()}
        onclick={() => setDay(day + 1)}
      >
        ›
      </button>
    </div>

    <div class="absolute inset-x-0 bottom-0 z-40 h-[2px] bg-base-300" aria-hidden="true">
      <div
        class="h-full bg-primary transition-[width] duration-150"
        style={`width:${progress * 100}%`}
      ></div>
    </div>
  </header>

  <main bind:this={mainEl} class="mx-auto w-full max-w-[60rem] px-4 pt-6 pb-24">
    {#if metaError}
      <div class="alert alert-error">
        <span>{m.reader_loading_data({ error: metaError })}</span>
      </div>
    {:else if !plan || !index || !canon}
      <div class="space-y-3 py-8" aria-busy="true">
        <div class="h-5 w-48 skeleton"></div>
        <div class="h-8 w-72 skeleton"></div>
        <div class="h-4 w-full skeleton"></div>
        <div class="h-4 w-11/12 skeleton"></div>
        <div class="h-4 w-full skeleton"></div>
        <div class="h-4 w-4/5 skeleton"></div>
      </div>
    {:else if loadError}
      <div class="alert alert-error">
        <span>{m.reader_loading_data({ error: loadError })}</span>
      </div>
    {:else if day === PLAN_FINISHED}
      <section class="py-10">
        <div class="reading-row">
          <div class="col-text">
            <p class="section-label">{m.section_label_end()}</p>
            <h1 class="ref-citation">{m.plan_finished_title()}</h1>
            <p class="mt-4 text-base leading-relaxed opacity-80">
              {m.plan_finished_body({ day: todayDay ?? 0, total: TOTAL_DAYS })}
            </p>
            <p class="mt-3 text-sm opacity-60">
              {m.plan_finished_progress({ done: store.readCount(), total: TOTAL_DAYS })}
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <button type="button" class="btn btn-primary" onclick={() => setDay(1)}>
                {m.plan_start_day1()}
              </button>
              <button type="button" class="btn btn-ghost" onclick={() => setDay(TOTAL_DAYS)}>
                {m.plan_view_last({ total: TOTAL_DAYS })}
              </button>
              <button type="button" class="btn btn-ghost" onclick={() => (pickerOpen = true)}>
                {m.plan_pick_day()}
              </button>
            </div>
          </div>
        </div>
      </section>
    {:else if loading || !reading}
      <div class="space-y-3 py-8" aria-busy="true">
        <div class="h-4 w-40 skeleton"></div>
        <div class="h-7 w-64 skeleton"></div>
        <div class="h-4 w-full skeleton"></div>
        <div class="h-4 w-11/12 skeleton"></div>
        <div class="h-4 w-full skeleton"></div>
        <div class="h-4 w-4/5 skeleton"></div>
        <div class="mt-8 h-7 w-56 skeleton"></div>
        <div class="h-4 w-full skeleton"></div>
        <div class="h-4 w-10/12 skeleton"></div>
      </div>
    {:else}
      <div class="relative">
        <ReadingSection refs={allRefs} />

        <div class="margin-rail">
          {#each marginNotes as item (item.anchor)}
            <MarginNote anchor={item.anchor} verse={item.verse} notes={item.notes} />
          {/each}
        </div>
      </div>

      <div data-notes-spacer aria-hidden="true"></div>
      <footer class="mt-14 border-t border-base-300 pt-6" data-reading-footer>
        <div class="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            class="btn {isRead ? 'btn-outline btn-error' : 'btn-primary'}"
            onclick={toggleRead}
          >
            {#if isRead}{m.reader_unmark_read()}{:else}{m.reader_mark_read()}{/if}
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            onclick={() => {
              // eslint-disable-next-line svelte/no-navigation-without-resolve -- localizeHref ya devuelve la ruta localizada
              void goto(appHref('/', getLocale()));
            }}
          >
            {m.reader_back_home()}
          </button>
          {#if isRead && nextDay !== null}
            <button type="button" class="btn ml-auto btn-ghost" onclick={() => setDay(nextDay)}>
              {m.reader_next_day()}
            </button>
          {/if}
        </div>
        {#if isRead && day === TOTAL_DAYS}
          <p class="mt-4 text-sm opacity-70">
            Has completado el último día del plan. ¡Enhorabuena!
          </p>
        {/if}
      </footer>
    {/if}
  </main>

  <SiteFooter />

  {#if plan && index && canon && !metaError && !loadError && day !== PLAN_FINISHED && !returnTarget}
    <ReaderScale
      step={scaleStep}
      onPreview={(next: number) => setReaderScale(next, false)}
      onCommit={(next: number) => setReaderScale(next, true)}
    />
  {/if}

  {#if returnTarget}
    <div class="return-chip">
      <button type="button" class="btn shadow-lg btn-primary btn-sm" onclick={returnToReading}>
        {m.reader_return_chip()}
        {#if returnTarget.day !== day && returnTarget.day !== PLAN_FINISHED}
          <span class="opacity-80">{m.reader_return_chip_day({ day: returnTarget.day })}</span>
        {/if}
      </button>
      <button
        type="button"
        class="btn btn-circle btn-ghost shadow-lg btn-sm"
        aria-label={m.reader_return_dismiss()}
        onclick={() => (returnTarget = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  {#if confirmUnread}
    <div class="unmark-overlay" role="presentation" onclick={dismissUnread}>
      <div class="unmark-dialog" role="dialog" aria-modal="true" aria-labelledby="unmark-title">
        <h3 id="unmark-title" class="text-lg">{m.unmark_dialog_title()}</h3>
        <p class="mt-3">
          {m.unmark_question({
            day: String(day).padStart(3, '0'),
            readings: allRefs.map((ref) => shortCitation(ref)).join('; ')
          })}
        </p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn btn-primary" onclick={dismissUnread}>
            {m.unmark_no()}
          </button>
          <button type="button" class="btn btn-ghost" onclick={confirmUnmark}>
            {m.unmark_yes()}
          </button>
        </div>
      </div>
    </div>
  {/if}

  <DayPicker
    bind:open={pickerOpen}
    days={plan?.days ?? []}
    readDays={store.readDaysFor(currentYear)}
    current={day}
    onSelect={setDay}
  />
</div>
