# GrantStack Radar — demo v4 (static)

Pain-first, value-first flow at `grantstack-radar/demo-v4/`, rebuilt from a competitor teardown
(Instrumentl, GrantStation, Candid, GrantForward, OpenGrants, Grantable, Fundsprout, Grune, 補助金ポータル, WISELOOP).

1. Hero: pain headline + free CTA only; live preview card computed from data/programs.json.
2. Four pain points with verbatim cited public sources + live database stats.
3. Free wizard (sector / region / size / funding type) -> found N, fit labels with reasons, stacking lanes, all rows free.
4. Paid options render only after a result; buttons open a demo dialog. No payment code, no card fields, no accounts.

Every page: DEMO banner + `<meta name="robots" content="noindex,nofollow">`. Serve over HTTP (ES modules).
`?asof=YYYY-MM-DD` overrides the calculation date; `?run=1` renders the default result on load (testing).
