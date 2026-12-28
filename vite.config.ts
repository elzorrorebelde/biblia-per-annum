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

import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// En GitHub Pages un proyecto se sirve desde https://<usuario>.github.io/<repo>/
// Configura BASE_PATH (p. ej. "/bible-a-year") para builds de subdirectorio.
// Vacío para dominios propios o para repos <usuario>.github.io.
const basePath = (process.env.BASE_PATH ?? '').replace(/\/$/, '');

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }: { filename: string }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true
      },
      paths: {
        base: basePath as '' | `/${string}`
      },
      prerender: {
        // Falla el build si una ruta no se puede prerenderar.
        handleHttpError: 'fail',
        crawl: true,
        entries: ['*']
      },
      adapter: adapter({
        pages: 'build',
        assets: 'build',
        precompress: false,
        strict: true
      })
    })
  ]
});
