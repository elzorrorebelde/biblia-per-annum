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

"""Genera los JSON de lectura a partir de los EPUB de scriptura.fsspx.org.

Entrada:  data/epubs/<lang>/<edition>.epub  +  data/reading-plan.csv
Salida:   static/data/canon.json
          static/data/index.json
          static/data/plan.json
          static/data/<lang>/<edition>/meta.json
          static/data/<lang>/<edition>/<book>.json

Las imágenes (figure/img) se descartan por completo: no se extraen ni se
referencian.  Solo stdlib.
"""
from __future__ import annotations

import csv
import html
import json
import re
import sys
import xml.etree.ElementTree as ElementTree
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EPUBS = ROOT / "data" / "epubs"
MANIFEST = ROOT / "data" / "manifest.json"
PLAN_CSV = ROOT / "data" / "reading-plan.csv"
OUT = ROOT / "static" / "data"

XHTML_NS = "{http://www.w3.org/1999/xhtml}"


def parse_xhtml(raw_text: str):
    """Parsea XHTML de EPUB (contenido de confianza: descarga propia).

    Resuelve las entidades nombradas que ElementTree no conoce (&nbsp; etc.).
    """
    cleaned = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#)", "&amp;", raw_text)
    root = ElementTree.fromstring(cleaned)  # noqa: S314 (EPUB propio)
    body = root.find(f"{XHTML_NS}body")
    if body is None:
        body = root.find("body")
    if body is None:
        raise ValueError("XHTML sin <body>")
    return body

# ---------------------------------------------------------------- canon -----

# abreviatura del CSV -> slug de libro del EPUB
ALIASES = {
    "Gn": "gn", "Ex": "ex", "Lev": "lv", "Num": "nm", "Dt": "dt",
    "Jos": "jos", "Judg": "jdc", "Ruth": "rt", "1Kg": "1rg", "2Kg": "2rg",
    "3Kg": "3rg", "4Kg": "4rg", "1Par": "1par", "2Par": "2par",
    "1 Esd": "esr", "2 Esd": "neh", "Tob": "tob", "Jdth": "jdt", "Esth": "est",
    "Job": "job", "Ps": "ps", "Prv": "pr", "Eccl": "ecl", "Canticle": "ct",
    "Wis": "sap", "Sir": "sir", "Isa": "is", "Jer": "jr", "Lam": "lam",
    "Bar": "bar", "Eze": "ez", "Dan": "dn", "Osee": "os", "Joel": "joel",
    "Amos": "am", "Abdias": "abd", "Jonas": "jon", "Mic": "mch", "Nahum": "nah",
    "Habacuc": "hab", "Sophon": "soph", "Aggeus": "agg", "Zac": "zach",
    "Malachias": "mal", "1Mc": "1mcc", "2Mc": "2mcc", "Mt": "mt", "Mk": "mc",
    "Lk": "lc", "Jn": "jo", "Acts": "act", "Rom": "rom", "1Cor": "1cor",
    "2Cor": "2cor", "Gal": "gal", "Eph": "eph", "Phil": "phlp", "Col": "col",
    "1Thes": "1thes", "2Thes": "2thes", "1Tim": "1tim", "2Tim": "2tim",
    "Titus": "tit", "Philemon": "phlm", "Heb": "hbr", "James": "jac",
    "1Pet": "1ptr", "2Pet": "2ptr", "1Jn": "1jo", "2Jn": "2jo", "3Jn": "3jo",
    "Jude": "jud", "Apoc": "apc",
}

EXTRA_BOOKS = {"3esr", "4esr", "orman"}

# índice normalizado (sin espacios) para tolerar "1 Mc" / "1Mc"
ALIASES_NORM = {k.replace(" ", ""): v for k, v in ALIASES.items()}

LANG_NAMES = {
    "de": "Deutsch", "en": "English", "es": "Español", "fr": "Français",
    "it": "Italiano", "la": "Latina", "pl": "Polski", "pt": "Português",
}

