# Content pack format

The Constitution Reader can import portable JSON **content packs**. Packs let the reader store notes, attach commentary to an existing corpus, add Minutes links to existing BCO citations, or add an entire paged document such as presbytery rules, bylaws, or supplementary PCA material.

This document describes the format currently consumed by the reader. The format identifier is:

```json
{
  "format": "pca-constitution-pack",
  "version": 1
}
```

The importer accepts version 1 `pca-constitution-pack` files and PCA BCO edition snapshots in the `pca-reader-bco-edition` format. Content packs remain the interchange format for notes, commentary, Minutes links, and custom books; BCO snapshots are converted into a local custom book during import.


A machine-checkable companion is available at [`schemas/content-pack-v1.schema.json`](../schemas/content-pack-v1.schema.json). For LLM or automated conversion workflows, use this document for semantic guidance and validate the resulting JSON against the schema. A compact canonical example is available at [`examples/book-pack.json`](../examples/book-pack.json).

## Common fields

All packs are JSON objects.

| Field | Required | Description |
| --- | --- | --- |
| `format` | yes | Must be `"pca-constitution-pack"`. |
| `version` | yes for v1 producers | Use `1`. |
| `kind` | yes | `"notes"`, `"commentary"`, `"minutes-links"`, or `"book"`. |
| `label` | recommended | Human-readable pack name. |
| `notice` | optional | Short status/source/copyright note shown in the pack manager for bundled packs. |

Unknown fields are currently ignored.

## Notes packs

Notes packs merge user-authored notes into the reader.

```json
{
  "format": "pca-constitution-pack",
  "version": 1,
  "kind": "notes",
  "label": "My notes",
  "entries": {
    "24-1": [
      {
        "who": "You",
        "when": "Sep 2026",
        "text": "Compare this provision with BCO 21."
      }
    ]
  }
}
```

### `entries`

`entries` is an object keyed by provision reference. Each value is an array of note objects.

The reader uses `text` as the note contents. `who` and `when` are display metadata and should be strings when supplied.

Import is non-destructive. Existing notes remain in place, and imported notes are de-duplicated by exact `text` value within each provision.

## Commentary packs

Commentary packs attach one or more paragraphs to provisions in an existing corpus.

```json
{
  "format": "pca-constitution-pack",
  "version": 1,
  "kind": "commentary",
  "label": "Example Commentary",
  "corpus": "bco",
  "entries": {
    "31-2": [
      "First paragraph of commentary.",
      "Second paragraph of commentary."
    ]
  }
}
```

| Field | Required | Description |
| --- | --- | --- |
| `label` | recommended | Commentary name. Defaults to `"Commentary"`. |
| `corpus` | optional | Component key to which the references belong. Defaults to `"bco"`. |
| `entries` | yes in practice | Object keyed by provision reference; each value is an array of commentary paragraphs or a structured object containing `paragraphs`, `blocks`, or `links`. |

Commentary paragraph strings can include basic HTML formatting such as `<em>`, `<sup>`, and `<a href="https://example.com/">`. The reader also accepts entity-escaped versions of these tags. Use `<div class="commentary-footnotes">` with a `<p>` per note to display a footnote block.

Use `blocks` when the source's paragraph and list structure should be preserved. A paragraph block is `["p", depth, text]`; a list-item block is `["i", depth, marker, text]`. Depth controls indentation from 0 to 4. `blocks` can stand alone; include `paragraphs` only when a plain-text fallback for older readers is useful. For example:

```json
"31-2": {
  "blocks": [
    ["p", 0, "The first proposition."],
    ["i", 0, "1st.", "The second proposition."]
  ]
}
```

A pack may also store a multi-question source section once and list the questions on which it should appear:

```json
{
  "questionRange": { "from": 100, "through": 107 },
  "questions": [100, 101, 102, 103, 104, 105, 106, 107],
  "title": "The Lord's Prayer",
  "pages": { "from": 158, "through": 168 },
  "blocks": [
    ["p", 0, "A source paragraph."],
    ["i", 1, "(1)", "A numbered list item."]
  ]
}
```

