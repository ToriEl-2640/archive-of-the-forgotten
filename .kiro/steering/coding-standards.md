---
inclusion: always
---

# Coding standards

- ES modules, `const` by default, no globals, no default exports for multi-export modules.
- Never assign untrusted strings to `innerHTML`. Use `textContent` or the `h()` helper. `npm run lint` enforces this.
- Pure logic in `src/core` and `src/data` has no DOM access.
- Validate input at boundaries (forms, import). Reject unknown shapes with clear errors.
- Destructive actions (delete, clear, remove sample data, import replace) require confirmation.
- Small functions, explicit names, JSDoc on exported functions.
- No em dashes in code comments, UI text, or docs.
