---
inclusion: fileMatch
fileMatchPattern: "src/{ui,views}/**/*.js"
---

# Component architecture

- `src/ui/*.js`: reusable components as functions returning DOM nodes, built with `h(tag, attrs, ...children)` from `src/ui/h.js`.
- `src/views/*.js`: one module per route, exporting `render(ctx)` that returns a node. Views get the repository through `ctx`, never import storage directly.
- `src/router.js`: maps hash paths to views, manages focus on navigation, and sets `document.title`.
- Components take data and callbacks as arguments and hold no hidden global state.
- Every component sets accessible names, roles, and keyboard handlers.
