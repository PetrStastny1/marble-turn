# Stav: Marble Turn – fáze P

Integrační větev: `release/marble-turn-prototype` (z `design/brief` 8eeaf33). Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| WP1 foundation-logic | hotovo, mergnuto | kontrola: check.sh OK, reviewer 1 kolo bez blocker/major |
| WP2 game-core | kontrola: oprava běží | worktree `.worktrees/wp2-game-core` (HEAD b77c063 před opravou), porty 5202/43202. check.sh OK, reviewer bez blocker/major. Major (můj nález): flaky e2e „three quick swipes“ + časování testu fronty 150 ms; oprava zadaná vývojáři (agent accc6e67e84657a41). Po opravě: ověřit `--repeat-each`, mergnout, odstranit worktree. |
| WP3 feel-tutorial | čeká na WP2 | |
| Kontrola celku | čeká | |
| PR, CI, Pages | čeká na repozitář | GitHub repo `PetrStastny1/marble-turn` neexistuje (ověřeno 2026-12-08), zakládá Petr |

## Otevřené body (minor)

- WP1: `play()` v `src/marble/logic/attempt.ts` nehlídá konec pokusu (hlídá vstup ve WP2).
- WP1: `readLevel` nekontroluje, že pole leží na kostce a drážky spojují sousední pole (doplnit do ověření ve fázi F).
- WP1: `README.md` je stále návod šablony (nadpis „Portal Game Template“).
- WP2: klíč `retry` změněn i pro okno chyby startu (LOG).
- WP2: `gameplayStart` voláno i při restartu bez `gameplayStop` (šablona slučuje, neškodí).
- WP2: dotyk ve WebKitu v e2e jen syntetické `PointerEvent` typu touch.
- Lokálně Node 22.20, `.nvmrc` 26.14 – ověří CI.

## Další kroky

1. Dokončit WP2 (viz výše), merge.
2. WP3 `feel-tutorial` podle `PLAN.md` (místa k napojení označená `WP3:` v `src/marble/render/motion.ts`, `src/marble/index.ts`, `src/marble/render/hud.ts`).
3. Kontrola celku, pak PR/CI/Pages po založení repozitáře Petrem.