# edición de referencia por idioma (para detectar desviaciones de numeración)
LANG_REF = {
    "de": "allioli", "en": "challoner", "es": "scio", "fr": "crampon",
    "it": "martini", "la": "vulgata", "pl": "kozlowski", "pt": "farinha",
}

# ------------------------------------------------------------ sanitizado ----

NOTE_TAGS = {"p", "i", "b", "em", "strong", "br", "span", "a", "sup", "sub",
             "ul", "ol", "li"}
INTRO_TAGS = NOTE_TAGS | {"h1", "h2", "h3", "h4", "h5", "h6"}
SPAN_CLASSES = {"lemme", "auteur", "wyklad", "sigle", "sc", "refbible"}
SOURCE_CLASSES = ("auteur", "wyklad")
REF_RE = re.compile(r"^(?:\.\./)?(?:xhtml/)?([a-z0-9]+)-(\d+)\.xhtml(?:#(?:v(\d+)|(\w+)))?$")
SAME_FILE_REF_RE = re.compile(r"^#v(\d+)$")


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def sanitize(el, allowed: set[str], cur_book: str, cur_ch: int,
             skip: set[int] | None = None) -> str:
    """Serializa un elemento XHTML a HTML plano con whitelist."""
    out: list[str] = []
    skip = skip or set()

    def walk(node) -> None:
        if id(node) in skip:
            return
        tag = local(node.tag)
        if tag == "ul" and "mini-toc" in (node.get("class") or "").split():
            return
        if tag not in allowed:
            # conservar el contenido de envoltorios desconocidos
            if node.text:
                out.append(esc(node.text))
            for ch in node:
                walk(ch)
                if ch.tail:
                    out.append(esc(ch.tail))
            return
        if tag == "br":
            out.append("<br/>")
        elif tag == "a":
            href = node.get("href") or ""
            ref = make_ref(href, cur_book, cur_ch)
            if ref:
                out.append(f'<a data-ref="{ref}">')
            else:
                out.append("<a>")
        else:
            attrs = ""
            cls = [c for c in (node.get("class") or "").split() if c in SPAN_CLASSES]
            if tag == "span" and cls:
                attrs += f' class="{" ".join(cls)}"'
            lang = node.get("lang")
            if lang:
                attrs += f' lang="{lang}"'
            out.append(f"<{tag}{attrs}>")
        if node.text:
            out.append(esc(node.text))
        for ch in node:
            walk(ch)
            if ch.tail:
                out.append(esc(ch.tail))
        if tag != "br":
            out.append(f"</{tag}>")

    walk(el)
    text = "".join(out)
    text = re.sub(r"\s+", " ", text).strip()
    # limpiar <p> vacíos y espacios antes de puntuación
    text = re.sub(r"<p>\s*</p>", "", text)
    text = re.sub(r"\s+(?=[.,;:!?])", "", text)
    return text


TAG_RE = re.compile(r"<[^>]+>")


def note_words(html: str) -> int:
    """Palabras del texto de una nota, sin etiquetas HTML."""
    return len(TAG_RE.sub("", html or "").split())


def make_ref(href: str, cur_book: str, cur_ch: int) -> str | None:
    """Convierte href de EPUB a referencia canónica 'book:ch[:v]'."""
    m = SAME_FILE_REF_RE.match(href)
    if m:
        return f"{cur_book}:{cur_ch}:{m.group(1)}"
    m = REF_RE.match(href)
    if not m:
        return None
    book, ch, verse = m.group(1), m.group(2), m.group(3)
    return f"{book}:{ch}:{verse}" if verse else f"{book}:{ch}"


# ------------------------------------------------------------- versículos ---

