---
name: ngi-security
description: Security and privacy rules for the NGI portal. Use when working on login, roles, permissions, Supabase tables or functions, KYC, file uploads, quotes, discounts, payments, claims, or any personal data, and before launch.
---

# NGI security

The portal holds identity documents, payments and claims. Anyone can change code running in their own browser, so hiding a button is never protection.

## Server decides

- Prices, discounts, roles, approvals and statuses are set and checked on the server (database rules or Supabase functions).
- Recalculate the premium on the server before a purchase; never accept a total sent by the browser.
- Check input in the browser for convenience and again on the server for safety.

## Access

- Turn on Row Level Security for every table, with rules for each action.
- Customers reach only their own records, agents only customers assigned to them, staff only what their role needs.
- Never store roles where users can edit them, including Supabase `user_metadata`.
- Test each rule as the owner, a different customer, an agent, staff and a signed-out visitor.

## Keys

- Only the Supabase publishable key may appear in site files. Secret and service keys stay in Supabase function secrets, never in the repository or chat.

## Personal data and files

- Collect only what is needed. Keep personal data out of URLs, console logs and error messages.
- Do not add personal data to `localStorage`. Saved quotes there already include vehicle details; move them to the database at the "save quotes" step.
- Forms carrying personal data must never submit through the page address (the browser's default GET).
- Keep KYC documents and payment proofs in private storage, opened through short-lived links. Limit file type and size on the server.
- Show user-entered text with `textContent`, not `innerHTML`.

## History

- Record who changed a KYC record, proposal, payment, policy or claim, what changed and when. Users cannot edit this history.
- The person who submits a payment proof cannot approve it.

## Before launch

- [ ] HTTPS and security headers, including a Content Security Policy
- [ ] Fixed versions for external scripts, with integrity checks where supported
- [ ] Rate limits on login, email and quote functions
- [ ] Working password reset and email confirmation
- [ ] Two-step login for staff
- [ ] Tested backups and error monitoring without personal data
- [ ] Supabase security advisor reviewed
- [ ] NICO's legal or compliance team has confirmed privacy, consent and retention requirements
