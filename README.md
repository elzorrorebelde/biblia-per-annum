# Biblia per annum

Aplicación web **100 % frontend y estática** con [SvelteKit](https://svelte.dev/docs/kit)
y [Bun](https://bun.sh), con [DaisyUI](https://daisyui.com) + Tailwind CSS 4, lista para
desplegar en **GitHub Pages**.

## Requisitos

- [devenv](https://devenv.sh) + direnv (Bun ya está incluido en `devenv.nix`)
- o Bun 1.4+ instalado directamente

## Desarrollo

```sh
bun install
bun run dev        # servidor de desarrollo
bun run check      # svelte-check + TypeScript
bun run lint       # prettier --check + eslint
bun run format     # prettier --write
bun run build      # build estático en ./build
bun run preview    # sirve ./build localmente
```

Con devenv el frontend es un servicio (`processes.frontend`) que levanta
`devenv up`, con el hot-reloading de Vite (HMR) en `http://127.0.0.1:15173`:

```sh
devenv up       # primer plano (también dentro de `devenv shell`)
devenv up -d    # en segundo plano
devenv down     # detenerlo
```

El puerto usa `ports.http.allocate = 15173` (+10000 sobre el 5173 de Vite, para
no chocar con otros dev servers) y Vite se invoca directo con Bun
(`bun ./node_modules/vite/bin/vite.js dev ...`), sin wrapper.

Git hooks (input `git-hooks` de devenv, se instalan solos al entrar al shell):
`eslint --fix`, `prettier --write`, `end-of-file-fixer`, `mixed-line-endings`,
`trim-trailing-whitespace` y `check-merge-conflicts`. Los patrones excluyen
`static/data/`, `data/`, `.pi/` y `.agents/skills/`.

El puerto del servidor de desarrollo está fijado en `15273` (`devenv.nix`, sin
`ports.allocate`) para que la URL no cambie entre arranques.

Si Vite 8 falla con `vite:command-lock`, quedó un `vite dev` huérfano de una
sesión anterior: `pkill -f "vite.js dev"` y reintenta.

## Estructura

```
src/app.css             Tailwind CSS + plugin de DaisyUI (temas light/dark)
src/routes/+layout.ts   prerender = true para todo el sitio
src/routes/+page.svelte lector del día (plan, lecturas, notas, progreso)
src/lib/types.ts        tipos de los JSON de datos
src/lib/data.ts         fetch con caché de canon/index/plan/libros
src/lib/format.ts       día del año, fecha legible, formato de cita
src/lib/reading.ts      expande rangos del plan a versículos
src/lib/state.svelte.ts estado persistido (idioma, traducción, leídos, scroll)
src/lib/components/     VerseRow, ReadingSection, DayPicker
static/                 archivos copiados tal cual a build/ (favicon, robots, .nojekyll)
static/data/            JSON generados (ver «Datos»), versionados para el deploy
data/epubs/<lang>/*.epub biblias EPUB por idioma (ignorado por git, ~400 MB)
data/reading-plan.csv   plan de lectura de 365 días (Date,OT,Psalms_Wisdom,NT)
data/manifest.json      metadatos y sha256 de los EPUB descargados
scripts/build-data.py   EPUB + CSV -> static/data/*.json
scripts/verify-data.py  valida la salida y reporta tamaños
vite.config.ts          adapter-static, prerender y base path para GitHub Pages
.github/workflows/deploy.yml  CI: build + deploy a GitHub Pages
```

## Datos

Los EPUB proceden de <https://scriptura.fsspx.org> (sección _Downloads_ de cada idioma):

| Idioma | Ediciones                                                 |
| ------ | --------------------------------------------------------- |
| `de`   | Allioli                                                   |
| `en`   | Challoner (Douay-Rheims), Haydock                         |
| `es`   | Scío, Straubinger, Torres Amat                            |
| `fr`   | Crampon, Fillion, Grande Bible de Tours, Glaire-Vigouroux |
| `it`   | Martini                                                   |
| `la`   | Vulgata Clementina                                        |
| `pl`   | Wujek-Kozłowski                                           |
| `pt`   | Figueiredo-Farinha                                        |

El plan de lectura es el CSV de
<https://gist.github.com/elzorrorebelde/b047ef24dbc6ec2dea79adbf5d537ed0>
(guardado en `data/reading-plan.csv`).

### JSON de lectura

```sh
bun run data:build    # python3 scripts/build-data.py  (~35 s)
bun run data:verify   # python3 scripts/verify-data.py (~15 s)
```

Las **imágenes se descartan por completo**: no se extraen ni se referencian.
Salida en `static/data/`:

```text
canon.json                     73 libros (orden, capítulos, alias del CSV, nombres largos y cortos por idioma)
index.json                     idiomas -> ediciones con sus recuentos
plan.json                      365 días (n = 1…365) -> rangos normalizados + raw + warnings
<lang>/<edition>/meta.json     título, autor, sha256, libros, diffs de numeración
<lang>/<edition>/<book>.json   texto + notas del libro entero (73 archivos por edición)
```

Formato de un libro (minificado):

```json
{
  "book": "gn",
  "lang": "pl",
  "edition": "kozlowski",
  "name": "Księga Rodzaju",
  "intro": "<p>…</p>",
  "chapters": [
    {
      "ch": 1,
      "title": "Rodzaju 1",
      "arg": "…",
      "verses": [
        {
          "v": 1,
          "t": "Na początku stworzył Bóg niebo y ziemię.",
          "h": ["BIBLIA"],
          "notes": [{ "src": "Wykład X. J. Wujka", "html": "<p>…</p>" }]
        }
      ]
    }
  ]
}
```

- `t` = texto del versículo en el idioma de la edición. **La columna latina de las
  ediciones bilingües se descarta** (`span.texte-latin` y `span[lang="la"]` en
  versículos), igual que los 67 latines sueltos de esas ediciones. Las citas latinas
  dentro de las notas se conservan (son parte del comentario).
- `notes[]` se asigna por orden de documento al versículo anterior
  (`aside.commentaires`), con `src` cuando la nota lleva rótulo de autor
  (Menochius, Wujek, …). Los enlaces internos se reescriben a `data-ref="book:ch[:v]"`.
- `h` = encabezados de sección previos al versículo (Straubinger, Allioli…).
- Sin `figure`/`img`: los grabados de Torres, Tours, Fillion, Farinha y Crampon quedan fuera.

Formato de `plan.json` (cada día lleva su número consecutivo del año en `n`):

```json
{
  "version": 2,
  "days": [
    {
      "n": 1,
      "date": "Jan 1",
      "raw": { "ot": "Gn 1-2", "psalms_wisdom": "Ps 1", "nt": "Mt 1" },
      "ot": [{ "book": "gn", "from": { "ch": 1 }, "to": { "ch": 2 } }],
      "psalms_wisdom": [{ "book": "ps", "from": { "ch": 1 }, "to": { "ch": 1 } }],
      "nt": [{ "book": "mt", "from": { "ch": 1 }, "to": { "ch": 1 } }]
    },
    {
      "n": 32,
      "date": "Feb 1",
      "raw": { "nt": "Mt 21:1-22" },
      "nt": [{ "book": "mt", "from": { "ch": 21, "v": 1 }, "to": { "ch": 21, "v": 22 } }]
    }
  ]
}
```

`n` va de 1 (`Jan 1`) a 365 (`Dec 31`) y `verify-data.py` comprueba que sea
correlativo, cronológico y sin huecos.

Notas de los datos:

- 3 libros extra sólo en `challoner`, `crampon` y `vulgata`: `3esr` (9 cap.),
  `4esr` (16) y `orman` (1); están en `index.json → extras`, fuera del canon de 73.
- 82 versículos de `crampon` existen sólo en latín en el EPUB (p.ej. `sap 5:14`):
  se omiten y quedan listados en `meta.json → latinOnlyVerses`.
- `Joel 3-4` (Nov 24) no existe en la Vulgata (3 capítulos): `plan.json` lo ajusta a
  cap. 3 y lo registra en `warnings`.
- El plan no cubre 10 capítulos: `nah 2-3`, `hab 2-3`, `soph 2-3`, `agg 2`, `mal 2-4`.
- Tamaño: 172,5 MB de JSON en crudo, 57,2 MB con gzip (~4,1 MB por edición).

## Lector

`bun run dev` sirve la app. Al entrar muestra el día de hoy (o `?d=N`):

- **Tres bloques** (`Antiguo Testamento`, `Salmos y Sabiduría`, `Nuevo Testamento`)
  separados por el rango de cita (`El libro del Génesis 1-2`, `… san Mateo 5, 1-26`).
- **Cabecera**: `domingo, 27 de diciembre 2026: II Macabeos 5-6; Eclesiástico 47; Apocalipsis 18.`
  (fecha + año y las tres citas con los nombres cortos de `canon.json → books[x].short`).
- **Selector de idioma y traducción** (por idioma, se recuerda en `localStorage`).
- **Notas al pie**: en móvil (<768px) aparecen dentro del texto como superíndice
  `leer nota` que despliega la nota; en tablet/escritorio van en el margen derecho,
  apiladas junto a su versículo y recortadas a ~4 líneas con `ver nota completa`.
  Sólo se muestran las notas de la traducción activa.
- **Progreso**: la posición de lectura se guarda por día (ancla de versículo +
  offset + ratio) y se restaura al volver, al recargar o al cambiar de traducción.
- **Marcar día como leído** al final (persiste y la rejilla de días lo colorea);
  botón `Día siguiente →` y selector modal con los 365 días.
- **Enlaces de notas** (`data-ref`): saltan al versículo si está en la página o
  cambian al día del plan que contiene la cita.

Persistencia en `localStorage` bajo `bible-a-year:v1`:
`{ lang, editionByLang, readDaysByYear, scroll }`, donde `readDaysByYear` es un
objeto `año → [días leídos]` (el formato anterior, `readDays` sin año, se migra
al año anterior en la primera carga).

Cada año tiene su propia racha y su propio mapa en el dashboard: la racha actual
y el récord son siempre los del año en curso, y el mapa muestra todos los años
desde 2026 (el año en curso, siempre a la derecha). Los años cerrados son
histórico no interactivo: los días leídos se ven atenuados y los no leídos llevan
una diagonal.

En el dashboard (`/`) un menú de cajón (hamburguesa, arriba a la izquierda) permite
exportar los datos del dispositivo a JSON y combinar un respaldo importado con los
datos locales (unión de días por año; las traducciones importadas sólo llenan
idiomas que el dispositivo no tiene). El respaldo es `version: 2` con
`readDaysByYear`; los archivos `version: 1` (con `readDays`) se siguen importando
y se asignan al año anterior.

## Internacionalización

La interfaz usa [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) (inlang):
proyecto en `project.inlang/` y mensajes en `messages/<locale>.json`.

- Idiomas: `en` (**base/por defecto**), `es`, `de`, `fr`, `it`, `la`, `pl`, `pt` — los mismos de
  las Biblias. Si la locale del usuario no está soportada o no se conoce, se usa **inglés**.
- Estrategia: `url`, `cookie`, `baseLocale` (`vite.config.ts` y `bun run i18n:compile`). La URL
  manda y **todas** las rutas llevan prefijo de idioma, también el locale base (`/en`, `/en/b`,
  `/es`, `/es/b`, `/fr/`…; `src/lib/urls.ts` → `appHref`).
- `/` y `/b` sin prefijo redirigen con **302** (temporal, no cacheable) al idioma del usuario:
  cookie `PARAGLIDE_LOCALE` (elección manual previa, la fija `setLocale` con `path=/`) →
  `Accept-Language` → `en` (`src/hooks.server.ts`). En el build estático esas rutas son stubs que
  hacen lo mismo en el navegador: cookie `PARAGLIDE_LOCALE` → `navigator.languages` → `/en`
  (ver «Tarjetas para redes»). `setLocale` guarda la cookie al cambiar de idioma desde el cajón o
  al elegir una Biblia de otro idioma en el lector.
- `src/hooks.ts` (`reroute`) quita el prefijo para enrutar (y contempla `BASE_PATH`);
  `src/app.html` usa `%paraglide.lang%` / `%paraglide.dir%`.
- El generado (`src/lib/paraglide/`) y la caché de inlang no se versionan: se compilan al
  arrancar `vite dev`/`vite build` y con `bun run i18n:compile` (que corre antes de
  `bun run check`). Si recompilas con el servidor de Vite corriendo, reinícialo después.
- **Selector de traducción** (`EditionPicker` en la cabecera del lector), agrupado por idioma:
  elegir una Biblia de otro idioma cambia también la **locale de la interfaz** (cookie con
  `setLocale`, guarda la traducción en `editionByLang[lang]` y navega a la URL localizada
  equivalente conservando ruta y query: `/es/b?d=360` → `/fr/b?d=360`).
- **Selector de idioma de la interfaz** (`LocalePicker`): en el **cajón del dashboard**
  (`/<idioma>/`), encima de «Tus datos».
- La **Biblia mostrada sigue al idioma de la interfaz**: se usa la traducción elegida para ese
  idioma (`editionByLang`) o, si aún no se ha elegido, la primera disponible de `index.json`
  (en → Challoner, es → Scío, fr → Crampon, de → Allioli, it → Martini, la → Vulgata,
  pl → Kozłowski, pt → Farinha).
- Las fechas usan `Intl` con el locale activo; los nombres de los libros y los rangos de cita
  («capítulos 5 y 6») siguen el idioma de la edición bíblica elegida, no el de la interfaz.

Para añadir cadenas: crea la clave en `messages/en.json` (base) y en el resto de locales (mismas
variables `{placeholder}`), ejecuta `bun run i18n:compile` y usa `m.mi_clave({ ... })` desde
`#lib/paraglide/messages`.

## Tarjetas para redes (Twitter / Open Graph)

- Imágenes: `static/cards/<locale>.jpg` (1200×630, ~90 KB, `summary_large_image`), una por
  idioma, generadas con `bun run cards:build` (`scripts/build-cards.py`, requiere ImageMagick):
  fondo negro sólido, título (`app_title`) y subtítulo (`card_subtitle`) en Instrument Serif con
  una línea de acento y el dominio, y a la derecha el detalle del ángel y san Mateo de
  _La inspiración de San Mateo_ de Caravaggio (`data/caravaggio.jpg`) fundido en el fondo; el
  corte por la derecha (x=1008 del original) termina justo en la tela del ángel. Fuentes en
  `scripts/fonts/` (Instrument Serif e IBM Plex Sans, SIL OFL).
- `src/lib/components/SocialMeta.svelte` emite en cada página (`/es`, `/es/b`, `/en`, …):
  `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`, `twitter:image:alt`,
  `og:title`, `og:description`, `og:url`, `og:image` (+ ancho/alto/alt), `og:site_name`,
  `og:locale`, `og:locale:alternate` y `<link rel="canonical">`, con los textos del idioma de la
  página.
- `/` y `/b` son stubs de redirección (`build/index.html`, `build/b.html`): SvelteKit los
  prerenderiza sin metaetiquetas, así que `scripts/build-redirects.ts` (final de `bun run build`)
  los reescribe con la **tarjeta social en inglés** (`cards/en.jpg`, título y descripción en
  inglés, canonical `/en` y `/en/b`), redirección por JS al idioma del navegador (o `/en`) +
  `<meta http-equiv="refresh">` como respaldo. Así `/` muestra tarjeta en lugar de nada.
- URLs absolutas (`src/lib/site.ts`): `VITE_SITE_ORIGIN` (por defecto
  `https://biblia-per-annum.jorgearaya.dev`) y `VITE_SITE_BASE` (`''` o `/<repo>`); el workflow
  de despliegue los exporta en el build.

## Créditos y licencias

- **Código**: GNU Affero General Public License v3.0 (ver `COPYING`).
- **Favicon e iconos**: `src/lib/assets/favicon.svg` y los PNG de `static/icons/` (generados a
  partir del mismo SVG para instalar el sitio como aplicación) — «Open book» de Twemoji,
  © Twitter, Inc. y otros colaboradores, licencia
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El SVG original de Twemoji lleva
  sus propios metadatos C2PA; se le añadió un comentario con esta atribución al colocarlo como
  favicon de la aplicación.
- **Textos bíblicos**: ediciones EPUB de <https://scriptura.fsspx.org> (Fraternidad Sacerdotal
  San Pío X); plan de lectura del Dr. Taylor Marshall. Sin afiliación con ninguno de los dos.
- **Imagen de las tarjetas sociales** (`static/twitter-card.jpg`): recorte de _La inspiración de
  San Mateo_ de Caravaggio (h. 1602, dominio público), a partir del archivo de
  [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Caravaggio_-_La_inspiraci%C3%B3n_de_San_Mateo_(San_Luigi_dei_Francesi,_Roma).jpg>).

## Instalación como aplicación (PWA)

- **Manifiesto**: `src/routes/manifest.webmanifest/+server.ts` se prerenderiza uno por idioma
  (`/<locale>/manifest.webmanifest`) con nombre, nombre corto, descripción y `start_url` en ese
  idioma; el `<link rel="manifest">` de `src/routes/+layout.svelte` apunta al del idioma de la
  página.
- **Service worker**: `static/sw.js` es mínimo (manejador de `fetch` vacío, sin caché) y sólo
  existe para que el navegador ofrezca instalar el sitio; se registra en el layout fuera de
  desarrollo.
- **Iconos**: `static/icons/` (192, 512, 512 _maskable_ y `apple-touch-icon`), más las
  metaetiquetas de iOS y `theme-color` claro/oscuro en el layout.

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` construye y publica el sitio con **GitHub
Actions** (Bun + `actions/upload-pages-artifact` + `actions/deploy-pages`) en cada push a
`main` o `master`, o a mano con _workflow_dispatch_.

Pasos del job `build`: `bun install --frozen-lockfile` → `bun run prepare` →
`bun run check` (compila paraglide + `svelte-check`) → `bun run lint` (prettier +
eslint) → `bun run build`; después sube `build/` como artefacto de Pages y el job
`deploy` lo publica en el entorno `github-pages`.

- **Dominio propio**: el sitio se publica en <https://biblia-per-annum.jorgearaya.dev>
  (CNAME de `elzorrorebelde.github.io`). `static/CNAME` lleva el dominio dentro del
  artefacto, por eso el build va con `BASE_PATH=''`, `VITE_SITE_BASE=''` y
  `VITE_SITE_ORIGIN=https://biblia-per-annum.jorgearaya.dev`.
- **Pages** está configurado con _Source: GitHub Actions_ (`build_type: workflow`).
  Para activar HTTPS: _Settings → Pages → Enforce HTTPS_ (o
  `gh api -X PUT repos/<owner>/<repo>/pages -f https_enforced=true` una vez emitido el
  certificado).
- **Si algún día se sirve como `/<repo>`** (sin dominio propio): poner
  `BASE_PATH=/<repo>`, `VITE_SITE_BASE=/<repo>` y
  `VITE_SITE_ORIGIN=https://<usuario>.github.io` en el paso de build y borrar
  `static/CNAME`; `vite.config.ts` aplica `BASE_PATH` a `paths.base` y el `reroute`
  de `src/hooks.ts` ya contempla la base.
- `static/.nojekyll` evita que Jekyll ignore archivos que empiezan por `_`.
- `static/404.html` devuelve al inicio (`/`, que redirige al idioma del navegador o a `/en`).
- Las rutas se prerenderan (`/`, `/b` como redirecciones y `/es`, `/es/b`, `/en`, …, `/pt/b`);
  si añades rutas dinámicas (`[param]`) usa `prerender.entries` en `vite.config.ts`.

Prueba local del build de producción:

```sh
BASE_PATH='' VITE_SITE_BASE='' VITE_SITE_ORIGIN=https://biblia-per-annum.jorgearaya.dev bun run build
bun run preview
```

## Skills de pi

- `@sveltejs/pi` (`.pi/settings.json` + `.pi/npm/`): skills `svelte-core-bestpractices`
  y `svelte-code-writer`, más el MCP server de Svelte y sus instrucciones.
  Instalado con `pi install npm:@sveltejs/pi -l`.
- `daisyui` (`.agents/skills/daisyui/`, con `skills-lock.json`): guía de la
  librería DaisyUI 5 usada en la interfaz.
