# Copyright 2026 Jorge Javier Araya Navarro <jorgearaya@pm.me>
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program.  If not, see <https://www.gnu.org/licenses/>.

{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

let
  bun = "${pkgs.bun}/bin/bun";
  git = "${pkgs.git}/bin/git";

  # License header updater, consumed straight from its flake (see devenv.yaml).
  remedy = inputs.remedy.packages.${pkgs.stdenv.hostPlatform.system}.remedy;

  # License headers with remedy (one config per comment style). The execution
  # tracker `.remedy-run` is versioned and shared: all configs declare the same
  # header template and owners, so `RequiresFullScan()` stays false and each run
  # only scans uncommitted changes. Only the tracker is staged: a header
  # added/updated by remedy still needs re-staging on purpose (like any
  # formatter).
  remedyHook = name: pkgs.writeShellScript "bible-a-year-precommit-remedy-${name}" ''
    set -euo pipefail
    root="$(${git} rev-parse --show-toplevel)"
    cd "$root"
    # remedy shells out to `git` through PATH.
    export PATH="${pkgs.git}/bin:$PATH"
    ${remedy}/bin/remedy --configuration ./remedy-${name}.json
    ${git} add -- .remedy-run
  '';

  # Las herramientas de lint viven en ./node_modules (raíz del repo); git pasa
  # rutas relativas a la raíz y todo corre con Bun (el shell no trae Node.js).
  eslintHook = pkgs.writeShellScript "bible-a-year-precommit-eslint" ''
    set -euo pipefail
    root="$(${git} rev-parse --show-toplevel)"
    cd "$root"

    files=()
    for arg in "$@"; do
      case "$arg" in
        --*) ;;
        *) files+=("$arg") ;;
      esac
    done

    if [ "''${#files[@]}" -eq 0 ]; then
      exit 0
    fi

    exec ${bun} ./node_modules/.bin/eslint --fix "''${files[@]}"
  '';

  prettierHook = pkgs.writeShellScript "bible-a-year-precommit-prettier" ''
    set -euo pipefail
    root="$(${git} rev-parse --show-toplevel)"
    cd "$root"

    files=()
    for arg in "$@"; do
      case "$arg" in
        --*) ;;
        *) files+=("$arg") ;;
      esac
    done

    if [ "''${#files[@]}" -eq 0 ]; then
      exit 0
    fi

    exec ${bun} ./node_modules/.bin/prettier --write "''${files[@]}"
  '';
  # Puerto del servidor de desarrollo, fijado (sin `ports.allocate`): así la URL
  # es siempre la misma. 15273 = 5173 de Vite + 10100; calabozo usa 15173.
  frontendPort = 15273;
in
{
  # https://devenv.sh/basics/
  env.GREET = "devenv";

  # https://devenv.sh/packages/
  packages = [
    pkgs.git
    pkgs.bun
    remedy
  ];

  # https://devenv.sh/languages/
  # languages.rust.enable = true;

  # https://devenv.sh/processes/
  # --- Processes ---------------------------------------------------------
  # `devenv up` levanta el frontend (SvelteKit + Vite con HMR) como servicio.
  processes.frontend = {
    # Vite directamente con Bun (equivalente a `bun run dev`, sin wrapper).
    exec = "${bun} ./node_modules/vite/bin/vite.js dev --host 127.0.0.1 --port ${toString frontendPort}";
    cwd = "${config.devenv.root}";
  };

  # https://devenv.sh/services/
  # services.postgres.enable = true;

  # https://devenv.sh/scripts/
  scripts.hello.exec = ''
    echo hello from $GREET
  '';

  # https://devenv.sh/basics/
  enterShell = ''
    hello         # Run scripts directly
    git --version # Use packages
    echo "Frontend (Vite HMR): 'devenv up' -> http://127.0.0.1:${toString frontendPort}"
  '';

  # https://devenv.sh/tasks/
  # tasks = {
  #   "myproj:setup".exec = "mytool build";
  #   "devenv:enterShell".after = [ "myproj:setup" ];
  # };

  # https://devenv.sh/tests/
  enterTest = ''
    echo "Running tests"
    git --version | grep --color=auto "${pkgs.git.version}"
  '';


  # https://devenv.sh/git-hooks/
  # Requiere el input `git-hooks` en devenv.yaml.
  git-hooks.hooks = {
    # TypeScript / SvelteKit
    eslint = {
      enable = true;
      entry = "${eslintHook}";
      files = "^src/.*\\.(c|m)?(j|t)sx?$|^src/.*\\.svelte(\\.[jt]s)?$|^(eslint|prettier)\\.config\\.js$|^vite\\.config\\.ts$";
    };
    prettier = {
      enable = true;
      entry = "${prettierHook}";
      files = "^src/.*\\.(css|html|js|json|md|svelte|ts|ya?ml)$|^(README|.*\\.(md|ya?ml|json))$";
      excludes = [
        "bun\\.lock"
        # Datos generados / descargados (miles de JSON minificados)
        "^static/data/"
        "^data/"
        # Skills de agente y config de pi: se dejan tal cual upstream para que
        # los hashes de skills-lock.json sigan siendo válidos.
        "^\\.agents/skills/"
        "^\\.pi/"
        "^skills-lock\\.json$"
      ];
    };

    # License headers (remedy). One hook per comment style; configs are named
    # remedy-<style>.json so they do not clash with remedy's default remedy.json.
    remedy-hash = {
      enable = true;
      entry = "${remedyHook "hash"}";
      files = "^(devenv|flake)\\.nix$|^devenv\\.yaml$|^nix/.*\\.nix$|^scripts/.*\\.py$";
      pass_filenames = false;
    };
    remedy-slashstar = {
      enable = true;
      entry = "${remedyHook "slashstar"}";
      files = "^src/.*\\.(ts|css)$|^[^/]*\\.js$|^vite\\.config\\.ts$";
      pass_filenames = false;
    };
    remedy-xml = {
      enable = true;
      entry = "${remedyHook "xml"}";
      files = "^src/.*\\.(svelte|html)$";
      pass_filenames = false;
    };

    # End-of-line / whitespace hygiene
    end-of-file-fixer = {
      enable = true;
      # `header.txt` es una plantilla Go de remedy: un salto de línea final se
      # renderiza como una línea de comentario vacía en todas las cabeceras.
      excludes = [
        "^\\.agents/skills/"
        "^\\.pi/"
        "^static/data/"
        "^data/"
        "^header\\.txt$"
      ];
    };
    mixed-line-endings = {
      enable = true;
      excludes = [ "^\\.agents/skills/" "^\\.pi/" "^static/data/" "^data/" ];
    };
    trim-trailing-whitespace = {
      enable = true;
      excludes = [ "^\\.agents/skills/" "^\\.pi/" "^static/data/" "^data/" ];
      # Only pre-commit: the generated pre-push hook uses a relative
      # `--config=.pre-commit-config.yaml` that fails when Git runs hooks
      # from `.git` (e.g. `rad init` pushes to storage with `git -C .git`).
      stages = [ "pre-commit" ];
    };
    check-merge-conflicts.enable = true;
  };

  # See full reference at https://devenv.sh/reference/options/
}
