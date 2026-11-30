---
inclusion: always
---

# Technology decisions

- Vanilla JavaScript ES2022 modules, HTML, CSS. No framework, no bundler, no runtime dependencies.
- The npm registry is blocked in the build sandbox, so `package.json` contains scripts only.
- Hash router (`src/router.js`) so the app runs on any static host.
- Persistence behind a storage adapter (`localStorage` and in-memory). A backend can replace the adapter without touching views.
- Tests use `node:test` and `node:assert`. Property-style tests use a small seeded generator in `tests/helpers/prop.js`.
- Scripts: `npm test`, `npm run build`, `npm run validate`, `npm run lint`, `npm run serve`, `npm run check-docs`, `npm run check-sources`.
- No external network requests at runtime.
