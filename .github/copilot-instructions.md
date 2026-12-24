# Copilot instructions

## Project structure and architecture

- This is a static, multi-page HTML/CSS/JavaScript application; pages load classic scripts directly and share styles such as `styles/home.css`. There is no framework, bundler, or package manifest.
- `index.html` is the sign-in and account page. Authenticated pages load Supabase JS from its CDN, then `supabase/auth.js`, which creates the shared `window.supabaseClient`. Pages with `data-auth-required="true"` remain hidden until the current Supabase user is verified; sign-out clears quote session data and redirects to sign-in.
- The motor quote flow is managed in `proposal-workspace.html`. `scripts/motor-quote.js` manages and validates vehicle entries and stores the draft and generated input in `sessionStorage` (`ngi_motor_quote_draft` and `ngi_generated_quote`). The initially hidden quotation preview is in the same page; `scripts/quotation-preview.js` calculates and renders it without changing the existing premium result shape or tables.
- On successful calculation, `scripts/quotation-preview.js` saves the latest completed result in `localStorage`, scoped by authenticated user and quote `mode`. The workspace View button reopens that saved result; a later successful Generate replaces it. The saved result is retained after sign-out. The `mode` query parameter distinguishes flows such as new business and renewals and should be carried across page links.
- Quote calculations invoke the remote Supabase Edge Function `motor-vehicle-premium`. The script also supports the standalone `quotation-preview.html` page, and exports PDFs with the CDN-loaded `html2pdf.js`. The Edge Function implementation is not in this repository.
- `scripts/login.js` handles Supabase sign-in, account creation, OAuth, and password recovery. Other page scripts own page-specific interaction and should stay coordinated with their corresponding HTML and CSS.

## Commands and validation

- No repository-defined build, lint, or automated test commands are present: there is no package manifest or test suite.
- In VS Code, the configured Live Server port is `5501` (`.vscode/settings.json`). Alternatively, serve the repository root with `python3 -m http.server 5501`, then open `http://localhost:5501/`. CDN-backed Supabase and PDF features need network access.
- There is no single-test command. Validate UI changes in the browser on the affected page; for quote-flow changes, check vehicle entry, generating and reopening the embedded preview, return navigation, saved-quote replacement, and the relevant `mode`.

## Repository conventions

- These pages use classic scripts and HTML IDs/classes as the interface between markup and behavior. Keep selectors, event handlers, and corresponding markup in sync; avoid converting scripts to modules or changing established IDs and legacy function/variable names without updating their call sites (some functions are referenced by inline HTML handlers).
- Normalize values sent to APIs or stored as database-facing values to lowercase; present human-readable labels in Proper Case. `scripts/motor-quote.js` provides `toDbValue` and `toProperCase` for this distinction.
- Keep draft/input state in the existing `sessionStorage` keys, preserve `mode` through navigation, and keep the latest computed quotation in its per-user/per-mode `localStorage` entry. When changing quote input or result shapes, update the entry and preview together; the preview validates result counts and totals before reuse.
- In quote-preview flows, use the shared `showLoader()`/`hideLoader()` for loading and `showInfo()` for user notifications; do not add `setStatus()` calls or a separate status panel. These shared helpers are defined in `scripts/ui-feedback.js` and loaded by both preview pages.
- Follow the existing page-specific organization: keep closely related behavior together and add concise comments to functions or styles where they clarify intent, consistent with the legacy codebase.
