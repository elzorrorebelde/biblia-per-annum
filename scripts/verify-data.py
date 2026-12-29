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

"""Comprueba la salida de scripts/build-data.py y reporta métricas."""
from __future__ import annotations

import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "static" / "data"


def main() -> int:
    canon = json.loads((DATA / "canon.json").read_text())
    index = json.loads((DATA / "index.json").read_text())
    plan = json.loads((DATA / "plan.json").read_text())
    errors: list[str] = []
    warns: list[str] = []

    books = canon["order"]
    raw_total = gz_total = 0
    rows = []
    for ed in index["editions"]:
        lang, eid = ed["lang"], ed["id"]
        base = DATA / lang / eid
        meta = json.loads((base / "meta.json").read_text())
        raw = gz = 0
        verses = notes = headings = segs = 0
        bad_refs = 0
        extras = [b for b, ex in index.get("extras", {}).items()
                  if f"{lang}/{eid}" in ex.get("in", [])]
        for b in books + extras:
            p = base / f"{b}.json"
            if not p.exists():
                errors.append(f"{lang}/{eid}: falta {b}.json")
                continue
            blob = p.read_bytes()
            if b"<img" in blob or b"<figure" in blob:
                errors.append(f"{lang}/{eid}/{b}.json contiene imágenes")
            raw += len(blob)
            gz += len(gzip.compress(blob, 9))
            doc = json.loads(blob)
            for ch in doc["chapters"]:
                if b not in canon["books"]:
                    pass
                elif ch["ch"] > canon["books"][b]["chapters"]:
                    errors.append(f"{lang}/{eid}/{b}: capítulo {ch['ch']} fuera de rango")
                if not ch["verses"]:
                    errors.append(f"{lang}/{eid}/{b}: capítulo {ch['ch']} sin versículos")
                notes += len(ch.get("notes", []))
                for v in ch["verses"]:
                    if b in canon["books"]:
                        verses += 1
                    if not v.get("t"):
                        errors.append(f"{lang}/{eid}/{b}:{ch['ch']}:{v['v']} sin texto")
                    if "seg" in v:
                        segs += 1
                    if "h" in v:
                        headings += len(v["h"])
                    for n in v.get("notes", []):
                        notes += 1
                        if not n.get("html", "").strip():
                            errors.append(f"{lang}/{eid}/{b}:{ch['ch']}:{v['v']} nota vacía")
                        for ref in re.findall(r'data-ref="([^"]+)"', n["html"]):
                            parts = ref.split(":")
                            unknown = (parts[0] not in canon["books"]
                                       and parts[0] not in index.get("extras", {}))
                            over = (len(parts) > 1
                                    and parts[0] in canon["books"]
                                    and int(parts[1]) > canon["books"][parts[0]]["chapters"])
                            if unknown or over:
                                bad_refs += 1
        if bad_refs:
            warns.append(f"{lang}/{eid}: {bad_refs} data-ref fuera de rango")
        if verses != meta["verses"]:
            errors.append(f"{lang}/{eid}: meta.verses {meta['verses']} != {verses}")
        raw_total += raw
        gz_total += gz
        if notes != ed["notes"]:
            errors.append(f"{lang}/{eid}: index.notes {ed['notes']} != {notes}")
        rows.append((lang, eid, len(meta["books"]), verses, notes, segs, headings, raw, gz))
        if segs:
            errors.append(f"{lang}/{eid}: quedan {segs} versículos con seg")

    print(f"{'ed':14} {'lib':>4} {'vers':>6} {'notas':>6} {'seg':>5} {'head':>5} {'raw MB':>8} {'gz MB':>7}")
    for lang, eid, nb, v, n, sg, hd, raw, gz in rows:
        print(f"{lang+'/'+eid:14} {nb:4} {v:6} {n:6} {sg:5} {hd:5} {raw/1048576:8.1f} {gz/1048576:7.1f}")
    print(f"{'TOTAL':14} {'':4} {'':6} {'':6} {'':5} {'':5} {raw_total/1048576:8.1f} {gz_total/1048576:7.1f}")

    # edición por defecto por idioma: existe y es la de más palabras por nota
    print(f"\n{'idioma':8} {'defecto':14} {'notas':>6} {'pal/nota':>9}")
    for lang, info in sorted(index["languages"].items()):
        eds = [e for e in index["editions"] if e["lang"] == lang]
        if not eds:
            continue
        default = info.get("defaultEdition")
        if not default:
            errors.append(f"{lang}: falta defaultEdition")
            continue
        if default not in info["editions"]:
            errors.append(f"{lang}: defaultEdition {default} no está en editions")
            continue
        best = max(
            eds,
            key=lambda e: (e.get("noteWords", 0) / e["notes"] if e["notes"] else 0.0,
                           e["notes"], e["id"]),
        )
        if best["id"] != default:
            errors.append(f"{lang}: defaultEdition {default} != óptima {best['id']}")
        ed = next(e for e in eds if e["id"] == default)
        per_note = ed.get("noteWords", 0) / ed["notes"] if ed["notes"] else 0.0
        print(f"{lang:8} {default:14} {ed['notes']:6} {per_note:9.1f}")

    # numeración consecutiva de los días del año
    expected = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    days = plan["days"]
    if [d.get("n") for d in days] != list(range(1, len(days) + 1)):
        errors.append("plan: los días no están numerados 1..N de forma consecutiva")
    if len(days) != 365:
        errors.append(f"plan: {len(days)} días en vez de 365")
    langs_ok = all(d["date"].split()[0] in expected for d in days)
    month_seq = [expected.index(d["date"].split()[0]) for d in days]
    if month_seq != sorted(month_seq):
        errors.append("plan: las fechas no son cronológicas")
    day_seq = [int(d["date"].split()[1]) for d in days]
    if not langs_ok or day_seq[0] != 1 or day_seq[-1] != 31:
        errors.append("plan: fechas con formato inesperado")
    # plan: expansión de rangos y cobertura
    covered: set[tuple[str, int]] = set()
    refs = 0
    for day in plan["days"]:
        for key in ("ot", "psalms_wisdom", "nt"):
            for ref in day[key]:
                refs += 1
                b = ref["book"]
                if b not in canon["books"]:
                    errors.append(f"plan {day['date']}: libro desconocido {b}")
                    continue
                maxch = canon["books"][b]["chapters"]
                a, z = ref["from"]["ch"], min(ref["to"]["ch"], maxch)
                if a > maxch:
                    errors.append(f"plan {day['date']}: {b} cap {a} > {maxch}")
                for ch in range(a, z + 1):
                    covered.add((b, ch))
    total_chapters = sum(canon["books"][b]["chapters"] for b in books)
    print(f"\nplan: día 1 = {days[0]['date']} … día {days[-1]['n']} = {days[-1]['date']} · {refs} refs · {len(covered)}/{total_chapters} capítulos cubiertos ({len(covered)/total_chapters*100:.1f} %)")
    nocover = sorted(b for b in books if not any(x[0] == b for x in covered))
    print("libros sin ningún capítulo en el plan:", nocover or "ninguno")
    un = [(b, ch) for b in books for ch in range(1, canon["books"][b]["chapters"] + 1)
          if (b, ch) not in covered]
    print("capítulos no incluidos en el plan:", un)
    print("avisos del plan:", plan.get("warnings"))
    print("extras:", index.get("extras"))
    print("data-ref fuera de rango:" if warns else "data-ref: ok", warns or "")
    print("ERRORES:" if errors else "sin errores", errors[:10] or "")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
