# Plán: Marble Turn – fáze P (hratelný prototyp)

## Cíl

Hratelný prototyp hry Marble Turn na šabloně `portal-game-template` (commit `6b8332e`): 5 úrovní na kostce s 1 kuličkou a 1 úroveň se 2 kuličkami, nasazený na GitHub Pages z větve `release/marble-turn-prototype`. Stavíme jen fázi P podle `docs/game/BRIEF.md` (§15 A). Fáze F až po Petrově OK.

Podklady: `docs/game/BRIEF.md` (závazný), `docs/game/PROTOTYPE.md`, `docs/game/prototype-levels.json`, `docs/decisions/LOG.md`. Šablona: `/Users/petrstastny/Documents/Projekty/hry/portal-game-template` (README „Start a new game“, `docs/plan/API.md`, `AGENTS.md`). Šablona se nemění; co jí chybí, zapisuje se do `docs/plan/TEMPLATE-REQUESTS.md`.

## Akceptační kritéria celku

Kritéria A1–A15 z `docs/game/BRIEF.md` §15 A, doslova. Navíc:

- C1. `grep -rn "src/demo\|demo/" src tools e2e` nenajde žádný import ukázkové hry (README šablony, krok 4).
- C2. Produkční build neobsahuje testovací háčky (`__gameTest`), Pages build má base `/marble-turn/`.
- C3. Logika (`src/marble/logic/`) nesahá na DOM, Three.js, čas ani náhodu.

## Rozdělení

Projekt je malý (jedna oblast, 15 + 3 kritéria), proto bez oblastí jako série 3 balíčků. Balíčky na sobě závisí (renderer potřebuje API logiky, doladění potřebuje renderer), proto **běží postupně, vždy 1 vývojář**. Souběh by ušetřil čas, ale ne tokeny a přinesl by konflikty ve stejných souborech (`src/marble/`, `package.json`).

| Balíček | Model | Obsah | Kritéria | Smí měnit sdílenou konfiguraci |
|---|---|---|---|---|
| WP1 `foundation-logic` | opus | Kopie šablony (git archive `6b8332e`), přejmenování (`src/config.ts`: id `marble-turn`, name `Marble Turn`, `pagesBase` `/marble-turn/`, `levelsPerWorld` 20; `package.json`, `index.html`, `title` v i18n), `three@0.187.0`, `docs/decisions/0002-three.md`, `CLAUDE.md`/`AGENTS.md` hry. Čistá logika `src/marble/logic/` (§3.1–3.6 pro kostku bez prvků F, výstup tahu včetně stopy pohybu pro animace), hvězdy a historie (§3.5, §7). `tools/marble/` (`LevelGame`), `npm run levels:prototype`, `src/marble/levels/levels.json`, `tools/marble/levels.test.ts`. Ukázková hra zůstává aktivní. | A1 (základ), A2, A3, A6 (unit část), C3 | ano (`package.json`, `.github/`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`) |
| WP2 `game-core` | opus | Three.js scéna podle §9 (sklo, drážky instanced, kuličky, jamky se znakem, propadla, podlaha/strop), kamera a rozvržení §9.4, překlopení a kutálení (základní animace §8: rotace 240 ms, kutálení, přejezd hrany), vstup §4 (gesto, šipky, klávesy, fronta tahu), HUD a tlačítka, Undo/Restart, výhra/prohra přes šablonu, uložení postupu, `playSolution`, texty en/cs. **Prvním krokem** ověření, že minimální scéna Three.js naběhne v e2e v Chromiu i WebKitu (Linux kontejner Playwright, pokud běží Docker); když ne, zastavit a vrátit manažerovi (požadavek na šablonu), testy neoslabovat. Náhrada ukázkové hry a odstranění `src/demo/` podle README šablony, e2e hry. Zvuky a vibrace zatím jen tam, kde je potřeba, a jen přes služby šablony. | A1 (e2e WebKit), A4, A5, A6 (e2e), A10, A11, A13, A14, C1, C2 | ne (jen `e2e/`, `src/`, `tools/levels/campaigns.ts` a testy demo kampaně podle README) |
| WP3 `feel-tutorial` | opus | Pocit ze hry §8 (dosednutí, odraz, zhoupnutí, srážka, zapadnutí, pád, výhra s konfetami, začátek úrovně, reduced motion), zvuky a vibrace sloupce P přes služby šablony, učení §6, e2e učení, kontrolní snímky A8 se seznamem (ořez rozvržení z WP2 opraví WP3 v `src/marble/render/`), měření velikosti A12, závěrečná kontrola klíčů en/cs. | A7, A8, A9, A10 (závěr), A12 | ne |

| WP4 `visual-pass` | opus | Nová Petrova pravidla po zamítnutí Parcel Pull (2026-12-08, viz `LOG.md`): srovnání vzhledu s 10 nedávno schválenými logickými hrami na CrazyGames do `docs/design/COMPARISON.md` (odkazy, snímky nebo popis), úprava vzhledu prototypu podle pravidel (světlá pestrá paleta, klidnější pozadí než dílky, bohatší scéna, viditelný cíl úrovně a postup, ikonová tlačítka), pravidla a úrovně beze změny. Kontrolní snímky A8 se seznamem (přesunuto z WP3). Úvodní obrazovka a obal: jen co jde v rámci šablony, zbytek do `TEMPLATE-REQUESTS.md`. | A8, vzhled | ne |

A15 (nasazení) a A1 v CI ověřuje manažer při kontrole celku a po založení repozitáře. Plán schválil arbitr s úpravami (2026-12-08, `docs/decisions/LOG.md`).

## Pořadí vln

1. WP1 → kontrola → merge do `release/marble-turn-prototype`.
2. WP2 → kontrola → merge.
3. WP3 → kontrola → merge.
3b. WP4 → kontrola (reviewer + visual-reviewer, schválení vzhledu arbitrem) → merge. Souběžně nejvýš 1 vývojář + 1 kontrola (pokyn Petra 2026-12-08).
4. Kontrola celku (skill handoff, reviewer opus, QA, Codex).
5. Push, PR do `main`, CI, Pages (až Petr založí repozitář a `main`).

Kontrola balíčků: 1 kolo (prototyp), opravují se blocker a major. Minor jde do `STATUS.md` jako otevřený bod.

## Prostředí balíčků

Bez databáze. Každý balíček má vlastní worktree `.worktrees/<balíček>` a porty: WP1 `PORT=5201 E2E_PORT=43201`, WP2 `5202/43202`, WP3 `5203/43203`, kontrola celku `5210/43210`.

## Hranice

- `src/marble/logic/`: čistý TS bez Three.js a DOM. `src/marble/render/`: Three.js, vstup, HUD. `src/marble/levels/levels.json`: jen generuje `levels:prototype`. `tools/marble/`: `LevelGame`, zápis prototypu, test úrovní.
- Kontrakty šablony (`src/*/contract.ts`, `tools/levels/contract.ts`, `docs/plan/API.md` převzaté ze šablony) se nemění. Chybějící věc → `docs/plan/TEMPLATE-REQUESTS.md` a vrátit manažerovi.
- Texty jen přes i18n, obě jazykové verze se stejnými klíči.
- Zvuk a vibrace jen přes `services.sound` a `services.haptics`.
