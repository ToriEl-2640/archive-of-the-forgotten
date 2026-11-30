# Architecture

Vanilla ES modules, no bundler, no runtime dependencies. Pure logic has no DOM access.

## Core (pure logic)
- `src/core/constants.js`: categories, statuses, relation types, relation dash styles, limits, schema version.
- `src/core/ids.js`: the single `newId()` generator.
- `src/core/validation.js`: input validation and normalization for records, relations, mysteries, journal entries, collections, and imported documents.
- `src/core/search.js`: global search with ranking (title 5, tag 3, body 1), filters, sorting, and suggestions.
- `src/core/restoration.js`: local deterministic restoration analysis (engine `local-deterministic`). Not AI, and it never recovers lost facts.
- `src/core/stats.js`: dashboard statistics derived from real records.
- `src/core/graph.js`: evidence graph with deterministic seeded layout, neighbors, and a text alternative.

## Data
- `src/data/storage.js`: `localStorage` and in-memory adapters, serialization, quota and corruption handling.
- `src/data/migrations.js`: ordered schema migrations and the empty document.
- `src/data/repository.js`: records, relations, mysteries, journal, collections, sample data, export and import. A backend replaces only the adapter.
- `src/data/sample-data.js`: labeled sample data. Every item has `isSample: true`, and sources are Wikipedia articles.

## Tests
`npm test` runs `node --test "tests/**/*.test.js"`. Property-style tests use the seeded helper in `tests/helpers/prop.js`.
