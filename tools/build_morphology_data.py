#!/usr/bin/env python3
"""Fetch pinned, CC BY 4.0 morphology sources and build the app's compact data files.

The source files and revisions are pinned below. This script intentionally keeps
source IDs, bibliographic locations, verification statuses, and attribution
metadata with the derived files.
"""

from __future__ import annotations

import base64
import json
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "mobile" / "src" / "core" / "data"
USER_AGENT = "miyaar-morphology-data-builder/1.0"

AR_CONJUGATION = {
    "repo": "forzagreen/ar-conjugation",
    "path": "data/json/verbs.json",
    "ref": "b9f648cac5ff871a39dea6c68ca7060831fb1a66",
    "blob_sha": "ad8a5c409ce3b33a96af2a56daa1aa8f354a4919",
}
OPENARABEE = {
    "repo": "OpenArabee/openarabee-core",
    "path": "reference/abwab.bina-35.json",
    "ref": "249cb3cf390693d114e45aa2895c1033f1a1580f",
    "blob_sha": "c18e04ef248fece135dbe8ae0c9310ce2329bdce",
}

ARABIC_WEAK_OR_HAMZA = set("اويىءأإآؤئٱ")


def fetch_pinned_json(source: dict[str, str]) -> Any:
    url = (
        f"https://api.github.com/repos/{source['repo']}/contents/"
        f"{source['path']}?ref={source['ref']}"
    )
    request = urllib.request.Request(
        url,
        headers={"Accept": "application/vnd.github+json", "User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        envelope = json.load(response)
    if envelope.get("sha") != source["blob_sha"]:
        raise RuntimeError(
            f"Pinned blob changed for {source['repo']}:{source['path']}: "
            f"expected {source['blob_sha']}, got {envelope.get('sha')}"
        )
    if envelope.get("encoding") != "base64":
        raise RuntimeError(f"Unexpected GitHub API encoding: {envelope.get('encoding')}")
    raw = base64.b64decode(envelope["content"])
    return json.loads(raw.decode("utf-8"))


def compact_paradigm(record: dict[str, Any]) -> dict[str, Any]:
    """Retain conjugation cells, derived nouns, labels, and per-entry provenance."""
    fields = (
        "id",
        "lemma",
        "root",
        "wazn",
        "form",
        "vowels",
        "flags",
        "classification",
        "source",
        "conjugation",
        "derived",
    )
    compact = {key: record[key] for key in fields if key in record}
    compact["recordType"] = "abstract-template" if record.get("root") == "فعل" else "lexical-paradigm"
    return compact


def count_surface_forms(paradigms: list[dict[str, Any]]) -> tuple[int, int]:
    total = 0
    unique: set[str] = set()
    for paradigm in paradigms:
        for cell in (paradigm.get("conjugation") or {}).values():
            if not isinstance(cell, dict):
                continue
            for value in cell.values():
                values = value if isinstance(value, list) else [value]
                for surface in values:
                    if isinstance(surface, str) and surface:
                        total += 1
                        unique.add(surface)
        derived = paradigm.get("derived") or {}
        for field in ("masdar", "active_participle", "passive_participle"):
            values = derived.get(field)
            if values is None:
                continue
            values = values if isinstance(values, list) else [values]
            for surface in values:
                if isinstance(surface, str) and surface:
                    total += 1
                    unique.add(surface)
    return total, len(unique)


def is_sound_triliteral_root(root: str) -> bool:
    letters = list(root)
    return (
        len(letters) == 3
        and not any(letter in ARABIC_WEAK_OR_HAMZA for letter in letters)
        and letters[1] != letters[2]
    )


def compact_pattern(record: dict[str, Any], form_label: str) -> dict[str, Any]:
    past = record["wazn"]["past"]
    imperfect = record["wazn"]["imperfect"]
    for name, value in (("past", past), ("imperfect", imperfect)):
        if value.get("status") != "source-verified":
            raise RuntimeError(f"Refusing non-verified template: {record['id']} {name}")

    past_sources = past.get("src", [])
    imperfect_sources = imperfect.get("src", [])
    source_locations = sorted(
        {
            source["loc"]
            for source in [*past_sources, *imperfect_sources]
            if source.get("id") == "bina" and source.get("loc")
        }
    )
    checks = [
        check
        for value in (past, imperfect)
        for check in value.get("checks", [])
    ]
    return {
        "id": record["id"],
        "number": record["number"],
        "formLabel": form_label,
        "group": record["group"],
        "rootArity": 3,
        "past": past["value"],
        "imperfect": imperfect["value"],
        "examplePast": record["mawzun"]["past"]["value"],
        "exampleImperfect": record["mawzun"]["imperfect"]["value"],
        "status": "source-verified",
        "sourceLocations": source_locations,
        "checks": checks,
    }


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    conjugation_source = fetch_pinned_json(AR_CONJUGATION)
    if not isinstance(conjugation_source, list) or len(conjugation_source) != 495:
        raise RuntimeError("Unexpected ar-conjugation paradigm count")
    paradigms = [compact_paradigm(record) for record in conjugation_source]
    lexical = [record for record in paradigms if record["recordType"] == "lexical-paradigm"]
    abstract = [record for record in paradigms if record["recordType"] == "abstract-template"]
    form_count, unique_form_count = count_surface_forms(paradigms)
    lexical_form_count, lexical_unique_form_count = count_surface_forms(lexical)
    abstract_form_count, abstract_unique_form_count = count_surface_forms(abstract)

    openarabee_source = fetch_pinned_json(OPENARABEE)
    patterns_by_id = {record["id"]: record for record in openarabee_source["abwab"]}
    form_labels = {
        1: "I",
        2: "I",
        3: "I",
        4: "I",
        5: "I",
        6: "I",
        7: "IV",
        8: "II",
        9: "III",
        10: "VII",
        11: "VIII",
        12: "IX",
        13: "V",
        14: "VI",
        15: "X",
        16: "XII",
        17: "XIII",
        18: "XI",
    }
    patterns = [
        compact_pattern(patterns_by_id[f"bina-{number:02d}"], form_labels[number])
        for number in range(1, 19)
    ]

    roots = sorted({record["root"] for record in lexical})
    sound_roots = sorted({root for root in roots if is_sound_triliteral_root(root)})
    stats = {
        "paradigmCount": len(paradigms),
        "lexicalParadigmCount": len(lexical),
        "abstractTemplateCount": len(paradigms) - len(lexical),
        "distinctLexicalRootCount": len(roots),
        "soundTriliteralRootCount": len(sound_roots),
        "expandedSurfaceAndDerivedFormCount": form_count,
        "uniqueExpandedSurfaceAndDerivedFormCount": unique_form_count,
        "runtimeLexicalIndexSurfaceEntryCount": lexical_form_count,
        "runtimeLexicalIndexUniqueSurfaceCount": lexical_unique_form_count,
        "abstractTemplateSurfaceEntryCount": abstract_form_count,
        "abstractTemplateUniqueSurfaceCount": abstract_unique_form_count,
        "derivationTemplateCount": len(patterns),
    }
    if stats["lexicalParadigmCount"] != 482 or stats["distinctLexicalRootCount"] != 387:
        raise RuntimeError(f"Unexpected filtered ar-conjugation counts: {stats}")
    if len(patterns) != 18 or any(pattern["status"] != "source-verified" for pattern in patterns):
        raise RuntimeError("Unexpected OpenArabee template count or status")

    manifest = {
        "schemaVersion": 1,
        "snapshotDate": "2026-11-27",
        "sources": {
            "arConjugation": {
                **AR_CONJUGATION,
                "url": "https://github.com/forzagreen/ar-conjugation",
                "license": "CC BY 4.0",
                "attribution": (
                    "Wael Tellat (2026), ar-conjugation: Arabic verb conjugation tables. "
                    "Source reference: Antoine El-Dahdah, A Dictionary of Arabic Verb "
                    "Conjugation, 6th ed. (2007)."
                ),
                "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
            },
            "openArabee": {
                **OPENARABEE,
                "url": "https://github.com/OpenArabee/openarabee-core",
                "license": "CC BY 4.0 (data; LICENSE-DATA)",
                "attribution": (
                    "OpenArabee contributors, reference/abwab.bina-35.json; "
                    "Matn Bināʾ al-afʿāl (متن بناء الأفعال), pp. 557–568 of the 1369 AH / 1949 CE reprint."
                ),
                "licenseUrl": "https://github.com/OpenArabee/openarabee-core/blob/main/LICENSE-DATA",
            },
        },
        "counts": stats,
        "transformations": [
            "Retained the source paradigm IDs, root/pattern labels, conjugation cells, derived nouns, and source-page provenance.",
            "Marked the 13 records with root فعل as abstract templates; they are excluded from lexical lookup and user-imported training examples.",
            "Expanded alternative string cells into separate lookup entries at runtime; the original cells remain intact in the bundled data.",
            "Retained only OpenArabee bina-01..bina-18 for runtime rules; both past and imperfect templates are source-verified. Draft semantic notes and the remaining 17 patterns are not imported as rules.",
            "Generated data files are adaptations. Changes from source are recorded here and in docs/MORPHOLOGY_DATA_AR.md.",
        ],
    }

    write_json(OUT / "arConjugation.json", {"paradigms": paradigms})
    write_json(OUT / "openArabeeTriliteralPatterns.json", {"patterns": patterns})
    write_json(OUT / "morphologyDataManifest.json", manifest)
    print(json.dumps({"output": str(OUT), **stats}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
