---
name: ngi-brand
description: NICO General brand, interface and wording rules for the NGI portal. Use when creating, changing or reviewing any page, component, style, form, status display, email or customer-facing text in this project.
---

# NGI brand and interface

The portal should feel like an established insurer: calm, clear, trustworthy. Brand line: "Protecting what matters to you". If another design skill suggests a different palette, font or style, these rules win.

## Colour

Use the variables in `styles/theme.css`; do not hardcode new colours. They switch for dark theme automatically.

| Use | Variable | Light value |
|---|---|---|
| Headings, main buttons | `--brand-navy` | `#00247d` |
| Links, secondary actions | `--brand-blue` | `#0b5cab` |
| Accent only | `--brand-blue-accent` | `#28aae1` |
| Text | `--text-primary`, `--text-secondary` | |
| Surfaces | `--bg-canvas`, `--bg-surface`, `--glass-bg` | |
| Main button fill | `--action-bg`, `--action-text` | navy to blue |
| Inputs, secondary buttons | `--control-bg`, `--control-bg-hover`, `--control-border` | |
| Icon tiles, selected chips | `--accent-soft`, `--accent-soft-text` | |
| Status | `--success-*`, `--warning-*`, `--danger-*` | |

- Text needs a contrast of at least 4.5:1 in both themes.
- Never use cyan for text on a light background (2.65:1).
- On light backgrounds, `#16a34a` green and `#d97706` amber are too pale for text. Use the status variables above.
- Never put white text on `--brand-navy` or `--brand-blue`: they turn pale in dark theme. Use `--action-bg`.

## Look

- Font: Roboto (`--font-sans`), with Arial as fallback.
- Text sizes: only the `--fs-*` variables (12, 13, 14, 16, 18, 24, 28px). Nothing smaller than 12px on screen.
- Every page loads `scripts/theme.js` in the head and `styles/theme.css` as its last stylesheet.
- Logo: use the files in `storage/`, never the Google Drive link. Do not recolour, stretch or crop it. Keep it legible in dark theme.
- Keep the frosted cards, soft shadows and existing radius variables (`--radius-md`, `--radius-lg` in `styles/home.css`).
- Use solid `--bg-surface` behind long forms, tables and documents.
- One main action per screen. Use Font Awesome icons, with text beside any icon whose meaning is not obvious.

## Reuse before building

- Header, sidebar and account menu: match `home.html`.
- Loading and notices: `showLoader()`, `hideLoader()`, `showInfo()` in `scripts/ui-feedback.js`.
- Theme and button tooltips: `scripts/theme.js`. Tooltips show on hover or keyboard focus and hide on click. Add wording to `buttonTips` by button id.
- Buttons and status badges: `.rowActionBtn`, `.genQuoteBtn`, `.dangerBtn`, `.statusBadge` in `styles/theme.css`. Do not redefine them per page.

## Every page

- Works in light and dark, and at 360, 768 and 1280 pixels wide without the page scrolling sideways.
- Works by keyboard, with visible focus. Every input has a visible label.
- Handles loading, empty, error and success. Empty states say what to do next.
- Respects reduced-motion settings.

## Forms

- Split long forms into short steps with visible progress.
- Show errors beside the field and say how to fix them. Never clear what the user typed.
- Ask only for what is needed, and explain why when it is personal.

## Status

- Use one shared set of names and colours across the portal. Agree the list with the owner before adding to it.
- Always show the status in words, not colour alone, with the date and what happens next.

Published service times (NICO Customer Service Charter, read December 2026; confirm before displaying):

| Service | Time |
|---|---|
| Quotation | 3 working days |
| Policy document | 7 working days |
| Policy amendment | 2 working days |
| Claim acknowledged | 2 working days |
| Claim paid | 14 working days after signing a discharge |

## Wording

- Plain, polite and reassuring. Explain insurance terms.
- Labels and buttons in Proper Case; longer explanations as normal sentences.
- Money: `MK 1,234,567`. Dates: `26 Dec 2026`.
- Errors say what happened and what to do, without technical codes.
- Keep on-screen messages to one short line where possible.

## Emails

- Short and clean, with one clear button. The owner likes Binance's email layout; keep NICO's colours and logo.
- Do not print long links, which customers take for spam. Do not use link shorteners: they hide the destination and would hold private sign-in links.
