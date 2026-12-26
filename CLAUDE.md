# NGI Client Self Service Portal

Self-service insurance portal for NICO General Insurance (Malawi), being moved from Google Apps Script to a standalone multi-page site on its own domain. Users: customers, NICO staff, and agents or brokers.

**Goal:** customers buy or renew cover and report claims, then follow the status of each in real time.

Technical rules shared with Copilot: @.github/copilot-instructions.md

## How we work

- The owner is new to coding. Explain in plain language and define technical terms the first time.
- Take one small piece at a time: plan, get approval, build, check it in the browser, then move on.
- Ask before changing the database, committing or pushing.
- Migrate from the old Apps Script code when the owner supplies it. Do not guess business rules, rates or required documents; ask.
- Say clearly what was tested and what was not.

## Which skill to use

- `ngi-brand`: any page, style, layout or customer-facing wording. It overrides general design plugins.
- `ngi-security`: login, roles, database, file uploads, payments, or personal data.
- `ngi-accounts`: who staff, brokers and customers are, KYC, entities, referral codes, and who may see which records.
- `supabase` and `supabase-postgres-best-practices`: together with `ngi-security` for backend work.

## Roadmap

1. Sign-in and roles (staff, broker or customer, with their real name)
2. KYC (customer identity details and documents)
3. Accounts and account management
4. Save quotes to the database
5. Buy cover, with uploaded proof of payment confirmed by staff
6. Staff processing and live status
7. Claims
8. Other insurance classes

Built: sign-in and sign-up, home, cover classes, motor quote, preview and PDF. Page design and login check only, with sample data and no saving yet: KYC, accounts, account management. Only login has been migrated to the backend; the premium calculator and email run as Supabase functions whose code is not in this repository.

Linked but not built: profile, transactions, receipts, claims, claims history, subclasses.

## Known issues (fix when we reach that part)

- `referralCode` is fixed as `'direct'` in `scripts/motor-quote.js`, so every user can enter custom rates and discounts. Who may do this is undecided.
- The password reset forms have no code behind them.
- The user's name and "Admin" role are hardcoded on pages and on the quotation.
- The quotation's reference and date are blank.
- The guide says to request a quote for Comprehensive, but the form gives an instant price. The rule is undecided.
- Buy Cover does nothing; Request Quote and Register only change the highlighted tab.

Remove an issue from this list once it is fixed.
