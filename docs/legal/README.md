# Legal drafts for the lawyer

Status: **drafts, 2026-12-07. Not legal advice, not reviewed, not published.** The user asked for drafts so that the lawyer's review takes less time (risk R26 in [m3-evidence.md](../security/m3-evidence.md)). The site keeps no link to them until the lawyer approves the texts.

The drafts are in Serbian Latin because the lawyer and the public pages are Serbian. Square brackets mark what is still unknown:
- `[NAZIV]`: company data, which waits for the company to be registered;
- `[pravnik]`: a decision for the lawyer;
- `[proveriti]`: a fact to confirm, such as a provider's region or retention period.

| File | What it is | Reader |
| --- | --- | --- |
| [data-inventory.md](data-inventory.md) | What personal data the app processes, where, for how long and through which providers. Also covers cookies, security measures and the technical gaps before real customers | Lawyer; the basis of the records of processing (Article 47 ZZPL) |
| [privacy-policy.md](privacy-policy.md) | Privacy policy, with aisistent as the controller for accounts, invitations and site visitors | Everyone, at `/privatnost/` after approval |
| [terms-of-use.md](terms-of-use.md) | Terms between aisistent and the firms that use it (B2B) | Firms, at `/uslovi/` after approval |
| [data-processing-agreement.md](data-processing-agreement.md) | Agreement under Article 45 ZZPL, with aisistent as the processor of each firm's customers' data. Annexes: description, security measures, subprocessors, and a notice the firm gives its customers | Firms, accepted with the terms |
| [questions-for-lawyer.md](questions-for-lawyer.md) | 18 open questions, most important first: transfer to the US, roles, call transcripts, health data | Lawyer |

## How to use them

1. The user sends the folder to the lawyer, for example as PDF or Word, together with the questions.
2. The lawyer corrects the texts and answers the questions.
3. The agent then takes the approved texts and:
   - fills in the company data;
   - builds the `/privatnost/` and `/uslovi/` pages;
   - adds links in the footer, the sign-in path, the website chat and the help chat (design proposal 6);
   - records the version and time of acceptance when a firm is created;
   - adds a field for the firm's own privacy notice link in the chat settings.

## Keep them current

Update [data-inventory.md](data-inventory.md) and the affected drafts in the same change whenever any of these changes:
- what is stored, or for how long;
- a provider or its region;
- a cookie;
- a security measure.

A text the lawyer has approved changes only with the lawyer.

## Technical gaps found while writing

These are listed in section 7 of the inventory. They are not built:
- deleting a user account (today only leaving a firm or deleting the firm);
- a retention period for the activity log;
- recording acceptance of the terms;
- the pages and links;
- a contact address on the company's domain;
- the providers' own retention periods;
- backups (R7);
- moving the provider accounts to the company.
