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

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';

// En GitHub Pages un proyecto se sirve desde https://<usuario>.github.io/<repo>/
// Configura BASE_PATH (p. ej. "/bible-a-year") para builds de subdirectorio.
// Vacío para dominios propios o para repos <usuario>.github.io.
const basePath = (process.env.BASE_PATH ?? '').replace(/\/$/, '');


// Versión de los datos (`static/data/**`): los nombres de caché del cliente la
// usan para invalidar los textos guardados cuando cambian los JSON. Barato de
// calcular (ruta + tamaño + mtime) y estable entre builds si nada cambió.
function dataVersion(): string {
  const root = path.resolve('static/data');
  const hash = crypto.createHash('sha256');
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const stat = fs.statSync(full);
        hash.update(`${path.relative(root, full)}:${stat.size}:${Math.trunc(stat.mtimeMs)}\n`);
      }
    }
  };
  if (fs.existsSync(root)) walk(root);
  return hash.digest('hex').slice(0, 10);
}

// Cada idioma vive en /<locale>/... (también el base, /es); para publicar en
// estático se prerenderizan todas esas rutas. `/` y `/b` quedan como páginas
// de redirección a `/es` y `/es/b`.
const settings = JSON.parse(fs.readFileSync('./project.inlang/settings.json', 'utf8')) as {
  baseLocale: string;
  locales: string[];
};
const prerenderEntries: ('*' | `/${string}`)[] = [
  '*',
  ...settings.locales.flatMap(
    (locale) =>
      [
        `/${locale}`,
        `/${locale}/b`,
        `/${locale}/privacy`,
        `/${locale}/manifest.webmanifest`
      ] as `/${string}`[]
  )
];

export default defineConfig({
  build: {
    // Publica los mapas de origen: el código servido sigue siendo auditable
    // aunque esté minificado (requisito de FreeJS/LibreJS).
    sourcemap: true
  },
  define: {
    __DATA_VERSION__: JSON.stringify(dataVersion())
  },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/lib/paraglide',
      emitTsDeclarations: true,
      strategy: ['url', 'cookie', 'baseLocale']
    }),
    tailwindcss(),
    sveltekit({
      alias: {
        '#lib/paraglide/messages': './src/lib/paraglide/messages.js',
        '#lib/paraglide/server': './src/lib/paraglide/server.js',
        '#lib/paraglide/runtime': './src/lib/paraglide/runtime.js'
      },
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
        entries: prerenderEntries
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