`id` is a stable section identifier. `parentId` points to the enclosing source section, or is `null` for a top-level section. `questionRange` records the range printed by the source; `questions` controls where the section appears. `pages` records printed-page provenance and does not determine relevance. In a question’s Commentary drawer, the closest matching sections appear first; parent sections are available under collapsed “Context in Hodge’s book.” This hierarchy does not alter the catechism text or its navigation groups.

`blocks` preserves paragraph and list structure inside a section. A paragraph tuple is `["p", depth, text]`; a list item tuple is `["i", depth, marker, text]`. Depth controls indentation. When supplied, the reader renders `blocks`; `paragraphs` is optional and can be retained as a text fallback for older readers.

Use `links` to add clickable external resources. Each link has a plain-text `label` and an HTTPS `url`, for example `{"links":[{"label":"Listen to the episode","url":"https://example.com/episode/"}]}`. Links may accompany paragraphs or blocks.

For chapter-level BCO commentary, key an entry by its chapter ID, such as `pref-1` or `44`. These entries appear beneath the chapter heading. Entries keyed by a provision such as `PP-1` or `31-2` appear in the provision's Commentary tab.

Re-importing a commentary pack with the same `label` replaces the prior pack of that name.

## Minutes-link packs

These optional packs add pinpoint links under existing rows in a BCO provision's **Citations** tab. They do not add records, rank them, or change their original links or dispositions. From **Import & notes**, import the [GA34 Overture 17 example](../examples/ga34-o17-minutes-links.json), then open Citations for BCO 21-4. Remove the pack in **Import & notes** to hide its links.