def verse_of(p, doc_lang: str):
    """Texto de un <p class="verset">, descartando la parte latina.

    En las ediciones bilingües (Scío, Crampon, Fillion, Kozłowski, Martini,
    Allioli) el texto base va seguido de un `span.texte-latin` con la Vulgata:
    se descarta.  También se descartan los `span[lang="la"]` sueltos (notas
    editoriales latinas dentro del versículo).  En la edición latina
    (doc_lang == "la") no se filtra nada.
    """
    vid = p.get("id") or ""
    m = re.fullmatch(r"v(\d+)", vid)
    vnum = int(m.group(1)) if m else None
    parts: list[str] = []

    def add(text: str) -> None:
        if text:
            parts.append(text)

    def walk(node) -> None:
        tag = local(node.tag)
        cls = (node.get("class") or "").split()
        lang = (node.get("lang") or "").lower()
        if tag == "span" and "no" in cls:
            pass  # número de versículo
        elif tag == "sup" and "nn" in cls:
            # marca de nota al pie: se conserva como token para guardar su posición
            label = re.sub(r"\s+", " ", "".join(node.itertext())).strip()
            add(f"\x00{label}\x00")
        elif tag == "br":
            add("\n")
        elif "texte-latin" in cls:
            pass  # columna latina paralela
        elif doc_lang != "la" and lang.startswith("la"):
            pass  # latín suelto dentro de un texto vernáculo
        else:
            if node.text:
                add(node.text)
            for ch in node:
                walk(ch)
                if ch.tail:
                    add(ch.tail)

    if p.text:
        add(p.text)
    for ch in p:
        walk(ch)
        if ch.tail:
            add(ch.tail)

    text = "".join(parts)
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r" *\n *", "\n", text).strip()
    # separar las marcas de nota (\x00N\x00) y calcular su offset en el texto final
    segments = re.split(r"\x00([^\x00]*)\x00", text)
    clean_parts: list[str] = []
    marks: list[dict] = []
    offset = 0
    for idx, seg in enumerate(segments):
        if idx % 2 == 0:
            clean_parts.append(seg)
            offset += len(seg)
        else:
            marks.append({"n": seg, "i": offset})
    text = "".join(clean_parts)
    return vnum, text, marks


# ------------------------------------------------------------------ notas ---

def notes_of(aside, cur_book: str, cur_ch: int):
    """Extrae una o varias notas de un <aside class="commentaires">."""
    notes = []
    paragraphs = [c for c in aside if local(c.tag) == "p"]
    if not paragraphs:
        h = sanitize(aside, NOTE_TAGS, cur_book, cur_ch)
        if h:
            notes.append({"html": h})
        return notes

    groups: list[dict] = []
    for p in paragraphs:
        num = None
        first = p[0] if len(p) else None
        if (
            first is not None
            and local(first.tag) == "sup"
            and "nn" in (first.get("class") or "").split()
        ):
            num = re.sub(r"\s+", " ", "".join(first.itertext())).strip() or None
        src = None
        # el rótulo de autor puede estar en un <span> del propio <p> o anidado
        parent = {child: node for node in p.iter() for child in node}
        for node in p.iter():
            if node is p or local(node.tag) != "span":
                continue
            cls = (node.get("class") or "").split()
            if any(c in SOURCE_CLASSES for c in cls):
                label = re.sub(r"\s+", " ", "".join(node.itertext())).strip().rstrip(".").strip()
                if label:
                    src = label
                    holder = parent.get(node)
                    if holder is not None:
                        holder.remove(node)
                break
        if num is not None or src is not None:
            groups.append({"src": src, "n": num, "ps": [p]})
        elif groups and groups[-1]["src"] is None and groups[-1]["n"] is None:
            groups[-1]["ps"].append(p)
        else:
            groups.append({"src": None, "n": None, "ps": [p]})

    for group in groups:
        h = " ".join(sanitize(p, NOTE_TAGS, cur_book, cur_ch) for p in group["ps"])
        h = re.sub(r"\s+", " ", h).strip()
        if not h:
            continue
        note: dict = {}
        if group["src"]:
            note["src"] = group["src"]
        if group["n"]:
            note["n"] = group["n"]
        note["html"] = h
        notes.append(note)
    return notes


# ------------------------------------------------------------- capítulos ----

