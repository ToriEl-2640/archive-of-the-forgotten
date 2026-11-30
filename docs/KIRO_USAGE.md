# Kiro usage

This page states what was and was not used. The Kiro files described here were written by hand in the formats the author remembered. They have not been opened or run inside the Kiro IDE.

## Used

- **Specs.** `.kiro/specs/archive-of-the-forgotten/` holds `requirements.md` (EARS style acceptance criteria), `design.md`, and `tasks.md`. They drove the build order. The `tasks.md` checkboxes reflect the final state.
- **Steering.** `.kiro/steering/*.md` holds product, functionality, design system, technology, coding standards, accessibility, component, data, and testing rules. The build followed them as written instructions. Rules such as no unsafe `innerHTML` and no em dashes are enforced by `npm run lint`.
- **Hooks.** `.kiro/hooks/*.kiro.hook` defines four hooks: run tests on source save, docs check on source change, source integrity check on sample data change, and validate on file creation. Each calls an npm script. `npm run validate` checks that the hook files are well formed. Kiro never triggered the hooks. The npm scripts they call were run by hand.
- **Custom agents.** `.kiro/agents/*.json` defines `code-reviewer`, `qa-tester`, `research-integrity`, and `ui-design-reviewer`. The files exist and pass `npm run validate`. They were not launched, so no review output came from them.

## Not used

- **MCP servers connected to Kiro.** None. No MCP configuration is committed. A local `.kiro/settings/` folder holds only empty permission files created by the tooling, so it is not tracked.
- **Powers.** None were activated for the project.
- **chrome-devtools-mcp.** Installed globally in the sandbox. It was not used.
- **agent-browser.** Installed globally in the sandbox. It was not used.
- **Playwright as an MCP server.** Not connected to Kiro. The Playwright library bundled inside the global `@playwright/mcp` package was run as a plain library from local scripts (not committed) to smoke test routes in headless Chrome and capture the images in `docs/screenshots/`.
- **fast-check.** It could not be installed because the npm registry is blocked in the build sandbox. `tests/helpers/prop.js` is a small seeded generator instead.

## Impact

- The specs and steering gave a fixed checklist for features, accessibility, and integrity rules, which kept scope stable.
- The npm scripts behind the hooks (`validate`, `lint`, `check-docs`, `check-sources`) check structure, unsafe DOM use, and documentation gaps. `tests/scaffold.test.js` runs them inside `npm test`.
- Whether the hooks and agents work inside Kiro is unverified.
