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

import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import betterTailwindcss from 'eslint-plugin-better-tailwindcss';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
  includeIgnoreFile(gitignorePath),
  {
    // src/lib/paraglide es generado por el compilador de paraglide: no se lintea
    ignores: ['static/**', 'data/**', '.agents/**', '.pi/**', 'src/lib/paraglide/**']
  },
  js.configs.recommended,
  ts.configs.recommendedTypeChecked,
  svelte.configs.recommended,
  // Correctness rules: unknown/conflicting/concatenated Tailwind + daisyUI classes.
  // Formatting and class order are handled by Prettier + prettier-plugin-tailwindcss.
  betterTailwindcss.configs.correctness,
  prettier,
  svelte.configs.prettier,
  {
    settings: {
      'better-tailwindcss': {
        cwd: import.meta.dirname,
        // Tailwind CSS v4 entry point (includes daisyUI via @plugin).
        entryPoint: 'src/app.css',
        // daisyUI registers component classes (btn, card, badge, ...).
        detectComponentClasses: true
      }
    },
    languageOptions: {
      parserOptions: { projectService: true },
      globals: { ...globals.browser, ...globals.node }
    },
    rules: {
      // typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
      // see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-being-defined-even-though-there-are-no-typescript-errors
      'no-undef': 'off'
    }
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        extraFileExtensions: ['.svelte'],
        parser: ts.parser
      }
    }
  },
  {
    rules: {
      // daisyUI 5 define `.drawer-overlay` solo como selector anidado
      // (`.drawer-side > .drawer-overlay`); el plugin de Tailwind no lo
      // reconoce como clase de componente y lo marca como desconocido.
      'better-tailwindcss/no-unknown-classes': [
        'error',
        {
          // clases propias definidas en src/app.css
          ignore: [
            '^drawer-overlay$',
            '^modal-open$',
            '^ref$',
            '^(reading-section|section-label|reading-row|col-text|ref-citation|chapter-mark|chapter-arg|verse-row|verse|verse-num|verse-text|verse-mark|note-flash|year-scroller|year-grid|year-head|year-label|year-stats|year-cells|year-cell|year-done|year-missed|year-today|year-pending|year-past|year-closed|unmark-overlay|unmark-dialog|verse-heading|verse-margin|verse-flash|note-toggle|note-inline|note-open|note-wrap|is-open|note-clip|note-more|note-src|note|has-overflow|day-cell|day-read|day-current|margin-rail|return-chip|edition-picker|edition-menu|edition-group-label|edition-option|is-active)$',
            '^(reader-scale|reader-scale-panel|reader-scale-title|reader-scale-row|reader-scale-edge|reader-scale-edge-sm|reader-scale-edge-lg|reader-scale-range|reader-scale-fab)$',
            '^about-band$'
          ]
        }
      ]
    }
  }
);
