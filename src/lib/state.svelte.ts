/*
 * Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { browser } from '$app/env';
import { mergeByYear, migrateLegacy, sanitizeByYear, type ReadDaysByYear } from './read-days';
import { clampScaleIndex, DEFAULT_SCALE_INDEX } from './reader-scale';
import { currentYear } from './streak.svelte';
import { isTheme, type ThemeChoice } from './theme';
import type { Index } from './types';

export interface ScrollPos {
  anchor?: string;
  /** Posición del ancla respecto al viewport en el momento de guardar. */
  offset?: number;
  ratio: number;
}

interface Stored {
  lang?: string;
  editionByLang?: Record<string, string>;
  /** Días leídos por año (clave = año). */
  readDaysByYear?: Record<string, number[]>;
  /** Formato anterior (lista plana sin año): sólo se lee para migrarlo. */
  readDays?: number[];
  scroll?: Record<number, ScrollPos>;
  /** Parada del deslizador de tamaño de texto del lector (índice de READER_SCALES). */
  readerScaleIndex?: number;
  /** Tema elegido a mano; ausente = seguir el esquema del sistema. */
  theme?: string;
}

const KEY = 'bible-a-year:v1';

function readStore(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Stored) : {};
  } catch {
    return {};
  }
}

/**
 * Estado persistido en localStorage: idioma, traducción por idioma, días leídos,
 * tamaño de texto del lector y posición de lectura por día. La posición de
 * scroll se guarda sin disparar reactividad (cambia en cada scroll) y se
 * serializa con debounce.
 */
class Store {
  lang = $state('es');
  editionByLang = $state<Record<string, string>>({});
  readDaysByYear = $state<ReadDaysByYear>({});
  readerScaleIndex = $state(DEFAULT_SCALE_INDEX);
  theme = $state<ThemeChoice>(null);
  loaded = $state(false);

  private scroll: Record<number, ScrollPos> = {};
  private timer: ReturnType<typeof setTimeout> | null = null;

  init(): void {
    if (!browser) return;
    const stored = readStore();
    if (stored.lang) this.lang = stored.lang;
    if (stored.editionByLang) this.editionByLang = stored.editionByLang;
    let migrated = false;
    if (stored.readDaysByYear !== undefined) {
      this.readDaysByYear = sanitizeByYear(stored.readDaysByYear);
    } else if (stored.readDays !== undefined) {
      // Datos del formato anterior (sin año): se asignan al año anterior.
      this.readDaysByYear = migrateLegacy(stored.readDays);
      migrated = true;
    }
    this.readerScaleIndex = clampScaleIndex(stored.readerScaleIndex);
    this.theme = isTheme(stored.theme) ? stored.theme : null;
    this.scroll = stored.scroll ?? {};
    this.loaded = true;
    if (migrated) this.persist();
  }

  /** Ajusta idioma/traducciones guardados a lo que existe en el índice. */
  sanitize(index: Index): void {
    if (!index.languages[this.lang]) {
      this.lang = Object.keys(index.languages)[0] ?? 'es';
    }
    for (const [lang, edition] of Object.entries(this.editionByLang)) {
      if (!index.languages[lang]?.editions.includes(edition)) {
        delete this.editionByLang[lang];
      }
    }
    this.readerScaleIndex = clampScaleIndex(this.readerScaleIndex);
    this.theme = isTheme(this.theme) ? this.theme : null;
    this.persist();
  }

  editionFor(lang: string, index: Index | null): string {
    const info = index?.languages[lang];
    const chosen = this.editionByLang[lang];
    if (chosen && info?.editions.includes(chosen)) return chosen;
    return info?.defaultEdition ?? info?.editions[0] ?? '';
  }

  setEdition(lang: string, edition: string): void {
    this.editionByLang = { ...this.editionByLang, [lang]: edition };
    this.persist();
  }

  /**
   * Selecciona una traducción y, con ella, su idioma. El idioma se guarda
   * aparte de la traducción para poder usarlo en i18n de la interfaz.
   */
  setTranslation(lang: string, edition: string): void {
    this.lang = lang;
    this.editionByLang = { ...this.editionByLang, [lang]: edition };
    this.persist();
  }

  /** Parada del deslizador de tamaño de texto (índice de READER_SCALES). */
  setReaderScale(index: number): void {
    const next = clampScaleIndex(index);
    if (next === this.readerScaleIndex) return;
    this.readerScaleIndex = next;
    this.persist();
  }

  /** Fija el tema (`null` = seguir el esquema del sistema). */
  setTheme(choice: ThemeChoice): void {
    const next = isTheme(choice) ? choice : null;
    if (next === this.theme) return;
    this.theme = next;
    this.persist();
  }

  /** Días leídos de un año (vacío si ese año no tiene nada marcado). */
  readDaysFor(year: number): number[] {
    return this.readDaysByYear[year] ?? [];
  }

  isRead(n: number, year = currentYear): boolean {
    return this.readDaysByYear[year]?.includes(n) ?? false;
  }

  readCount(year = currentYear): number {
    return this.readDaysByYear[year]?.length ?? 0;
  }

  /** Total de días leídos sumando todos los años. */
  totalRead(): number {
    let total = 0;
    for (const days of Object.values(this.readDaysByYear)) total += days.length;
    return total;
  }

  toggleRead(n: number, year = currentYear): void {
    const days = this.readDaysFor(year);
    const next = this.isRead(n, year)
      ? days.filter((d) => d !== n)
      : [...days, n].sort((a, b) => a - b);
    this.readDaysByYear = { ...this.readDaysByYear, [year]: next };
    this.persist();
  }

  /**
   * Fusiona un respaldo validado con el estado del dispositivo: unión de días
   * leídos por año y las traducciones importadas sólo llenan idiomas que el
   * dispositivo no tiene. Devuelve cuántos días se añadieron.
   */
  importData(data: {
    readDaysByYear: ReadDaysByYear;
    editionByLang?: Record<string, string>;
  }): number {
    const { merged, added } = mergeByYear(this.readDaysByYear, data.readDaysByYear);
    this.readDaysByYear = merged;
    const editions: Record<string, string> = {};
    for (const [lang, edition] of Object.entries(data.editionByLang ?? {})) {
      editions[lang] = edition;
    }
    for (const [lang, edition] of Object.entries(this.editionByLang)) {
      editions[lang] = edition;
    }
    this.editionByLang = editions;
    this.persist();
    return added;
  }

  getScroll(n: number): ScrollPos | undefined {
    return this.scroll[n];
  }

  setScroll(n: number, pos: ScrollPos): void {
    const prev = this.scroll[n];
    if (
      prev &&
      prev.anchor === pos.anchor &&
      prev.offset === pos.offset &&
      Math.abs(prev.ratio - pos.ratio) < 0.002
    ) {
      return;
    }
    this.scroll[n] = pos;
    this.schedule();
  }

  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.persist();
  }

  private schedule(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 400);
  }

  private persist(): void {
    // Antes de init() el estado es sólo los valores por defecto: no persistir.
    if (!browser || !this.loaded) return;
    const payload: Stored = {
      lang: this.lang,
      editionByLang: this.editionByLang,
      readDaysByYear: this.readDaysByYear,
      scroll: this.scroll,
      readerScaleIndex: this.readerScaleIndex,
      theme: this.theme ?? undefined
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(payload));
    } catch {
      /* almacenamiento lleno o deshabilitado: seguimos sin persistir */
    }
  }
}

export const store = new Store();
