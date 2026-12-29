/*
  Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>

  This program is free software: you can redistribute it and/or modify
  it under the terms of the GNU Affero General Public License as published by
  the Free Software Foundation, either version 3 of the License, or
  (at your option) any later version.

  This program is distributed in the hope that it will be useful,
  but WITHOUT ANY WARRANTY; without even the implied warranty of
  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
  GNU Affero General Public License for more details.

  You should have received a copy of the GNU Affero General Public License
  along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
/**
 * Añade el aviso de licencia a los scripts inline del HTML prerenderizado
 * (por ejemplo, el que inyecta Paraglide para fijar el idioma) para que GNU
 * LibreJS y la campaña FreeJS de la FSF los reconozcan como software libre.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT: string = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT: string = path.join(ROOT, 'build');
const LICENSE =
  '/* @license AGPL-3.0-or-later <https://www.gnu.org/licenses/agpl-3.0.html> */';

const walk = (dir: string): string[] => {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (entry.name.endsWith('.html') || /\.(js|mjs|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
};

let touched = 0;
for (const file of walk(OUT)) {
  const text = fs.readFileSync(file, 'utf8');
  let next: string;
  if (file.endsWith('.html')) {
    next = text.replace(/<script(?![^>]*\bsrc=)[^>]*>/g, (match: string) => {
      return `${match}\n${LICENSE}`;
    });
  } else {
    next = text.includes('@license AGPL-3.0-or-later') ? text : `${LICENSE}\n${text}`;
  }
  if (next !== text) {
    fs.writeFileSync(file, next);
    touched++;
  }
}
console.log(`freejs-license: aviso añadido a scripts inline de ${touched} HTML`);
