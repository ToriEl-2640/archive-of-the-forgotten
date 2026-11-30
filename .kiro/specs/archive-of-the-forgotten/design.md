# Design: The Archive of the Forgotten

## Architecture
Static single-page app, vanilla ES modules, hash routing, no build step required.

```
index.html
src/main.js        bootstrap: create repository, mount router
src/router.js      hash routes -> views, focus and title management
src/core/          pure logic: validation, search, graph, restoration, constants
src/data/          storage adapters, migrations, repository
src/ui/            h() helper and reusable components
src/views/         entrance, dashboard, records, chamber, evidence, mysteries, vault, journal, search
styles/            tokens.css, base.css, components.css
data/              labeled sample data
```

Dependencies point inward: views -> ui, repository -> core. `src/core` never touches the DOM.

## Data model
See `.kiro/steering/data-structures.md`. Entities: Record, Relation, Mystery, JournalEntry, Collection. Constants for categories, statuses, relation types, and mystery statuses live in `src/core/constants.js` and are the single source of truth for forms, filters, and validation.

## Storage abstraction
`StorageAdapter { load(): Document | null; save(doc): void; clear(): void }`.
- `localStorageAdapter(key)` for the browser. Save failures (quota) surface as a user-visible error.
- `memoryAdapter()` for tests.
The repository owns the in-memory document, validates every write, saves after each mutation, and emits change events for views. Document has `schemaVersion`. `migrate(doc)` applies ordered migrations until current. A future backend replaces only the adapter.

## Evidence graph
`buildGraph(records, relations)` returns `{ nodes, edges }`. Layout is a deterministic force-style relaxation run for a fixed iteration count from a seeded initial circle, so the same input gives the same positions. Rendered as SVG with `createElementNS`, with a parallel accessible list. Edge style encodes relation type by label and dash pattern, not color alone.

## Restoration algorithm (local, deterministic)
Input: one record plus all records. Steps:
1. Gap detection: list empty or short fields (summary under 80 characters, no sources, no tags, no confidence).
2. Keyword extraction: lowercase, strip punctuation, drop stop words, rank by frequency then alphabetically.
3. Related records: score others by shared tags (weight 2) and shared keywords (weight 1), sort by score then title.
4. Leads: fixed templates filled from gaps and keywords (for example "Find a primary source mentioning <keyword>").
Output is a plain object with a `label: "Local deterministic analysis"` field. No randomness, no network, no claim of recovered facts.

## Search
Tokenized, case-insensitive scoring: title match 5, tag match 3, body match 1. Results grouped by entity type and sorted by score then title.

## Security and accessibility
Escape by construction (`textContent`). Import validated against the schema. Confirm dialogs for destructive actions. Focus moves to the main heading on navigation. See the security and accessibility steering files.
