# Stav: Marble Turn – fáze P

Integrační větev: `release/marble-turn-prototype` (z `design/brief` 8eeaf33). Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| WP1 foundation-logic | hotovo, mergnuto | kontrola: check.sh OK, reviewer 1 kolo bez blocker/major |
| WP2 game-core | běží | worktree `.worktrees/wp2-game-core`, porty 5202/43202 |
| WP3 feel-tutorial | čeká na WP2 | |
| Kontrola celku | čeká | |
| PR, CI, Pages | čeká na repozitář | GitHub repo `PetrStastny1/marble-turn` neexistuje (ověřeno 2026-12-08), zakládá Petr |

## Otevřené body (minor)

- WP1: `play()` v `src/marble/logic/attempt.ts` nehlídá konec pokusu (hlídá vstup ve WP2).
- WP1: `readLevel` nekontroluje, že pole leží na kostce a drážky spojují sousední pole (doplnit do ověření ve fázi F).
- WP1: `README.md` je stále návod šablony (nadpis „Portal Game Template“).
- Lokálně Node 22.20, `.nvmrc` 26.14 – ověří CI.
