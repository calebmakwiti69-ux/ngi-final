---
name: ngi-accounts
description: Rules for who NGI portal users are and what they may see. Use when working on sign-up, sign-in, roles, KYC, entities, brokers, referral codes, the Accounts or Account Management pages, or any query that decides which records a person can view.
---

# NGI accounts and access

Agreed with the owner in December 2026. Use together with `ngi-security`. If a request conflicts with these rules, ask the owner.

## Words

- **Account:** a person's sign-in (Supabase Auth, identified by a UUID). Say "account" only for this in code and discussion.
- **Entity:** the person or company insured. A `kyc` row with an account number (old portal: NGI202600022; new: 11 digits). One account can act for many entities.
- **Channel:** NICO General or a broker. A `kyc` row with `channel = 'YES'` and a referral code.
- **Link:** an `entity_officers` row joining an account to an entity or channel. It holds `admin_rights`. The owner may call this the account managers or entity managers table.
- `account_handlers` is a different table: staff assigned to look after an account.

## Who is who

| The account is linked to | Person |
|---|---|
| The NICO General channel, code `DIRECT` | Staff |
| Any other channel | Broker |
| No channel | Customer |

- A person has at most one channel. Only a NICO admin links people to channels.
- Decide this on the server from the link to the channel, never from the referral code on an entity. A customer whose entity says `DIRECT` is still a customer.

## Sign-up, first sign-in and the KYC lock

1. Sign-up creates the Supabase Auth account only. No `kyc` row, link or account number, because an entity may already exist for that person.
2. A confirmation email goes out through Resend. Nobody can sign in with a password until the email is confirmed. Google sign-up skips this email because Google has already verified the address; the KYC lock still applies.
3. At sign-in, check whether the UUID has its own account number. If not, the profile status is "none".
4. While it is "none", show a notification with a 1, "Complete your profile", and lock the services. This applies to everyone, staff and brokers included, so each transaction traces back to a verified person.
5. Home, the notification, Profile, the theme button and Log Out stay open. Profile (under the profile icon) and the notification open the KYC form.
6. Locked buttons stay visible and say why when clicked. The server must refuse the action too.
7. Submitting KYC runs the matching check, then creates the account number and the link with administrative rights, all saved together or not at all.

**Account numbers:** 11 digits, the year plus 7 random digits (such as 20264839201), made by a server function. Random numbers can repeat, so the database must refuse a repeat and the function must try again. The existing trigger overwrites every new `entity_id` with the old NGI format; it must keep 11-digit numbers without changing how the old portal works.

## Acting for others

Some customers have no phone or internet, companies cannot sign in themselves, and brokers often deal with NICO on a client's behalf.

- After completing their own KYC, a customer can create entities for others (a son for his mother, a manager for a company). Brokers do the same for clients.
- The signer signs in their own name and states their capacity, such as Son or Managing Director.
- The creator gets administrative rights to that entity and can buy cover for it.

## Matching details

- A new entity is refused if its ID or registration number, email or phone matches an existing entity. This includes the creator's own phone or email.
- Phone and email may be left blank for someone who has none (assumption 3). An ID or registration number is always required.
- Say only that matching details exist and to contact NICO. Never reveal which detail matched or whose it is.
- NICO verifies the true owner and links their account to the existing entity. The owner may then remove the creator's access.

## Brokers and switching

- A client may move at any time: broker to broker, broker to direct, or direct to broker.
- When a broker's client asks for their own access, NICO verifies them, links them, and asks whether to stay with the broker, move to another, or go direct.
- Staff record the choice with Change Referral Code on the Accounts page.
- The server sets referral codes. Users never type their own.

## Who sees what

| | Transactions | KYC and proposal forms, IDs, signatures |
|---|---|---|
| Customer | Entities they have administrative rights to | Never shown back |
| Broker | Those carrying their code | Never shown back |
| Staff | All | Yes |

Never shown back includes the person who submitted them and the entity's owner.

## Assumptions

The owner approved the plan containing these but did not discuss them individually. Confirm each one before building the part it affects.

1. After submitting KYC, a customer can add others and prepare quotes. Cover is issued only once staff approve the KYC.
2. Each transaction keeps the code it was made under. After a switch, the old broker sees only past transactions with their code and loses access to the entity. The new broker sees only transactions from then on.
3. Phone and email may be blank on an entity. NICO contacts that person through the creator.

## Known gaps, to fix in the step that reaches them

- Existing `entity_officers` links use old-portal user IDs, not Supabase Auth ones. People must be linked again.
- The database does not prevent duplicate IDs, two channels for one person, or repeated links.
- On the KYC form, "Signed By" copies the insured's name and is locked, and the referral code can be typed.
- Accounts created before 26 December 2026 were never asked to confirm their email. Check who they are before linking them.
- Table rules recognise only the old portal's shared secret. Add rules for the signed-in person beside them; the old portal must keep working.
