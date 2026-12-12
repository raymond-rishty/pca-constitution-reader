# PCA Constitution Reader

A personal study reader for the Presbyterian Church in America (PCA) constitutional texts: the Westminster Confession of Faith, Westminster Larger Catechism, Westminster Shorter Catechism, and Book of Church Order (BCO).

The deployed reader is a single-page application. Its compact agent map is [`llms.txt`](llms.txt); this guide carries the longer usage and authority notes that do not belong in that index.

The reader includes a searchable BCO subject index and supplementary PCA documents. To refresh these texts from their official sources, follow the [content pack instructions](docs/content-packs.md#official-pca-supplementary-texts).

## Scope and authority

- The Westminster Confession and Catechisms are the American revision received by the PCA in 1788, presented with Scripture proof references and supporting verse text.
- The BCO is the PCA church-order text presented by the reader. Check [About & Sources](https://raymond-rishty.github.io/pca-constitution-reader/#about) for the displayed edition and source notes.
- The [official current PCA BCO](https://www.pcaac.org/book-of-church-order/) controls questions about present wording. Historical Minutes and Assembly actions are separate evidence.
- The Directory for the Worship of God has mixed authority: provisions marked binding are constitutional, while other portions are approved guidance. Do not treat every sentence as equally binding.
- Optional packs such as the Rules of Assembly Operations and commentary are supplementary material, not part of the PCA Constitution, unless a source expressly establishes their authority.

## Public routes

The reader uses URL fragments after `#`:

- Westminster Confession: `#wcf/<chapter>` or `#wcf/<chapter>.<section>`.
- Westminster Larger Catechism: `#wlc/Q.<number>`.
- Westminster Shorter Catechism: `#wsc/Q.<number>`.
- BCO: `#bco/<chapter>` or `#bco/<chapter>-<section>`. Form of Government is chapters 1–26; Rules of Discipline is chapters 27–46; Directory for Worship is chapters 47–63.

## Reading and study

Open **Library** to browse the documents, continue reading, or revisit a passage. In the reader, select the document name to switch books and resume where you left off. Select the chapter or question beneath the name to open **Contents**. Expand a chapter to choose a section, or use **Quick jump** within the current book.

Select a paragraph number to open its study panel. Use the three-dot menu beside a passage to bookmark, copy, share, or annotate it. Selecting text within one provision offers **Copy**, **Highlight**, and **Add note**. **Saved** gathers these annotations on this device. The existing note export covers notes only. Bookmarks, highlights, reading positions, and recent searches stay in browser storage and can be lost when it is cleared.

## Language and app menu

Use the BCO language selector in the hamburger menu to switch the Book of Church Order between English, Español, and 한국어 without leaving your current passage. Your choice is saved in this browser. Choose **Browser default** to follow your browser's preferred languages again. Other books and the app interface remain in English; each translation retains its edition notice.

The hamburger menu is available on desktop and mobile. It includes Library, BCO language, Import & export, About, Install as App, and Share App.

## Search

The search control (or <kbd>Ctrl/⌘ K</kbd>) searches references, aliases, titles, and provision text, including installed book packs, their bundled commentary and footnotes, installed commentary packs, and personal notes. Results identify their source pack and open at the matching provision or note. Results rank exact references first, accept common document names and reference punctuation, and tolerate minor spelling mistakes in words of four or more letters. Put wording in quotation marks to require an exact phrase, and use the document chips to narrow the results. Search is Unicode-aware, including the Spanish and Korean BCO editions.

Search runs locally with MiniSearch 7.2.0. Its browser build is bundled for offline use and cached with the app shell.

Select a result to read it in context. Use **Previous match** or **Next match** to compare passages. **Back to results** restores the query, filters, and selected match. **Bookmarks** limits results to bookmarked passages. For a direct lookup, try `BCO 24-1`, `WCF 1.1`, or `WSC 1`. An unqualified `24-1` searches the BCO and `1.1` searches the Confession unless a document filter is active.

The reader’s **Back** button and browser Back retrace the pages and panels you visited. For example, after jumping from Chapter 12 to Chapter 20, Back returns to your place in Chapter 12. Browser Forward reopens Chapter 20. The chapter arrows continue in book order.

## Reader tests

Run `npm ci` and `npm test` for the JavaScript tests. Run `npx playwright install chromium` once or set `CHROMIUM_PATH` to an existing Chromium executable. Then run `npm run test:reader` for the mobile and desktop browser journeys.

## Agent retrieval workflow

1. Use the hash routes to open the exact book, chapter, question, or BCO provision.
2. Quote or paraphrase the constitutional text from the reader, identifying the book and provision.
3. For interpretation, application, amendment, or historical development, follow the link to the [PCA General Assembly Records map](https://raymond-rishty.github.io/pca-ga/llms.txt) and search its relevant catalogues and underlying Minutes.
4. Distinguish constitutional text from a judicial holding, CCB advice, RPR exception, committee recommendation, overture, study report, or other historical record. Check predecessor provision numbers when the historical source uses older numbering.

## Content packs

The reader can import portable JSON packs for notes, commentary, and whole added books. See the [content pack v1 specification](docs/content-packs.md) for the supported fields, examples, replacement behavior, and current validation rules.

## Machine-readable assets

The page loads static JavaScript data files. They are useful for retrieval or parsing, but the public hash routes are better user-facing citations:

- [`content/wsc.js`](content/wsc.js) assigns the `WSC` question-and-answer array.
- [`content/wlc.js`](content/wlc.js) assigns the `WLC` question-and-answer array.
- [`content/wcf.js`](content/wcf.js) assigns the `WCF` chapter/section object.
- [`content/bco.js`](content/bco.js) assigns the `BCO` provision object, `BCO_ORDER` chapter list, and `BCO_ENGLISH_EDITION` source metadata. See [English BCO edition verification](docs/bco-edition-verification.md) for the release checks.
- [`content/proofs.js`](content/proofs.js) and [`content/verses.js`](content/verses.js) provide supporting Scripture data.

These files are JavaScript assignments rather than standalone JSON. Parse the relevant global and preserve the displayed reference identifiers.
