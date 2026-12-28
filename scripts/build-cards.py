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

#!/usr/bin/env python3"""Genera las tarjetas sociales (1200x630) por idioma.

Cada tarjeta lleva, sobre fondo oscuro: el título y el subtítulo del idioma
(tipografía Instrument Serif), una línea de acento, el dominio y, a la derecha,
el detalle de «La inspiración de San Mateo» de Caravaggio fundido en el fondo.

Entrada:  messages/<locale>.json (app_title, card_subtitle), data/caravaggio.jpg
          y las fuentes de scripts/fonts/.
Salida:   static/cards/<locale>.jpg
Requiere ImageMagick (`magick`).
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "scripts" / "fonts"
ART = ROOT / "data" / "caravaggio.jpg"
OUT = ROOT / "static" / "cards"
MESSAGES = ROOT / "messages"

W, H = 1200, 630
MARGIN = 64
TEXT_WIDTH = 520  # ancho máximo del bloque de texto (columna izquierda)
DOMAIN = "biblia-per-annum.jorgearaya.dev"
ACCENT = "#b3472a"
TITLE_COLOR = "#f3ede2"
SUBTITLE_COLOR = "#d6cfc2"
DOMAIN_COLOR = "#b3ab9e"
BACKGROUND = "#0a0908"
# Corte del original (1280x2003): el borde derecho (x=1008) toca la tela del ángel.
ART_CROP_X, ART_CROP_Y, ART_CROP_W, ART_CROP_H = 0, 230, 1008, 900

SERIF = str(FONTS / "InstrumentSerif-Regular.ttf")
SERIF_ITALIC = str(FONTS / "InstrumentSerif-Italic.ttf")
SANS = str(FONTS / "IBMPlexSans-Variable.ttf")


def run(*args: str) -> None:
    subprocess.run(["magick", *args], check=True)


def text_width(text: str, font: str, size: int) -> int:
    out = subprocess.run(
        ["magick", "-font", font, "-pointsize", str(size), f"label:{text}", "-format", "%w", "info:"],
        check=True,
        capture_output=True,
        text=True,
    )
    return int(out.stdout.strip().split()[0])


def fit_title(text: str, start: int = 104, minimum: int = 56) -> int:
    size = start
    while size > minimum and text_width(text, SERIF, size) > TEXT_WIDTH:
        size -= 2
    return size


def wrap(text: str, font: str, size: int, width: int) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if current and text_width(candidate, font, size) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def balanced_wrap(text: str, font: str, size: int, width: int) -> list[str]:
    """Reparte el texto en líneas de ancho parecido (evita palabras huérfanas)."""
    words = text.split()
    if text_width(text, font, size) <= width:
        return [text]
    if len(words) < 3:
        return wrap(text, font, size, width)
    best: tuple[int, list[str]] | None = None
    for cut in range(1, len(words)):
        first = " ".join(words[:cut])
        second = " ".join(words[cut:])
        w1, w2 = text_width(first, font, size), text_width(second, font, size)
        if max(w1, w2) <= width:
            score = max(w1, w2) - min(w1, w2)
            if best is None or score < best[0]:
                best = (score, [first, second])
    if best:
        return best[1]
    return wrap(text, font, size, width)


