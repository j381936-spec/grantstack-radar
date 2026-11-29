# GrantStack Radar — demo v5 (static)

Preview for GitHub Pages at `grantstack-radar/demo-v5/`. Do not overwrite demo-v4 or the main site.

Changes from v4:

1. Plain-language first screen (no database field names or long statute quotes on the hero). Pain quotes are shortened but still verbatim excerpts with source links.
2. Calculator results add vernacular tags from existing fields only: 補助款／稅抵／其他, presentation/interview, deadline (or 未載明).
3. Sector dropdown is reordered to put focus tracks first; no rows or sectors are deleted.
4. Paid options still appear only after a result. Copy states: fixed fee before award; not full grant-writing; not paid from subsidy funds; no approval guarantee; no standing in for interviews. Refund wording remains a draft. No success-fee language.

- No backend, no accounts, no real payment, no card fields.
- Every page has a DEMO banner and `<meta name="robots" content="noindex,nofollow">`.
- Open over HTTP (not `file://`); scripts are ES modules.
- `?asof=YYYY-MM-DD` overrides the calculation date (used for testing).
