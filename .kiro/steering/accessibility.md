---
inclusion: always
---

# Accessibility

Target WCAG 2.2 AA.

- Landmarks: one `header`, `nav`, `main`, `footer` per page. Skip link to `main` is the first focusable element.
- Contrast: parchment on ink and violet-deep passes AA. Check mist (#9B98A6) text on violet-deep before use at small sizes.
- Visible focus on every interactive element. Never remove outlines without a replacement.
- Icon-only buttons have `aria-label`. Status is never conveyed by color alone.
- After route change, move focus to the main heading and update `document.title`.
- Respect `prefers-reduced-motion`. No content depends on animation.
- The graph has a text alternative: a list of nodes and relations that is keyboard navigable.
- Dialogs trap focus, close on Escape, and return focus to the trigger.