def parse_chapter(z: zipfile.ZipFile, name: str, lang: str, book: str, ch: int):
    body = parse_xhtml(z.read(name).decode("utf-8", "replace"))
    chapter = {"ch": ch, "verses": []}
    latin_only: list[int] = []
    pending_headings: list[str] = []
    stray: list[str] = []

    for el in list(body):
        tag = local(el.tag)
        cls = (el.get("class") or "").split()
        if tag == "h2" and "chapitre" in cls:
            chapter["title"] = re.sub(r"\s+", " ", "".join(el.itertext())).strip()
        elif tag == "p" and "argument" in cls:
            arg = re.sub(r"\s+", " ", "".join(el.itertext())).strip()
            chapter["arg"] = (chapter.get("arg", "") + " " + arg).strip()
        elif tag == "p" and "verset" in cls:
            vnum, text, marks = verse_of(el, lang)
            if vnum is None:
                continue
            if not text:
                # versículo sólo en latín (p.ej. Crampon): se omite
                latin_only.append(vnum)
                continue
            verse: dict = {"v": vnum, "t": text}
            if marks:
                verse["marks"] = marks
            if pending_headings:
                verse["h"] = pending_headings
                pending_headings = []
            if stray:
                verse["p"] = stray
                stray = []
            chapter["verses"].append(verse)
        elif tag == "aside" and "commentaires" in cls:
            notes = notes_of(el, book, ch)
            if not notes:
                continue
            if chapter["verses"]:
                target = chapter["verses"][-1]
                target.setdefault("notes", []).extend(notes)
            else:
                chapter.setdefault("notes", []).extend(notes)
        elif tag in ("figure",):
            continue  # imágenes fuera
        elif tag == "p" and "pagination-epub" in cls:
            continue
        elif tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            txt = re.sub(r"\s+", " ", "".join(el.itertext())).strip()
            if txt:
                pending_headings.append(txt)
        else:
            h = sanitize(el, NOTE_TAGS, book, ch)
            if re.sub(r"<[^>]+>", "", h).strip():
                stray.append(h)

    if pending_headings or stray:
        tail = ""
        if pending_headings:
            tail += "".join(f"<h4>{esc(t)}</h4>" for t in pending_headings)
        tail += "".join(stray)
        chapter["tail"] = tail

    if "title" not in chapter:
        chapter["title"] = f"{book} {ch}"
    return chapter, latin_only


def parse_intro(z: zipfile.ZipFile, name: str, book: str):
    body = parse_xhtml(z.read(name).decode("utf-8", "replace"))
    title = None
    skip: set[int] = set()
    for el in body.iter():
        if local(el.tag) == "h1" and title is None:
            title = re.sub(r"\s+", " ", "".join(el.itertext())).strip()
            skip.add(id(el))
            break
    parts: list[str] = []
    for el in list(body):
        if id(el) in skip:
            continue
        cls = (el.get("class") or "").split()
        if local(el.tag) == "ul" and "mini-toc" in cls:
            continue
        h = sanitize(el, INTRO_TAGS, book, 0, skip=skip)
        if re.sub(r"<[^>]+>", "", h).strip():
            parts.append(h)
    return title, "".join(parts)


# ---------------------------------------------------------------- edición ---

def edition_files(z: zipfile.ZipFile):
    """-> {book: {'chapters': [n...], 'intro': name|None}}"""
    books: dict[str, dict] = {}
    for n in z.namelist():
        m = re.match(r".*/([a-z0-9]+)-(\d+)\.xhtml$", n)
        if not m:
            continue
        book, num = m.group(1), int(m.group(2))
        entry = books.setdefault(book, {"chapters": [], "intro": None})
        if num == 0:
            entry["intro"] = n
        else:
            entry["chapters"].append(num)
    for b in books.values():
        b["chapters"].sort()
    return books