Use `kind: "minutes-links"`, a stable lowercase hyphenated `id`, a display `label`, and `entries` keyed by the exact `relationships[].id` from the [GA provision API](https://github.com/raymond-rishty/pca-ga/blob/main/docs/provision-catalogue-api.md). Do not key entries by a GA record ID alone, a title, or a URL. Each entry is an array of plain-text `label` and HTTPS `url` pairs. Use the printed page in the label and the PDF viewer's page number in the URL fragment. Re-importing the same pack ID replaces the pack; unmatched entries are not shown until a matching citation is available.

## Book packs

A book pack adds a complete paged corpus to the reader.

```json
{
  "format": "pca-constitution-pack",
  "version": 1,
  "kind": "book",
  "label": "Example Rules",
  "component": {
    "key": "example-rules",
    "abbr": "ER",
    "name": "Example Rules",
    "division": "local",
    "icon": "scroll",
    "tag": "Rules of the Example body.",
    "lede": "A short description for the landing page.",
    "meta": "12 chapters · adopted 2026"
  },
  "order": ["1", "2"],
  "chapters": {
    "1": {
      "title": "Organization",
      "sections": [
        {
          "ref": "1-1",
          "body": "The body shall meet annually."
        }
      ]
    },
    "2": {
      "title": "Officers",
      "sections": [
        {
          "ref": "2-1",
          "blocks": [
            ["p", 0, "The officers shall be:"],
            ["i", 1, "a.", "a Moderator"],
            ["i", 1, "b.", "a Clerk"]
          ]
        }
      ]
    }
  }
}
```

### `component`

`component.key` is the only book metadata field the importer currently hard-requires. A practical book pack should provide the rest of the display metadata as well.

| Field | Recommended | Description |
| --- | --- | --- |
| `key` | required | Stable, URL-safe identifier for the book. It becomes the hash-route prefix, e.g. `#example-rules/2`. Do not reuse a built-in key such as `bco`, `wcf`, `wlc`, or `wsc`. |
| `abbr` | yes | Short label used in navigation and citations. |
| `name` | yes | Full document name. |
| `division` | yes | Landing-page grouping. Supported values are `doctrinal`, `order`, `local`, and `supplemental`; unknown values fall back visually to the local grouping. |
| `icon` | optional | Named built-in icon, emoji/text glyph, or inline SVG. Named icons currently include `book`, `scroll`, `gavel`, `scales`, `church`, `building`, `people`, and `shield`. |
| `nonConstitutional` | optional | Boolean metadata used by supplementary material. |
| `tag` | optional | Short description shown on the home page. |
| `lede` | optional | Longer component introduction. |
| `meta` | optional | Compact edition/status line. |
| `editionYear` | optional | Numeric year of the edition, useful for filtering and display. |
| `amendmentsThrough` | optional | General Assembly amendment cutoff for the edition, such as `53rd General Assembly`. |
| `language` | optional | BCP 47 language tag for a translated BCO edition, such as `es` or `ko`. |
| `translationOf` | optional | Set to `bco` to mark a book pack as a BCO translation used by the main reader. |
| `parts` | optional | Localized BCO part labels keyed by `front`, `fog`, `rod`, `dow`, and `appx`. |
| `noticeLabel` | optional | Localized label for the pack's edition notice. |
| `vacatedText` | optional | Localized message for vacated chapters. |

### BCO translation packs

A bundled book pack can provide a translated BCO edition inside the existing `bco` routes. Set `component.translationOf` to `bco` and `component.language` to a language tag such as `es` or `ko`. The hamburger menu language selector lists English and the bundled translation languages, plus **Browser default**. An explicit choice is saved as `pcacon.bcoLanguage` in local storage and overrides the browser locale; choosing Browser default removes that override. In browser-default mode, the reader checks `navigator.languages` in order and uses the first supported language (including English); when none matches, it displays English. Language matching ignores the region (for example, `es-MX` matches `es`). Switching languages updates the current route's content, navigation, and search index without reloading.

Translation packs must use the same chapter order and IDs as the English BCO so bookmarks and shared `#bco/...` routes remain stable. The reader preserves English binding markers for the Directory for Worship while replacing the chapter text and clears English preface paragraphs to avoid mixing languages. Include the complete translated text for the intended edition; an older edition can legitimately omit later amendments. Standard book-pack `title`, `sections`, `body`, and `blocks` fields supply translated content. Optional `component.name`, `abbr`, `tag`, `lede`, `meta`, and `parts` fields localize the BCO landing page and part labels. Translation packs are consumed automatically and hidden from the optional pack importer.

The Spanish 2025 and Korean 2026 source packs are maintained in the companion `pca-reader-content-packs` repository and are prepared for distribution by the administrative committee. The bundles include the edition year; the Korean 2026 edition also records that it incorporates amendments through the 53rd General Assembly. From a checkout with that repository alongside the reader, run `python build_bco_language_packs.py` to generate the reader bundles under `content/translations/`. Commit the generated scripts when updating distributed editions so they are loaded before the reader app and included in its offline cache. The source notices are carried into the bundles; preserve them because they identify the edition and its review status.

The reader supplies `mode: "paged"` and `custom: true` internally; pack authors do not need to set them.

### `order` and `chapters`

`order` is an array of chapter IDs in display/navigation order. Every ID should have a matching key in `chapters`.

Each chapter has:

```json
{
  "title": "Chapter title",
  "sections": []
}
```

A section may use either a simple HTML-capable body string:

```json
{
  "ref": "3-2",
  "body": "Section text."
}
```

or structured blocks:

```json
{
  "ref": "3-2",
  "blocks": [
    ["p", 0, "Opening paragraph."],
    ["p", 1, "Indented paragraph."],
    ["i", 2, "a.", "Lettered item."]
  ]
}
```

Block tuples have these shapes:

- `["p", depth, text]` — paragraph.
- `["i", depth, marker, text]` — indented/list item.

`depth` is rendered as a nesting/indentation level. For a normal numbered section, if the first block is `["p", 0, ...]`, its text is rendered on the same lead paragraph as the section reference.

A section may also set `"prose": true` for unnumbered or essay-style material. Such sections are omitted from the chapter's section rail. A prose section may still carry a `ref`, which is useful when footnotes need an anchor.

### Optional book annotations

Book packs may include their own footnotes and bundled commentary:

```json
{
  "footnotes": {
    "2-1": [
      "Footnote text."
    ]
  },
  "commentary": {
    "2-1": [
      "Commentary paragraph."
    ]
  },
  "commentaryLabel": "Editor's Notes",
  "commentaryAttribution": "Notes supplied with this document."
}
```

`footnotes` and `commentary` are keyed by section reference. Values are arrays of strings.

## HTML and trust

Section bodies, block text, notes, commentary, and metadata are rendered by the reader as supplied in several places. Packs should therefore be treated as **trusted local content**, not as a safe interchange format for arbitrary untrusted input. Do not import packs from a source you do not trust.

## Persistence and replacement behavior

Imported notes, commentaries, Minutes-link packs, and books are stored in browser `localStorage`.

- Notes merge into existing notes.
- A commentary with the same `label` replaces that commentary pack.
- A Minutes-link pack with the same `id` replaces that pack.
- A book with the same `component.key` replaces that book pack.
- Removing a pack from the pack manager removes the locally stored copy; it does not alter a source JSON file.

## Importing historical BCO edition snapshots

The reader accepts version 1 `pca-reader-bco-edition` JSON snapshots directly. Choose a `bco-<year>.json` snapshot from the content-packs repository in **Import & notes**. The reader creates a local book for that edition, retaining its chapter order, provision references, wording, paragraph blocks, and Directory binding markers. Preface and other unnumbered paragraphs remain unnumbered prose. Vacated chapters display a notice. The generated book key is based on the edition year and snapshot label; importing the same snapshot again replaces that local book.

This conversion happens in the browser and does not rewrite the source snapshot or create a preview content-pack file. The snapshot remains the authority for its text and structure. The separate `*-preview.content-pack.json` files remain importable as ordinary book packs.

## Bundled packs

A pack distributed with the reader is ordinary v1 pack data pushed into `window.BUNDLED_PACKS`. For example:

```js
window.BUNDLED_PACKS = window.BUNDLED_PACKS || [];
window.BUNDLED_PACKS.push({ /* v1 pack object */ });
```

The bundled Rules of Assembly Operations pack in `content/rao.js` is the canonical in-repository example of a book pack. `content/ramsay.js` is the canonical bundled commentary example. Appendix H diagrams are built-in BCO appendix figures rather than a separate book pack.

## Minimal validation performed today

The current importer intentionally remains permissive:

- content packs: `format === "pca-constitution-pack"`; supported `kind` is `notes`, `commentary`, `minutes-links`, or `book`; Minutes-link packs validate version, IDs, entries, and HTTPS links; book packs require `component.key`;
- BCO edition snapshots: `format === "pca-reader-bco-edition"`, `version === 1`, an integer `edition`, a nonempty unique `order`, and an entry for each ordered chapter.

Neither import path performs full JSON Schema validation or validates provision-reference syntax. Content-pack imports do not verify that every `order` entry has a corresponding chapter; the BCO snapshot path checks that its ordered entries exist. Producers should follow their documented structure even where the current reader is more forgiving.


The schema is intentionally stricter than the importer: it requires the fields a well-formed producer should emit, constrains block tuple shapes and divisions, and disallows unknown fields within the documented v1 structures. Some cross-field invariants — especially that every `order` value names a key in `chapters` — are documented requirements that standard JSON Schema cannot conveniently enforce without additional validation logic.

## Official PCA supplementary texts

The reader loads each supplementary document from its own pack in `content/`: `rao.js`, `omsjc.js`, `incorporation.js`, `corporate-bylaws.js`, `naparc.js`, and `bco-subject-index.js`. Each document shows its edition and official source in the reader. The [2026 verification record](bco-edition-verification.md#supplementary-texts-and-navigation) identifies the passages checked against the official edition.

To refresh the bundled texts, run `python build_bco_supplements.py` with Python, lxml, and curl, then check the resulting packs against the official PDF and bump the cache version in `sw.js`. For RAO, verify the Prefatory Statement in the PDF if the website omits it.
