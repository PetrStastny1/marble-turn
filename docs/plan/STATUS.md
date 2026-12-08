# Stav: Marble Turn – fáze P

Integrační větev: `release/marble-turn-prototype` (z `design/brief` 8eeaf33). Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| WP1 foundation-logic | hotovo, mergnuto | kontrola: check.sh OK, reviewer 1 kolo bez blocker/major |
| WP2 game-core | hotovo, mergnuto (564ad34) | check.sh OK, reviewer bez blocker/major, oprava flaky e2e ověřena `marble.spec.ts --repeat-each=5` 150/150. Herní hodiny omezují krok na 50 ms/snímek (zaseknutí animaci zpomalí, nepřeskočí). |
| WP3 feel-tutorial | běží | worktree `.worktrees/wp3-feel-tutorial`, porty 5203/43203 |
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

1. WP3 `feel-tutorial` podle `PLAN.md` (místa k napojení označená `WP3:` v `src/marble/render/motion.ts`, `src/marble/index.ts`, `src/marble/render/hud.ts`).
3. Kontrola celku, pak PR/CI/Pages po založení repozitáře Petrem.
