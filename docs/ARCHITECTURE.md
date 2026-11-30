# Architecture

Vanilla ES modules, no bundler, no runtime dependencies. Pure logic has no DOM access.

## Core (pure logic)
- `src/core/constants.js`: categories, statuses, relation types, relation dash styles, limits, schema version.
- `src/core/ids.js`: the single `newId()` generator.
- `src/core/validation.js`: input validation and normalization for records, relations, mysteries, journal entries, collections, and imported documents.
- `src/core/search.js`: global search with ranking (title 5, tag 3, body 1), filters, sorting, and suggestions.
- `src/core/restoration.js`: local deterministic restoration analysis (engine `local-deterministic`). Not AI, and it never recovers lost facts.
- `src/core/sample-impact.js`: plain-language summary of what removing sample data deletes, built from `sampleRemovalImpact()`.
- `src/core/stats.js`: dashboard statistics derived from real records.
- `src/core/graph.js`: evidence graph with deterministic seeded layout, neighbors, and a text alternative.

## Data
- `src/data/storage.js`: `localStorage` and in-memory adapters, serialization, quota and corruption handling.
- `src/data/migrations.js`: ordered schema migrations and the empty document.
- `src/data/repository.js`: records, relations, mysteries, journal, collections, sample data, export and import. A backend replaces only the adapter.
- `src/data/sample-data.js`: labeled sample data. Every item has `isSample: true`, and sources are Wikipedia articles.

## App shell and UI
`index.html` loads `styles/tokens.css` (the only place hex values appear), `styles/layout.css`, `styles/components.css`, and `styles/animations.css`. `scripts/serve.mjs` serves the repo root for local use.

- `src/main.js`: bootstrap: storage adapter, repository, nav, router, global error toasts.
- `src/router.js`: hash router (`parseHash`, `matchRoute`, `createRouter`), cleanup hooks, focus to h1, document title, error boundary.
- `src/ui/components.js`: buttons, page head, cards, badges, form fields with inline errors, tag input, SVG bar charts, empty state, skeleton.
- `src/ui/dialog.js`: modal dialog on native `<dialog>` and `confirmDialog()`; focus trap, Escape, focus return.
- `src/ui/h.js`: `h()` and `svg()` DOM builders (text nodes only), `mount()`, `icon()`.
- `src/ui/mist.js`: optional canvas mist, off under reduced motion, paused when the tab is hidden.
- `src/ui/toast.js`: polite and alert live regions for messages.
- `src/views/chamber.js`: Resurrection Chamber three step wizard (local deterministic analysis).
- `src/views/common.js`: `attempt()` error wrapper, `live()` refreshable container, `debounce()`, option helpers.
- `src/views/dashboard.js`: counts, recent activity, search with suggestions, quick actions, statistics charts.
- `src/views/entrance.js`: landing page, skippable intro, Archivist role.
- `src/views/evidence.js`: Evidence Room SVG graph with drag, pan, zoom, side panel, and list alternative.
- `src/views/forgotten.js`: record list or grid, filters, sort, favorites, sample data removal.
- `src/views/journal.js`: journal timeline, search, record links.
- `src/views/mysteries.js`: Mystery Board columns, CRUD, evidence linking, labeled speculation.
- `src/views/not-found.js`: unknown route page.
- `src/views/record-detail.js`: record detail, annotations, status, connections, collections, delete.
- `src/views/record-form.js`: create and edit record form with inline validation.
- `src/views/search.js`: global search results with filters.
- `src/views/vault.js`: favorites, collections, export and import, sample data, erase.

Views export `render(ctx)`. `ctx` carries the repository, preferences, `go()`, `confirm()`, `openDialog()`, `toast()`, route params and query, and `onCleanup()`.

## Tests
`npm test` runs `node --test "tests/**/*.test.js"`. Property-style tests use the seeded helper in `tests/helpers/prop.js`.

`tests/a11y-contrast.test.js` computes WCAG contrast ratios for the palette pairs in `styles/tokens.css`.
