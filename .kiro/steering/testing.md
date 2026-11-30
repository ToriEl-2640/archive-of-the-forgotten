---
inclusion: fileMatch
fileMatchPattern: "tests/**/*.js"
---

# Testing

- Runner: `node --test "tests/**/*.test.js"` (via `npm test`). Assertions: `node:assert/strict`.
- Core and data modules are tested in Node with the in-memory storage adapter. No DOM is required.
- Property-style tests use `tests/helpers/prop.js` (seeded, reproducible, prints the seed on failure).
- Cover: validation, repository CRUD, migrations, graph building, restoration determinism (same input gives same output), search ranking, import and export round trip.
- A bug fix starts with a failing test.
- `tests/scaffold.test.js` runs validate, lint, check-docs and check-sources so hooks stay honest.
