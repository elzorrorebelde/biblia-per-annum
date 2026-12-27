# Bible a Year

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
bun run build      # build estático en ./build
bun run preview    # sirve ./build localmente
```

## Estructura

```
src/app.css             Tailwind CSS + plugin de DaisyUI (temas light/dark)
src/routes/+layout.ts   prerender = true para todo el sitio
src/routes/+page.svelte página de ejemplo
static/                 archivos copiados tal cual a build/ (favicon, robots, .nojekyll)
vite.config.ts          adapter-static, prerender y base path para GitHub Pages
.github/workflows/deploy.yml  CI: build + deploy a GitHub Pages
```

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` construye y publica el sitio en cada
push a `main` o `master` usando **Bun** y las GitHub Actions oficiales de Pages.

1. Crea el repositorio en GitHub y sube el proyecto:

   ```sh
   git add -A
   git commit -m "chore: scaffold SvelteKit static site"
   gh repo create bible-a-year --public --source=. --push
   ```

2. En el repositorio: **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.

3. Haz push a `main`/`master` (o lanza el workflow manualmente). El sitio quedará en
   `https://<usuario>.github.io/<repo>/`.

### Base path

GitHub Pages sirve los proyectos en un subdirectorio (`/<repo>`). El workflow
calcula automáticamente `BASE_PATH=/<nombre-del-repo>` (y lo deja vacío si el repo
es `<usuario>.github.io`), y `vite.config.ts` lo aplica a `paths.base`.

Para probar el build como en Pages:

```sh
BASE_PATH=/bible-a-year bun run build
```

Si usas dominio propio o el repo `<usuario>.github.io`, compila sin `BASE_PATH`.

### Notas

- `static/.nojekyll` evita que Jekyll ignore archivos que empiezan por `_`.
- `static/404.html` redirige al inicio del proyecto cuando Pages sirve una ruta
  inexistente.
- Las rutas se prerenderan; si añades rutas dinámicas (`[param]`) usa
  `prerender.entries` en `vite.config.ts` o una página de fallback.
