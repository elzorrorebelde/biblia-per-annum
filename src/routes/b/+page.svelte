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
  import { loadBook, loadCanon, loadIndex, loadPlan, prefetchEdition } from '#lib/data.ts';
  import { canPrefetch, requestPersistence } from '#lib/data-cache.ts';
  import { citation, dateLabelForDay, dayOfYear } from '#lib/format.ts';
  import {
    SECTION_KEYS,
    buildReading,
    booksOfDay,
    type PreparedRef,
    type Reading
  } from '#lib/reading.ts';
  import { store } from '#lib/state.svelte.ts';
  import { readerScaleFactor } from '#lib/reader-scale.ts';
  import type { BookDoc, Canon, Index, Note, Plan } from '#lib/types.ts';
  import { keepScreenAwake } from '#lib/wakelock.ts';

  interface MarginNoteItem {
    anchor: string;
    verse: number;
    notes: Note[];
  }

  /** Estado guardado en cada entrada del historial (ver `App.PageState`). */
  type HistoryState = App.PageState;

  /** Destino de scroll pendiente tras cargar el contenido de un día. */
  interface ScrollTarget {
    ref?: string;
    anchor?: string;
    offset?: number;
    flash?: boolean;
  }

  /** Posición de lectura a la que vuelve el botón «Volver a la lectura». */
  interface ReturnTarget {
    day: number;
    anchor?: string;
    offset?: number;
  }

  const HEADER_OFFSET = 92;
  const TOTAL_DAYS = 365;
  /** day === 0: se llegó al final del plan (día 366 de un año bisiesto). */
  const PLAN_FINISHED = 0;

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
    // disponible si el día actual está marcado como leído o es pasado.
    if (todayDay !== null && day >= todayDay && !store.isRead(day)) return null;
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
  const shortCitation = $derived((prepared: PreparedRef) => {
    const book = canon?.books[prepared.book];
    const short = book?.short?.[lang] || book?.names?.[lang] || prepared.book;
    return citation(short, prepared.ref);
  });

  /** "domingo, 27 de diciembre 2026: II Macabeos 5-6; Eclesiástico 47; Apocalipsis 18." */
  const headerLine = $derived.by(() => {
    if (day === PLAN_FINISHED || year === null || !canon || !dayObj || !dateLabel) return '';
    const parts: string[] = [];
    for (const key of SECTION_KEYS) {
      for (const ref of dayObj[key]) {
        const book = canon.books[ref.book];
        const short = book?.short?.[lang] || book?.names?.[lang] || ref.book;
        parts.push(citation(short, ref));
      }
    }
    return `${dateLabel} ${year}: ${parts.join('; ')}.`;
  });

  /**
   * Notas del margen en orden de lectura, para renderizarlas en una columna
   * aparte (fuera del flujo de los versículos). Así el DOM agrupa todas las
   * notas y seleccionar texto en una nota no arrastra versículos intercalados
   * (ni al contrario).
   */
  const marginNotes = $derived.by<MarginNoteItem[]>(() => {
    if (!reading) return [];
    const items: MarginNoteItem[] = [];
    for (const key of SECTION_KEYS) {
      for (const ref of reading[key]) {
        for (const part of ref.parts) {
          for (const verse of part.verses) {
            if (!verse.notes?.length) continue;
            items.push({
              anchor: `${ref.book}-${part.ch}-${verse.v}`,
              verse: verse.v,
              notes: verse.notes
            });
          }
        }
      }
    }
    return items;
  });

  // ---------------------------------------------------------- navegación ----

  function initialDay(): number | null {
    const raw = new URLSearchParams(location.search).get('d');
    if (!raw) return null;
    const param = Number(raw);
    if (Number.isInteger(param) && param >= PLAN_FINISHED && param <= TOTAL_DAYS) return param;
    return null;
  }

  function dayUrl(n: number): string {
    return `${location.pathname}?d=${n}`;
  }

  /** Posición de lectura actual (versículo ancla + offset en el viewport). */
  function positionSnapshot(): { anchor?: string; offset?: number } {
    const scroll = readingScrollY();
    const el = currentAnchorEl(scroll);
    if (!el) return {};
    return {
      anchor: el.dataset.verse,
      offset: Math.round(el.getBoundingClientRect().top + window.scrollY - scroll)
    };
  }

  function navKey(url: string, state: HistoryState): string {
    return `${url}|${JSON.stringify(state)}`;
  }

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
    const next = Math.min(TOTAL_DAYS, Math.max(PLAN_FINISHED, n));
    if (next === day) return;
    store.flush();
    const prev = day;
    const snapshot = positionSnapshot();
    skipSaveUntil = performance.now() + 600;
    const currentUrl = `${location.pathname}${location.search}`;
    day = next;
    void (async () => {
      await shallowGoto(currentUrl, { day: prev, ...snapshot }, true);
      await shallowGoto(dayUrl(next), { day: next });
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

  /**
   * Descarga en segundo plano la edición activa para leer sin conexión. Se
   * hace en tiempo ocioso, después de pintar el día, y se calla si el usuario
   * pidió ahorro de datos o no hay red.
   */
  function schedulePrefetch(currentLang: string, currentEdition: string): void {
    if (!canon || !canPrefetch()) return;
    requestPersistence();
    const order = canon.order;
    const run = () => void prefetchEdition(currentLang, currentEdition, order);
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
    else setTimeout(run, 1500);
  }

  $effect(() => {
    const currentDay = dayObj;
    const currentLang = lang;
    const currentEdition = edition;
    if (!canon || !currentDay || !store.loaded || !currentLang || !currentEdition) return;

    const books = booksOfDay(currentDay);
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
        schedulePrefetch(currentLang, currentEdition);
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

  function refreshVerseEls(): void {
    verseEls = Array.from(document.querySelectorAll<HTMLElement>('[data-verse]'));
  }

  /**
   * Apila las notas del margen: cada una arranca a la altura de su versículo y,
   * si se solapan con la anterior, se desplaza hacia abajo. Al estar fuera del
   * flujo no estiran las filas de texto.
   */
  // caché no reactiva de métricas de fuente para alinear líneas base
  const baselineCache: Record<string, number> = {};

  /** Distancia desde el borde superior del bloque hasta la línea base de su primera línea. */
  function firstBaseline(el: HTMLElement): number {
    const cs = getComputedStyle(el);
    const key = `${cs.fontStyle}|${cs.fontWeight}|${cs.fontSize}|${cs.fontFamily}|${cs.lineHeight}`;
    const cached = baselineCache[key];
    if (cached !== undefined) return cached;
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return 0;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx.measureText('Hg');
    const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
    const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
    const lineHeight = cs.lineHeight === 'normal' ? ascent + descent : parseFloat(cs.lineHeight);
    const offset = (lineHeight - (ascent + descent)) / 2 + ascent;
    baselineCache[key] = offset;
    return offset;
  }

  function layoutNotes(): void {
    const rail = document.querySelector<HTMLElement>('.margin-rail');
    const notes = Array.from(document.querySelectorAll<HTMLElement>('.verse-margin'));
    const spacer = document.querySelector<HTMLElement>('[data-notes-spacer]');
    if (spacer) spacer.style.height = '0px';
    if (!notes.length || !rail) return;
    if (!window.matchMedia('(min-width: 768px)').matches) {
      for (const note of notes) note.style.top = '';
      return;
    }
    const railTop = rail.getBoundingClientRect().top + window.scrollY;
    let lastBottom = -Infinity;
    for (const note of notes) {
      const anchorId = note.dataset.noteFor;
      const anchorEl = anchorId
        ? document.querySelector<HTMLElement>(`[data-verse="${anchorId}"]`)
        : null;
      if (!anchorEl) continue;
      const wrap = note.querySelector<HTMLElement>('.note-wrap');
      const clip = note.querySelector<HTMLElement>('.note-clip');
      const isOpen = wrap?.classList.contains('is-open') ?? false;
      if (wrap && clip && !isOpen) {
        wrap.dataset.overflow = clip.scrollHeight > clip.clientHeight + 2 ? '1' : '';
      }
      note.classList.toggle('has-overflow', wrap?.dataset.overflow === '1');
      note.style.top = '';
      const anchorTop = anchorEl.getBoundingClientRect().top + window.scrollY;
      const gap = 10;
      const anchored = lastBottom + gap <= anchorTop - 2;
      let top = anchored ? anchorTop - 2 : lastBottom + gap;
      note.style.top = `${Math.round(top - railTop)}px`;
      if (anchored) {
        // alinear la línea base de la primera línea de la nota con la del versículo
        const noteText = note.querySelector<HTMLElement>('.note');
        if (noteText) {
          const noteBaseline =
            noteText.getBoundingClientRect().top + window.scrollY + firstBaseline(noteText);
          const verseBaseline = anchorTop + firstBaseline(anchorEl);
          top += verseBaseline - noteBaseline;
          note.style.top = `${Math.round(top - railTop)}px`;
        }
      }
      lastBottom = top + note.offsetHeight;
    }
    if (spacer) {
      const footer = document.querySelector<HTMLElement>('[data-reading-footer]');
      const footerTop = footer
        ? footer.getBoundingClientRect().top + window.scrollY
        : document.documentElement.scrollHeight;
      spacer.style.height = `${Math.max(0, Math.ceil(lastBottom + 28 - footerTop))}px`;
    }
  }

  /**
   * Scroll máximo del contenido de lectura: la posición en la que los botones
   * del final (marcar/desmarcar y regresar) quedan a la vista. Lo que quede
   * debajo (el pie del sitio) no cuenta ni para el progreso ni para la posición.
   */
  function readingScrollMax(): number {
    const footer = mainEl?.querySelector<HTMLElement>('[data-reading-footer]');
    const end = footer ?? mainEl?.lastElementChild ?? mainEl;
    if (!end) return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const endBottom = end.getBoundingClientRect().bottom + window.scrollY;
    return Math.max(1, Math.round(endBottom - window.innerHeight));
  }

  /** Scroll efectivo de lectura: descarta lo que se pase del final del contenido. */
  function readingScrollY(): number {
    return Math.min(window.scrollY, readingScrollMax());
  }

  function updateScroll(): void {
    const max = readingScrollMax();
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
    const anchorEl = currentAnchorEl(readingY);
    store.setScroll(day, {
      anchor: anchorEl?.dataset.verse,
      offset: anchorEl
        ? Math.round(anchorEl.getBoundingClientRect().top + window.scrollY - readingY)
        : undefined,
      ratio
    });
  }

  /**
   * Último versículo cuyo borde superior ya pasó el encabezado a ese scroll, o
   * `null` si todavía no ha empezado ninguno (estamos en la cabecera de la
   * lectura: título, cita, argumento del capítulo…).
   *
   * El límite es la altura real del encabezado fijo (no una constante): si se
   * usa un valor fijo, un versículo que queda tapado a medias por la barra no
   * cuenta como «ya empezado» y el lector pierde su ancla al cambiar el texto
   * de tamaño.
   */
  /**
   * Tolerancia (px) para dar por «empezado» un versículo justo bajo la barra.
   * El encabezado mide fracciones de píxel y el scroll es entero: tras
   * recolocar un versículo bajo la barra su borde puede quedar unas décimas
   * por encima del límite y perder el ancla en el siguiente ajuste.
   */
  const ANCHOR_SLOP = 2;

  function anchorElAtTop(scroll: number): HTMLElement | null {
    if (!verseEls.length) return null;
    let lo = 0;
    let hi = verseEls.length - 1;
    let best: HTMLElement | null = null;
    const limit = scroll + headerBottom() + ANCHOR_SLOP;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const docTop = verseEls[mid].getBoundingClientRect().top + window.scrollY;
      if (docTop <= limit) {
        best = verseEls[mid];
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return best;
  }

  /** Último versículo cuyo borde superior ya pasó el encabezado a ese scroll. */
  function currentAnchorEl(scroll: number): HTMLElement | undefined {
    return anchorElAtTop(scroll) ?? verseEls[0];
  }

  /** Busca un versículo por su `data-verse` («libro-capítulo-versículo»). */
  function verseByAnchor(anchor: string | undefined): HTMLElement | null {
    if (!anchor) return null;
    return (
      verseEls.find((node) => node.dataset.verse === anchor) ??
      document.querySelector<HTMLElement>(`[data-verse="${anchor}"]`)
    );
  }

  /** Altura real del encabezado fijo (varía según el ancho de la ventana). */
  function headerBottom(): number {
    const header = document.querySelector<HTMLElement>('header');
    return header ? Math.round(header.getBoundingClientRect().bottom) : HEADER_OFFSET;
  }

  /** Parada del deslizador en vista previa (null = usar la persistida). */
  let scalePreview = $state<number | null>(null);
  const scaleStep = $derived(scalePreview ?? store.readerScaleIndex);
  const scaleFactor = $derived(readerScaleFactor(scaleStep));

  /**
   * Cambia el tamaño de texto manteniendo la lectura en su sitio.
   *
   * - Si ya hay un versículo empezado (el que encabeza la zona visible, aunque
   *   el encabezado lo tape a medias) se recoloca para que empiece justo bajo
   *   el encabezado.
   * - Si todavía no ha empezado ninguno (estamos en la cabecera de la lectura o
   *   en el resumen previo al primer versículo) se conserva la posición en
   *   pantalla de ese primer versículo: el texto que crece por encima no debe
   *   empujarlo fuera de la vista ni dejar sólo el resumen en pantalla.
   */
  function setReaderScale(next: number, commit: boolean): void {
    const passed = anchorElAtTop(window.scrollY);
    const anchorEl = passed ?? verseEls[0] ?? null;
    const anchor = anchorEl?.dataset.verse;
    const keepOffset =
      passed || !anchorEl ? null : Math.round(anchorEl.getBoundingClientRect().top);
    if (commit) {
      scalePreview = null;
      store.setReaderScale(next);
    } else {
      scalePreview = next;
    }
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('notes:layout'));
      const el = verseByAnchor(anchor);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const target = keepOffset !== null ? top - keepOffset : top - headerBottom();
      skipSaveUntil = performance.now() + 150;
      window.scrollTo({ top: Math.max(0, Math.round(target)) });
    });
  }

  function onScroll(): void {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      updateScroll();
    });
  }

  function findVerseEl(ref: string): HTMLElement | null {
    const [book, ch, verse] = ref.split(':');
    const selector = verse
      ? `[data-verse="${book}-${ch}-${verse}"]`
      : `[data-verse^="${book}-${ch}-"]`;
    return document.querySelector<HTMLElement>(selector);
  }

  function scrollToEl(el: HTMLElement): void {
    skipSaveUntil = performance.now() + 150;
    const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top: Math.max(0, top) });
  }

  function flash(el: HTMLElement): void {
    el.classList.remove('verse-flash');
    void el.offsetWidth;
    el.classList.add('verse-flash');
    setTimeout(() => el.classList.remove('verse-flash'), 1600);
  }

  function restoreScroll(n: number): void {
    layoutNotes();
    refreshVerseEls();
    skipSaveUntil = performance.now() + 150;

    if (pendingTarget) {
      const target = pendingTarget;
      pendingTarget = null;
      const el = target.ref
        ? findVerseEl(target.ref)
        : target.anchor
          ? (verseEls.find((node) => node.dataset.verse === target.anchor) ??
            document.querySelector<HTMLElement>(`[data-verse="${target.anchor}"]`))
          : null;
      if (el) {
        const offset = target.offset ?? HEADER_OFFSET;
        window.scrollTo({
          top: Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - offset))
        });
        if (target.flash) flash(el);
        return;
      }
    }

    const pos = store.getScroll(n);
    if (pos?.anchor) {
      const el = verseEls.find((node) => node.dataset.verse === pos.anchor);
      if (el) {
        const offset = pos.offset ?? -HEADER_OFFSET;
        const top = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, Math.min(Math.round(top), readingScrollMax())) });
        return;
      }
    }
    if (pos) {
      window.scrollTo({ top: Math.round(pos.ratio * readingScrollMax()) });
      return;
    }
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
    const snapshot = positionSnapshot();
    const targetEl = findVerseEl(ref);
    if (targetEl) {
      returnTarget = { day, ...snapshot };
      const url = `${location.pathname}${location.search}`;
      await shallowGoto(url, { day, ...snapshot }, true);
      await shallowGoto(url, { day, anchor: targetEl.dataset.verse, offset: HEADER_OFFSET }, false);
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
    const requestedDay = initialDay();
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
    readDays={store.readDays}
    current={day}
    onSelect={setDay}
  />
</div>
