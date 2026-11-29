# GrantStack Radar — demo v4 (static)

Preview for GitHub Pages at `grantstack-radar/demo-v4/`. Do not overwrite demo-v3 or the main site.

1. Four sourced pain points on the first screen (missed deadlines, eligibility wording, stacking, official source text).
2. Comparison with asking an LLM, still on the first screen. Unbuilt items are labeled 規劃中.
3. Free interactive estimate from `data/programs.json` (41 verified programs). Results add official URL, `source_verified_date`, clause-by-clause eligibility, and stacking notes only from explicit database text.
4. Unlock / payment options appear only after a result is shown (simulated payment, no card fields, no charge).

- No backend, no accounts, no real payment, no card fields.
- Every page has a DEMO banner and `<meta name="robots" content="noindex,nofollow">`.
- Open over HTTP (not `file://`); scripts are ES modules.
- `?asof=YYYY-MM-DD` overrides the calculation date (used for testing).
- Refund wording is a draft pending confirmation.