def build(locale: str, title: str, subtitle: str) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f"{locale}.jpg"

    title_size = fit_title(title)
    # subtítulo: una línea si cabe; si no, dos líneas equilibradas algo más pequeñas
    sub_size = 34
    sub_lines = balanced_wrap(subtitle, SERIF_ITALIC, sub_size, TEXT_WIDTH + 60)
    if len(sub_lines) > 1:
        sub_size = 32
        sub_lines = balanced_wrap(subtitle, SERIF_ITALIC, sub_size, TEXT_WIDTH + 20)

    # 1) Fondo negro sólido + arte a la derecha con degradado hacia la izquierda.
    wip = [OUT / f".{locale}-bg.png", OUT / f".{locale}-art.png", OUT / f".{locale}-mask.png"]
    run("-size", f"{W}x{H}", f"xc:{BACKGROUND}", f"png24:{wip[0]}")

    # detalle del ángel y san Mateo: el borde derecho del corte cae sobre la tela
    # del ángel (x=1008 en el original 1280x2003); a partir de ahí sólo hay negro.
    run(
        str(ART),
        "-crop", f"{ART_CROP_W}x{ART_CROP_H}+{ART_CROP_X}+{ART_CROP_Y}",
        "+repage",
        "-resize", f"x{H}",
        "-modulate", "96,92,100",
        f"png24:{wip[1]}",
    )
    art_w = int(
        subprocess.run(
            ["magick", "identify", "-format", "%w", str(wip[1])],
            check=True, capture_output=True, text=True,
        ).stdout.strip()
    )
    run(
        "-size", f"{art_w}x{H}",
        "gradient:black-white",
        "-rotate", "-90",
        f"png24:{wip[2]}",
    )
    # máscara: transparente a la izquierda (donde va el texto), opaca a la derecha
    run(
        str(wip[1]),
        "(", str(wip[2]), "-alpha", "off", ")",
        "-compose", "CopyOpacity", "-composite",
        str(wip[1]),
    )
    run(
        str(wip[0]),
        str(wip[1]), "-geometry", f"+{W - art_w}+0", "-composite",
        str(wip[0]),
    )

    # 2) Textos (se componen como capas PNG para controlar el interlineado).
    layers: list[tuple[str, int, int, int]] = []  # (fichero, x, y, alto)

    title_png = OUT / f".{locale}-title.png"
    run(
        "-background", "none",
        "-fill", TITLE_COLOR,
        "-font", SERIF,
        "-pointsize", str(title_size),
        f"label:{title}",
        str(title_png),
    )

    y = 0.0
    title_pngs: list[tuple[Path, int]] = []
    # si el título no cabe en una línea con el tamaño mínimo, se parte en dos
    if text_width(title, SERIF, title_size) > TEXT_WIDTH:
        title_lines = wrap(title, SERIF, title_size, TEXT_WIDTH)
        title_pngs = []
        for i, line in enumerate(title_lines):
            p = OUT / f".{locale}-title{i}.png"
            run(
                "-background", "none", "-fill", TITLE_COLOR, "-font", SERIF,
                "-pointsize", str(title_size), f"label:{line}", str(p),
            )
            title_pngs.append((p, title_size))
    else:
        title_pngs = [(title_png, title_size)]

    sub_pngs: list[Path] = []
    for i, line in enumerate(sub_lines):
        p = OUT / f".{locale}-sub{i}.png"
        run(
            "-background", "none", "-fill", SUBTITLE_COLOR, "-font", SERIF_ITALIC,
            "-pointsize", str(sub_size), f"label:{line}", str(p),
        )
        sub_pngs.append(p)

    rule_png = OUT / f".{locale}-rule.png"
    run("-size", "104x3", f"xc:{ACCENT}", str(rule_png))

    domain_png = OUT / f".{locale}-domain.png"
    run(
        "-background", "none", "-fill", DOMAIN_COLOR, "-font", SANS,
        "-pointsize", "23", f"label:{DOMAIN}", str(domain_png),
    )

    # 3) Composición vertical del bloque de texto.
    y = 96
    for p, size in title_pngs:
        layers.append((str(p), MARGIN, y, size))
        y += int(size * 1.02)
    y += 14
    for p in sub_pngs:
        layers.append((str(p), MARGIN, y, sub_size))
        y += int(sub_size * 1.18)
    y += 26
    layers.append((str(rule_png), MARGIN, y, 3))
    y += 26
    layers.append((str(domain_png), MARGIN, y, 22))

    args = [str(wip[0])]
    for path, x, top, _ in layers:
        args += [path, "-geometry", f"+{x}+{top}", "-composite"]
    args += ["-strip", "-interlace", "Plane", "-quality", "86", str(out)]
    run(*args)

    for p in wip + [title_png, rule_png, domain_png, *[x for x, _ in title_pngs], *sub_pngs]:
        p.unlink(missing_ok=True)
    return out


def main() -> int:
    if not ART.exists():
        print(f"falta {ART}", file=sys.stderr)
        return 1
    for msg in sorted(MESSAGES.glob("*.json")):
        locale = msg.stem
        data = json.loads(msg.read_text())
        title = data.get("app_title")
        subtitle = data.get("card_subtitle")
        if not title or not subtitle:
            print(f"{locale}: faltan app_title/card_subtitle", file=sys.stderr)
            return 1
        out = build(locale, title, subtitle)
        print(f"{locale}: {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