def build_edition(epub_path: Path, lang: str, edition: str):
    z = zipfile.ZipFile(epub_path)
    files = edition_files(z)
    by_name = {n.rsplit("/", 1)[-1]: n for n in z.namelist() if n.endswith(".xhtml")}
    out_dir = OUT / lang / edition
    out_dir.mkdir(parents=True, exist_ok=True)

    present = sorted(files)
    extra = sorted(set(present) & EXTRA_BOOKS)
    books = sorted(set(present) - EXTRA_BOOKS)

    info = {"books": books, "extra": extra, "titles": {}, "shorts": {}, "verse_sets": {},
            "chapters": {}, "intro_titles": {}, "latin_only": []}

    for book in present:
        chapters = []
        intro_title = None
        intro_html = None
        if files[book]["intro"]:
            intro_title, intro_html = parse_intro(z, files[book]["intro"], book)
        for ch in files[book]["chapters"]:
            chapter, latin_only = parse_chapter(z, by_name[f"{book}-{ch}.xhtml"], lang, book, ch)
            chapters.append(chapter)
            info["verse_sets"][f"{book}-{ch}"] = [v["v"] for v in chapter["verses"]]
            for vnum in latin_only:
                info["latin_only"].append(f"{book}:{ch}:{vnum}")
        payload: dict = {
            "book": book,
            "lang": lang,
            "edition": edition,
        }
        if intro_title:
            payload["name"] = intro_title
            info["intro_titles"][book] = intro_title
        if intro_html:
            payload["intro"] = intro_html
        payload["chapters"] = chapters
        write_json(out_dir / f"{book}.json", payload)
        info["chapters"][book] = len(chapters)
        info["titles"][book] = intro_title
        # nombre corto: el título de capítulo es "<nombre corto><número>" ("II Macabeos1")
        if chapters:
            short = re.sub(r"\s*\d+\s*$", "", chapters[0].get("title") or "").strip()
            if short:
                info["shorts"][book] = short
    return info


def write_json(path: Path, obj) -> int:
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    path.write_bytes(data)
    return len(data)


# -------------------------------------------------------------------- plan --

def parse_range(cell: str):
    cell = cell.strip()
    if not cell:
        return []
    m = re.match(r"^((?:\d+\s*)?[A-Za-zÁÉÍÓÚáéíóúÑñ]+)\s*(.*)$", cell)
    if not m:
        raise ValueError(f"referencia no reconocida: {cell!r}")
    alias, rest = m.group(1).strip(), m.group(2).strip()
    key = alias.replace(" ", "")
    if key not in ALIASES_NORM:
        raise ValueError(f"abreviatura desconocida: {alias!r} en {cell!r}")
    book = ALIASES_NORM[key]
    if not rest:
        return [{"book": book, "from": {"ch": 1}, "to": {"ch": 1}}]
    m = re.match(r"^(\d+):(\d+)-(\d+)$", rest)
    if m:
        ch, v1, v2 = map(int, m.groups())
        return [{"book": book, "from": {"ch": ch, "v": v1}, "to": {"ch": ch, "v": v2}}]
    m = re.match(r"^(\d+)-(\d+)$", rest)
    if m:
        a, b = map(int, m.groups())
        return [{"book": book, "from": {"ch": a}, "to": {"ch": b}}]
    m = re.match(r"^(\d+)$", rest)
    if m:
        ch = int(m.group(1))
        return [{"book": book, "from": {"ch": ch}, "to": {"ch": ch}}]
    raise ValueError(f"rango no reconocido: {cell!r}")


def build_plan(canon_books: dict):
    days = []
    warnings: list[dict] = []
    with PLAN_CSV.open(encoding="utf-8") as fh:
        for n, row in enumerate(csv.DictReader(fh), start=1):
            day: dict = {"n": n, "date": row["Date"].strip(), "raw": {}}
            for key, col in (("ot", "OT"), ("psalms_wisdom", "Psalms_Wisdom"), ("nt", "NT")):
                cell_raw = row[col].strip()
                day["raw"][key] = cell_raw
                refs = []
                for cell in re.split(r"[,;]", cell_raw):
                    refs.extend(parse_range(cell))
                for ref in refs:
                    maxch = canon_books.get(ref["book"], {}).get("chapters")
                    if maxch and ref["to"]["ch"] > maxch:
                        warnings.append({
                            "date": day["date"], "book": ref["book"],
                            "raw": cell_raw, "asked": ref["to"]["ch"],
                            "clampedTo": maxch,
                            "reason": "capítulo inexistente en la Vulgata",
                        })
                        ref["to"] = {"ch": maxch}
                    if maxch and ref["from"]["ch"] > maxch:
                        ref["from"] = {"ch": maxch}
                day[key] = refs
            days.append(day)
    return {"version": 2, "source": "data/reading-plan.csv",
            "days": days, "warnings": warnings}


