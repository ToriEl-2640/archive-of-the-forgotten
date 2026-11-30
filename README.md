# The Archive of the Forgotten

A dark-academia research workspace for recovering, organizing, and investigating lost or overlooked knowledge. It feels like a hidden university library that something quietly digitized. It is for researchers, hobbyist historians, writers, and curious people who want to keep track of forgotten ideas, inventions, stories, and unsolved mysteries.

Vanilla JavaScript (ES2022 modules), HTML, and CSS. No framework, no bundler, no runtime dependencies, no network requests at runtime.

![Entrance](docs/screenshots/01-entrance.png)
![Dashboard](docs/screenshots/02-dashboard.png)

## Run it

Requires Node 20 or newer (developed on Node 22). Nothing to install.

```
npm run serve     # serves the repo root with a tiny static server
npm test          # node:test suite
npm run build     # copies static files into dist/
npm run validate  # checks Kiro files, hooks, agents, and script wiring
npm run lint      # blocks unsafe innerHTML and em dashes
npm run check-docs
npm run check-sources
```

Any static server also works. The app uses a hash router, so it runs from any path.

## Integrity rules

- Sample data is labeled as sample and removable in one action (Vault).
- Every sample source is a real Wikipedia article. A missing source is preferred over an invented one.
- A mystery is "Solved" only when the user sets that status.
- Restoration is local deterministic analysis. It is not AI and it never recovers lost facts.

## Three minute demo script

Each step names the feature section of the brief it covers.

1. **Entrance (A), 0:00.** Open the app, read the landing page, press "Enter the Archive".
2. **Dashboard (B), 0:20.** Note counts by status and category, recent activity, and open mysteries. Type in the search box to see suggestions.
3. **Forgotten records (C), 0:50.** Open Forgotten records. Filter by category and status. Create a record with tags, a source, and a confidence level. Edit it, then delete it and confirm the dialog.
4. **Resurrection Chamber (D), 1:25.** Pick a record and run the three step analysis. Read the gaps, keywords, and suggested leads. The page states that this is local deterministic analysis.
5. **Evidence Room (E), 1:55.** Open the graph, tab through nodes, and read the list alternative. Link two records with a relation type such as "Contradicts".
6. **Mystery Board (F), 2:15.** Open a mystery, move it to "Investigating", and attach evidence. The status never becomes "Solved" unless you choose it.
7. **Journal (H), 2:30.** Add a dated note linked to a record.
8. **Vault (G), 2:40.** Export JSON, then use "Remove sample data" and confirm. Import the export to restore it.
9. **Search, 2:55.** Search a tag and see records, mysteries, and journal entries together.

## Screenshots

| | |
|---|---|
| ![Record](docs/screenshots/03-record.png) | ![Chamber](docs/screenshots/04-chamber.png) |
| ![Mystery board](docs/screenshots/05-mysteries.png) | ![Mystery dialog](docs/screenshots/06-mystery-dialog.png) |
| ![Evidence room](docs/screenshots/07-evidence.png) | ![Records](docs/screenshots/08-records.png) |
| ![Vault](docs/screenshots/09-vault.png) | ![Journal](docs/screenshots/10-journal.png) |
| ![Search](docs/screenshots/11-search.png) | ![Mobile](docs/screenshots/12-mobile.png) |

## Architecture

Pure logic in `src/core` and `src/data` has no DOM access. Views in `src/views` load lazily through the hash router in `src/router.js`. Persistence sits behind a storage adapter (`localStorage` or in-memory) in `src/data/storage.js`, so a backend can replace the adapter without touching views.

The full module list is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Entry points: `src/main.js` (bootstrap and routes), `src/router.js`, `src/data/repository.js`, and `src/ui/h.js` (DOM builder that never uses `innerHTML`).

## Accessibility and performance

- Skip link, one header, nav, main, and footer, visible focus, labeled controls, polite and alert live regions for toasts, native `<dialog>` with focus trap, Escape, and focus return.
- Focus moves to the main heading and the document title updates on every route change.
- The graph has a keyboard navigable list of nodes and relations.
- `tests/a11y-contrast.test.js` computes WCAG contrast ratios for the palette pairs in `styles/tokens.css`.
- Views load on demand with dynamic `import()`. Text filters are debounced (`debounce` in `src/views/common.js`). The mist animation uses 14 soft shapes at half resolution, pauses when the tab is hidden, and does not run under `prefers-reduced-motion`.

Accessibility was checked with automated contrast tests and manual headless browser smoke runs. It has not had an audit with a screen reader.

## Testing

`npm test` runs `node:test` suites for validation, storage, repository, search, restoration, statistics, graph, sample data, scaffold scripts, and palette contrast. Property-style tests use a small seeded generator in `tests/helpers/prop.js` because `fast-check` could not be installed (the npm registry is blocked in the build sandbox). View code has no unit tests. It was smoke tested with local scripts in a headless browser.

## Deployment

The output of `npm run build` is the static `dist/` folder. Upload it to any static host. For GitHub Pages, `.github/workflows/pages.yml` runs `npm test`, `npm run validate`, `npm run lint`, and `npm run build` on pushes to `main`, then deploys `dist/`. Enable Pages with the "GitHub Actions" source in the repository settings. This workflow has not been run on GitHub yet.

## Limitations

- Data lives in the browser's `localStorage`. Clearing site data erases the archive, so export from the Vault regularly. There is no backend, sync, or accounts.
- Restoration is local deterministic analysis of text you entered. It is not AI and it cannot recover lost facts.
- Sample sources are real articles but were not re-verified against live pages at build time (no network access).
- Not tested with a physical screen reader, or in Safari or Firefox.

## Kiro usage

See [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md).
