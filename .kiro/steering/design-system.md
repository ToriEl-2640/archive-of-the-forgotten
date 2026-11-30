---
inclusion: fileMatch
fileMatchPattern: "**/*.css"
---

# Design system

## Palette tokens
| Token | Hex | Use |
|---|---|---|
| --ink | #111116 | page background |
| --violet-deep | #21172E | panels, cards |
| --parchment | #E8DFC9 | primary text |
| --arcane | #8E78BA | accents, links, focus |
| --spectral | #79C9C0 | success, active, graph highlights |
| --brass | #B79A65 | headings, borders, rare emphasis |
| --mist | #9B98A6 | secondary text, disabled |

Define tokens once in `styles/tokens.css` as CSS custom properties. Do not hardcode hex values elsewhere.

## Type and motion
- Fonts: system stacks only (Georgia, 'Iowan Old Style', serif for headings; system-ui for UI). No CDN fonts.
- Subtle fog, glow and flicker effects are allowed but must stop under `prefers-reduced-motion: reduce`.
- Focus ring: 2px solid var(--spectral) with 2px offset on every interactive element.
- Layout is responsive from 320px wide.