# -------------------------------------------------------------------- main --

def main() -> int:
    manifest = json.loads(MANIFEST.read_text())
    mf = {(m["lang"], Path(m["file"]).stem): m for m in manifest}

    canon_books: dict[str, dict] = {}
    canon_order: list[str] = []
    canon_aliases: dict[str, str] = {v: k for k, v in ALIASES.items()}
    index = {"languages": {}, "editions": []}
    edition_infos = {}

    for epub_path in sorted(EPUBS.glob("*/*.epub")):
        lang = epub_path.parent.name
        edition = epub_path.stem
        meta_in = mf.get((lang, edition), {})
        print(f"* {lang}/{edition} …", flush=True)
        info = build_edition(epub_path, lang, edition)
        edition_infos[(lang, edition)] = {
            "info": info, "meta": meta_in,
        }
        # canon: orden y capítulos a partir de la primera edición que veamos
        if not canon_order:
            # orden desde nav.xhtml si existe
            z = zipfile.ZipFile(epub_path)
            nav = next((n for n in z.namelist() if n.endswith("/nav.xhtml")), None)
            order = []
            if nav:
                bev = z.read(nav).decode("utf-8", "replace")
                for slug in re.findall(r'href="([a-z0-9]+)-0\.xhtml"', bev):
                    if slug not in order:
                        order.append(slug)
            for b in info["books"]:
                if b not in order:
                    order.append(b)
            canon_order = [b for b in order if b not in EXTRA_BOOKS]
            canon_books = {
                b: {"chapters": info["chapters"][b], "aliases": [], "names": {}, "short": {}}
                for b in canon_order
            }
    # libros extra (3esr/4esr/orman): presentes sólo en algunas ediciones
    all_extra = sorted({b for pack in edition_infos.values()
                        for b in pack["info"]["extra"]})
    index["extras"] = {}
    for b in all_extra:
        entry = {"chapters": 0, "in": []}
        for (lang, edition), pack in sorted(edition_infos.items()):
            if b in pack["info"]["extra"]:
                entry["in"].append(f"{lang}/{edition}")
                entry["chapters"] = max(entry["chapters"], pack["info"]["chapters"].get(b) or 0)
        index["extras"][b] = entry

    # nombres por idioma + metadatos por edición
    for (lang, edition), pack in sorted(edition_infos.items()):
        info, meta = pack["info"], pack["meta"]
        ref = LANG_REF.get(lang)
        ref_key = (lang, ref)
        ref_sets = edition_infos.get(ref_key, {}).get("info", {}).get("verse_sets", {})

        verse_count = 0
        note_count = 0
        note_word_count = 0
        extra_verse_count = 0
        for book in info["books"] + info["extra"]:
            doc = json.loads((OUT / lang / edition / f"{book}.json").read_text())
            for ch in doc["chapters"]:
                for n in ch.get("notes", []):
                    note_count += 1
                    note_word_count += note_words(n.get("html", ""))
                for v in ch["verses"]:
                    for n in v.get("notes", []):
                        note_count += 1
                        note_word_count += note_words(n.get("html", ""))
                    if book in EXTRA_BOOKS:
                        extra_verse_count += 1
                    else:
                        verse_count += 1

        diffs = {}
        if ref and ref != edition:
            for key, verses in info["verse_sets"].items():
                other = ref_sets.get(key)
                if other is not None and other != verses:
                    diffs[key] = {
                        "ref": ref,
                        "extra": [v for v in verses if v not in other],
                        "missing": [v for v in other if v not in verses],
                    }

        meta_out = {
            "lang": lang,
            "langName": LANG_NAMES.get(lang, lang),
            "edition": edition,
            "title": meta.get("title"),
            "creator": meta.get("creator"),
            "date": meta.get("date"),
            "source": f"https://scriptura.fsspx.org/epub/{edition}.epub",
            "sha256": meta.get("sha256"),
            "books": info["books"],
            "missingBooks": sorted(set(canon_order) - set(info["books"])),
            "extraBooks": info["extra"],
            "verses": verse_count,
            "extraVerses": extra_verse_count,
            "notes": note_count,
            "noteWords": note_word_count,
            "chapters": info["chapters"],
            "names": {b: info["titles"].get(b) for b in info["books"]},
            "versificationDiffs": diffs,
            "latinOnlyVerses": info["latin_only"],
        }
        write_json(OUT / lang / edition / "meta.json", meta_out)
        index["editions"].append({
            "id": edition, "lang": lang,
            "title": meta.get("title"), "creator": meta.get("creator"),
            "date": meta.get("date"),
            "books": len(info["books"]), "verses": verse_count,
            "notes": note_count, "noteWords": note_word_count,
        })
        # nombres de libros por idioma (primera edición de cada idioma)
        for b in info["books"]:
            nm = info["titles"].get(b)
            if nm and b in canon_books and not canon_books[b]["names"].get(lang):
                canon_books[b]["names"][lang] = nm
            sh = info["shorts"].get(b)
            if sh and b in canon_books and not canon_books[b]["short"].get(lang):
                canon_books[b]["short"][lang] = sh
        for b in canon_order:
            if not canon_books[b]["names"].get(lang):
                canon_books[b]["names"][lang] = canon_books[b]["names"].get(lang) or b
            if not canon_books[b]["short"].get(lang):
                canon_books[b]["short"][lang] = canon_books[b]["short"].get(lang) or canon_books[b]["names"][lang]
        index["languages"].setdefault(lang, {"name": LANG_NAMES.get(lang, lang), "editions": []})
        index["languages"][lang]["editions"].append(edition)

    # edición por defecto: la de notas más extensas (palabras por nota)
    for lang_entry in index["languages"].values():
        candidates = [e for e in index["editions"] if e["id"] in lang_entry["editions"]]
        if not candidates:
            continue
        best = max(
            candidates,
            key=lambda e: (
                e["noteWords"] / e["notes"] if e["notes"] else 0.0,
                e["notes"],
                e["id"],
            ),
        )
        lang_entry["defaultEdition"] = best["id"]

    # alias y orden en canon
    for b in canon_order:
        if b in canon_aliases:
            canon_books[b]["aliases"] = [canon_aliases[b]]
        canon_books[b]["order"] = canon_order.index(b) + 1

    canon = {"books": canon_books, "order": canon_order, "aliases": ALIASES}
    write_json(OUT / "canon.json", canon)
    write_json(OUT / "index.json", index)

    plan = build_plan(canon_books)
    write_json(OUT / "plan.json", plan)

    # validación del plan contra el canon
    missing = []
    for day in plan["days"]:
        for key in ("ot", "psalms_wisdom", "nt"):
            for ref in day[key]:
                b = ref["book"]
                if b not in canon_books:
                    missing.append((day["date"], b, "libro"))
                    continue
                if ref["to"]["ch"] > canon_books[b]["chapters"]:
                    missing.append((day["date"], b, f"cap {ref['to']['ch']}"))
    print(f"\nplan: {len(plan['days'])} días, refs: {sum(len(d[k]) for d in plan['days'] for k in ('ot','psalms_wisdom','nt'))}, errores: {len(missing)}, avisos: {len(plan['warnings'])}")
    if missing:
        print("  ", missing[:10])
    print(f"libros en canon: {len(canon_order)} | extras: {list(index.get('extras', {}))}")
    return 0



if __name__ == "__main__":
    sys.exit(main())
