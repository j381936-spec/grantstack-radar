# GrantStack Radar — demo v3 (static)

Demo-first flow for GitHub Pages at `grantstack-radar/demo-v3/`.

1. Industry pain points with sourced quotes (first screen).
2. Free interactive estimate computed in the browser from `data/programs.json` (41 verified programs, as-of 2026-11-28).
3. Only after a result is shown: unlock options (simulated payment, no card fields, no charge).

- No backend, no accounts, no real payment, no card fields.
- Every page has a DEMO banner and `<meta name="robots" content="noindex,nofollow">`.
- Open over HTTP (not `file://`); scripts are ES modules.
- `?asof=YYYY-MM-DD` overrides the calculation date (used for testing).
