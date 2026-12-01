#!/usr/bin/env python3
"""Build the bundled current-edition RAO content pack from the PCA source.

The Rules of Assembly Operations are deliberately a *supplementary* pack: they
are included for study, but are not represented as part of the PCA Constitution.
The pack records the revision cutoff given on the official source page.
"""

from __future__ import annotations

import html
import json
import re
import subprocess
from pathlib import Path

from lxml import html as lxml_html

SOURCE = "https://www.pcaac.org/book-of-church-order/rules-of-assembly-operations/"
HERE = Path(__file__).resolve().parent
OUT = HERE / "content" / "rao.js"
# Official 2026 English BCO PDF, p. 261. The web edition can omit this front matter.
PREFATORY_STATEMENT_2026 = (
    "In keeping with the concept that the Bylaws are designed for the conduct "
    "of Presbyterian Church in America (A Corporation) in regard to civil matters, "
    "the Rules of Assembly Operations (RAO) is designed to serve the General Assembly "
    "itself as an ecclesiastical organization. Therefore, care should be taken that "
    "these Rules contain only that which is essential for the biblical and efficient "
    "operation of the General Assembly ecclesiastically."
)


def fetch() -> str:
    result = subprocess.run(
        ["curl", "-fsSL", "-A", "pca-constitution-reader/1.0", SOURCE],
        check=True,
        capture_output=True,
    )
    return result.stdout.decode("utf-8")


def text(element) -> str:
    return re.sub(r"\s+", " ", element.text_content()).strip()


def heading_title_case(heading: str) -> str:
    words = heading.split()
    minor_words = {"a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "out", "the", "to", "with"}
    acronyms = {"BCO", "NAPARC", "OMSJC", "PCA", "RAO", "SJC"}
    for index, word in enumerate(words):
        bare = word.strip("().,;:")
        if bare.upper() in acronyms:
            words[index] = word.replace(bare, bare.upper())
        elif index == 1 and words[0] == "Article" and re.fullmatch(r"[IVXLCDM]+", bare):
            continue
        elif word[0].isdigit():
            continue
        elif 0 < index < len(words) - 1 and word.lower() in minor_words and not words[index - 1].endswith("."):
            words[index] = word.lower()
        else:
            words[index] = word.capitalize()
    return " ".join(words)


def block(element) -> list[str]:
    value = text(element)
    indent = 0
    style = element.get("style", "")
    match = re.search(r"padding-left:\s*(\d+)px", style)
    if match:
        indent = min(4, max(0, int(match.group(1)) // 40))
    marker = re.match(r"(?P<marker>(?:[a-z]\.|\(?\d+\)|\d+\.))\s+(?P<body>.+)", value, re.I)
    if marker and indent:
        return ["i", indent, marker.group("marker"), marker.group("body")]
    return ["p", indent, value]


def build(source: str) -> dict:
    root = lxml_html.fromstring(source)
    edition = next(text(h) for h in root.xpath('//h3') if text(h).startswith("With revisions adopted through"))
    chapters: dict[str, dict] = {}
    order: list[str] = []

    for container in root.xpath('//*[starts-with(@id, "RAO_")]'):
        article = container.get("id", "").removeprefix("RAO_")
        if not article.isdigit():
            continue
        heading = container.xpath('.//h4[1]')
        title = text(heading[0]) if heading else f"Article {article}"
        if article == "20" and not title.upper().startswith("ARTICLE XX"):
            title = f"Article XX. {title}"
        sections: list[dict] = []
        current: dict | None = None
        prose: list[list[str]] = []
        for paragraph in container.xpath('.//p'):
            value = text(paragraph)
            if not value:
                continue
            match = re.match(rf"{article}-(\d+)[.]?\s*(.*)", value)
            if match:
                current = {"ref": f"{article}-{int(match.group(1))}", "blocks": [["p", 0, match.group(2)]]}
                sections.append(current)
                continue
            item = block(paragraph)
            if current is None:
                prose.append(item)
            else:
                current["blocks"].append(item)
        # Articles themselves are sometimes cited (e.g. "RAO 20").  They remain
        # addressable without duplicating every numbered provision in the reading view.
        article_intro = {"ref": article, "prose": True}
        if prose:
            article_intro["blocks"] = prose
        else:
            article_intro["body"] = ""
        sections.insert(0, article_intro)
        chapters[article] = {"title": heading_title_case(title), "sections": sections}
        order.append(article)

    assert order == [str(n) for n in range(1, 21)], f"expected RAO articles 1–20, got {order}"
    assert any(s["ref"] == "16-3" for s in chapters["16"]["sections"]), "RAO 16-3 missing"
    preface = root.xpath(
        "//*[self::h2 or self::h3 or self::h4 or self::h5 or self::p]"
        "[translate(normalize-space(), 'abcdefghijklmnopqrstuvwxyz', "
        "'ABCDEFGHIJKLMNOPQRSTUVWXYZ') = 'PREFATORY STATEMENT']/following-sibling::*[1][self::p]"
    )
    if preface:
        statement = html.escape(text(preface[0]), quote=False)
    elif edition.endswith("(2026)"):
        statement = PREFATORY_STATEMENT_2026
    else:
        raise ValueError("Check the current PCA edition for the RAO Prefatory Statement")
    chapters = {
        "preface": {"title": "Prefatory Statement", "sections": [
            {"ref": "Prefatory Statement", "prose": True, "blocks": [["p", 0, statement]]}
        ]},
        **chapters,
    }
    return {
        "format": "pca-constitution-pack",
        "version": 1,
        "kind": "book",
        "label": "Rules of Assembly Operations (RAO)",
        "notice": f"Official PCA source: {SOURCE}",
        "component": {
            "key": "rao",
            "abbr": "RAO",
            "name": "Rules of Assembly Operations",
            "division": "supplemental",
            "icon": "scroll",
            "nonConstitutional": True,
            "tag": "Rules for the ecclesiastical operation of the General Assembly — not part of the PCA Constitution.",
            "lede": "The current Rules of Assembly Operations, governing the ecclesiastical work of the General Assembly.",
            "meta": f"20 articles · {edition} · supplementary PCA material",
        },
        "order": ["preface", *order],
        "chapters": chapters,
    }


def main() -> None:
    pack = build(fetch())
    OUT.write_text(
        "/* Generated by build_rao.py from the PCA's official RAO page. */\n"
        "window.BUNDLED_PACKS = window.BUNDLED_PACKS || [];\n"
        f"window.BUNDLED_PACKS.push({json.dumps(pack, ensure_ascii=False, indent=2)});\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT}: {sum(len(c['sections']) for c in pack['chapters'].values())} citeable entries")


if __name__ == "__main__":
    main()
