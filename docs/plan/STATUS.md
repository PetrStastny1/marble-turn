# Stav: Marble Turn – fáze P

Integrační větev: `release/marble-turn-prototype` (z `design/brief` 8eeaf33). Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| WP1 foundation-logic | hotovo, mergnuto | kontrola: check.sh OK, reviewer 1 kolo bez blocker/major |
| WP2 game-core | hotovo, mergnuto (564ad34) | check.sh OK, reviewer bez blocker/major, oprava flaky e2e ověřena `marble.spec.ts --repeat-each=5` 150/150. Herní hodiny omezují krok na 50 ms/snímek (zaseknutí animaci zpomalí, nepřeskočí). |
| WP3 feel-tutorial | hotovo, mergnuto (42031c7) | check.sh OK, e2e marble 44/44 (manažer), 220/220 `--repeat-each=5` (vývojář); reviewer 1 kolo, major = chybějící `.handoff/REPORT.md` (zápis subagentům blokuje nástroj, obsah níže). Build 160 060 B gzip (A12 splněno), `dist` 628 KB. Oprava timeoutu CI: pauza přehrání v reálném čase + `test.slow()`. |
| WP3b template-sync | hotovo, mergnuto (2be5582) | šablona 6b8332e..origin/main (cc31f7c = e0ce6b9) bez konfliktu; bajtově shodné kromě `src/config.ts` (identita), `e2e/screens.spec.ts` a `e2e/portal.spec.ts` (texty okna prohry). check.sh OK, celá e2e 150/150 (manažer), reviewer bez nálezů. |
| WP4 visual-pass | hotovo, mergnuto (37c6ebf) | check.sh OK, celá e2e 162/162 (vývojář), titulní testy 4/4 (manažer). Vizuální kontrola: 3 major opraveny (2 částečně, omezení šablony/ovládání, LOG). Code review: 1 major (test titulu závislý na pixelech a čase) opraven přes dev háček `__marbleTitleTest`. Vzhled schválil arbitr. |
| Kontrola celku | hotovo | reviewer (opus): 1 blocker (tah visel ve frontě po Undo/intru) opraven a ověřen opakovanou kontrolou; QA 15 scénářů bez blocker/major; Codex netýká se (necitlivá změna). |
| PR, CI, Pages | hotovo | PR #1, CI zelené na 4a8ba44, Pages nasazeno: https://petrstastny1.github.io/marble-turn/ (QA dohrála úroveň 1 na nasazené verzi). Čeká na Petrovo OK. |

## Otevřené body (minor)

- WP1: `play()` v `src/marble/logic/attempt.ts` nehlídá konec pokusu (hlídá vstup ve WP2).
- WP1: `readLevel` nekontroluje, že pole leží na kostce a drážky spojují sousední pole (doplnit do ověření ve fázi F).
- WP1: `README.md` je stále návod šablony (nadpis „Portal Game Template“).
- WP2: klíč `retry` změněn i pro okno chyby startu (LOG).
- WP2: `gameplayStart` voláno i při restartu bez `gameplayStop` (šablona slučuje, neškodí).
- WP2: dotyk ve WebKitu v e2e jen syntetické `PointerEvent` typu touch.
- WP3: záblesk propadla na úrovni 3 může prvních 600 ms přepsat pulz pádu při velmi rychlém tahu.
- WP3: rozpočet draw callů měřen jen v klidu, ne při konfetách a pádu.
- WP3 rozhodnutí: reduced motion bez otočky/konfet/víru/pohybu ruky; ruka na úrovni 2 jen dokud hráč sleduje řešení; ztmavení po pádu do dalšího startu; přehrání řešení odečítá pauzu v reálném čase.
- QA: titulní kostka se na 1366×768 horním okrajem skoro dotýká okraje obrazovky.
- QA: `__marbleTest.idle()` po okně výsledku zůstává `false` (jen háček).
- Lokálně Node 22.20, `.nvmrc` 26.14 – ověří CI.

## Další kroky

- Čekat na Petrovo OK prototypu. Předávací zpráva je ve zprávě řediteli (zápis `docs/plan/REPORT.md` subagentovi blokuje nástroj).
