# Marble Turn

Obecná pravidla jsou v globálních pravidlech vývoje (`~/.claude/rules/agent-kit.md`, `~/.codex/AGENTS.md`). Tady je jen to, co platí pro tento projekt. Když se pravidla liší, platí tento soubor.

## O projektu

- Marble Turn: logická 3D hádanka pro CrazyGames a Poki. Hráč překlápí skleněnou kostku o 90°, kuličky se gravitací kutálí po drážkách přes hrany a každá musí zapadnout do jamky své barvy, aniž by spadla do propadla.
- Postavená na šabloně `portal-game-template` (kopie commitu `6b8332e`). Šablona se v tomto repozitáři nemění; co jí chybí, jde do `docs/plan/TEMPLATE-REQUESTS.md` a přes manažera šablony.
- Statická stránka bez backendu, databáze a účtů. Postup hráče je v `localStorage`, na CrazyGames v `SDK.data` (Progress Save).
- Závazný návrh hry: `docs/game/BRIEF.md` (pravidla §3, formát úrovní §5.1, hvězdy §7). Data prototypu: `docs/game/prototype-levels.json`, průchod `docs/game/PROTOTYPE.md`.
- Plán, balíčky a hranice: `docs/plan/PLAN.md`, stav `docs/plan/STATUS.md`. Kontrakty šablony: `docs/plan/API.md`. Rozhodnutí: `docs/decisions/`. Specifikace oblastí šablony: `docs/specs/<oblast>/`.

## Stack

Podrobně v `docs/decisions/0001-stack.md`. TypeScript 7 + Vite 8 bez UI frameworku, oxlint, `node --test` přímo nad `.ts`, Playwright (Chromium + WebKit), Node podle `.nvmrc`. Vykreslení hry Three.js 0.187.0 (`docs/decisions/0002-three.md`).

## Příkazy

```bash
npm ci
PORT=5173 npm run dev       # vývoj; PORT volí port dev serveru
npm run lint                # oxlint --deny-warnings src tools e2e
npm run typecheck
npm test                    # node --test "src/**/*.test.ts" "tools/**/*.test.ts" (včetně ověření úrovní)
npm run levels:prototype    # zapíše src/marble/levels/levels.json z docs/game/prototype-levels.json
npm run build               # build pro GitHub Pages (base z gameConfig.pagesBase)
E2E_PORT=43210 npm run test:e2e
```

Každý worktree a každý souběžný běh má vlastní `PORT` a `E2E_PORT`. Před předáním projdou `lint`, `typecheck`, `test`, `build` a relevantní e2e (`~/.claude/skills/handoff/scripts/check.sh`).

## Struktura

- `src/config.ts`: identita hry (id pro klíče úložiště, název, jazyky, velikost světa, cesta pro Pages). Čte ho i `vite.config.ts`.
- `src/platform/`: lokální, CrazyGames a Poki adaptér, načtení SDK s rozpočtem.
- `src/save/`: profil, verze a migrace, výběr úložiště, přenos.
- `src/i18n/`: `en.json`, `cs.json`, výběr jazyka.
- `src/audio/`, `src/haptics/`: zvuk a vibrace.
- `src/shell/`, `src/styles/`: rám, pozadí, obrazovky a okna šablony, tokeny.
- `src/game/`: kontrakt herní vrstvy a výběr hry (`index.ts`).
- `src/marble/logic/`: pravidla hry (kostka, sousední pole, tah, gravitace, výhra/prohra, Undo/Restart, hvězdy). Čistý TypeScript bez Three.js, DOM, času a náhody.
- `src/marble/index.ts`: hra podle kontraktu (`marbleGame`), pokus o úroveň, fronta tahu, přehrání řešení.
- `src/marble/render/`: Three.js scéna, animace, vstup a HUD.
- `src/marble/title.ts`: scéna za titulní obrazovkou (`createTitleScene`, spec R7 šablony): kostka úrovně 6 přehrává své řešení.
- `src/marble/levels/levels.json`: dodané úrovně, zapisuje jen `npm run levels:prototype`; hra je čte přes `src/marble/levels/index.ts`.
- `src/dev/` + `sounds.html`: jen pro vývoj, do buildu se nedostanou.
- `tools/marble/`: `LevelGame` hry (`marbleLevelGame`), zápis úrovní prototypu a jejich test.
- `tools/levels/`: obecný řešič, generátor, řazení a ověření úrovní. `tools/release/`: portálové buildy, kontrola balíčku, videa a snímky.
- `e2e/`: Playwright.

## Kontrakty a kdo je mění

| Soubor | Implementuje |
|---|---|
| `src/platform/contract.ts` | `src/platform/` |
| `src/save/contract.ts` | `src/save/` |
| `src/i18n/contract.ts` | `src/i18n/` |
| `src/audio/contract.ts` | `src/audio/` |
| `src/haptics/contract.ts` | `src/haptics/` |
| `src/game/contract.ts` | hra (`src/marble/`) |
| `tools/levels/contract.ts` | `tools/levels/` a hra (`tools/marble/`) |

Kontrakty šablony a `docs/plan/API.md` se v tomto repozitáři nemění. Když kontrakt nestačí, balíček se zastaví, zapíše požadavek do `docs/plan/TEMPLATE-REQUESTS.md` a vrátí ho manažerovi. Sdílenou konfiguraci (`package.json`, `.github/`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`) mění jen balíček, kterému to plán dovolí.

## Referenční moduly

- `src/game/contract.ts`: podoba kontraktu – typy s dokumentací chování, žádná implementace.
- `src/marble/logic/`: podoba herní logiky – exportované typy s doc-komentáři, čisté funkce, unit testy pravidel vedle kódu.
- `src/marble/index.ts`: hra podle kontraktu, vlastní `<canvas>` s WebGL, vykreslení jen při změně a s `pixelRatio` nejvýš 2.
- `src/config.test.ts`, `src/i18n/catalog.test.ts`: unit testy přes `node:test` nad skutečnými daty.
- `e2e/smoke.spec.ts`: e2e přes skutečnou stránku, přístupné lokátory, žádné chyby v konzoli.

Styl kódu podle Parcel Pull: bez středníků, jednoduché uvozovky, 2 mezery, importy s příponou `.ts`, `import type` pro typy.

## Hranice

- Volání SDK portálů jen v `src/platform/`. Zbytek hry zná jen `Platform`.
- `src/marble/logic/` neimportuje `three`, DOM, `Date`, `Math.random` ani úložiště. Three.js jen v `src/marble/render/`.
- Stav hry a profilu je nezávislý na vykreslení: logika a nástroje úrovní (`tools/levels/`, herní pravidla) nesahají na DOM, `Date.now()`, `Math.random()` ani úložiště. Čas a náhoda (seed) přicházejí zvenku.
- Šablona do herního hostu nic nevkládá a nečte ho.
- Texty hráči jen z `src/i18n`, nikdy natvrdo v kódu. Obě jazykové verze mají stejné klíče.
- Testovací háčky (`window.__gameTestPlatform` a další z `docs/plan/API.md`) jen za `import.meta.env.DEV`. Produkční build je nesmí obsahovat.
- Háček hry `window.__marbleTest` (`MarbleTestHook` v `src/marble/index.ts`): jen v dev buildu, nastaví ho `create` a smaže `destroy`. E2E (`e2e/marble.spec.ts`) z něj čte `idle()` (neběží animace ani nečeká tah), `remainingMs()` (zbývající čas běžící animace podle herních hodin), `state()` (stav pokusu podle pravidel), `drawCalls()` (draw cally posledního snímku), `waitedMs()` (jak dlouho úroveň čeká na hráče od poslední akce, podle herních hodin; učení §6) a `feedback()` (o co hra v pořadí požádala šablonu a co ukázala: `sound <efekt>`, `haptic <vzor>`, `gameplayStart`, `gameplayStop`, `trapFlash`). Hru jím nic neřídí; úroveň otevírá `__gameTestControl`.
- Háček titulní scény `window.__marbleTitleTest` (`MarbleTitleTestHook` v `src/marble/title.ts`): jen v dev buildu, nastaví ho `createTitleScene` a zůstává (šablona scénu nikdy neruší). E2E z něj čte `tips()` (kolik překlopení scéna od vytvoření začala, počítá dál i přes opakování řešení) a `frames()` (kolik animačních snímků scéna od vytvoření proběhla).
- `sounds.html` a `src/dev/` jen v dev serveru.

## Diffy pro review

Vynech generované a binární soubory: `package-lock.json`, `dist/`, `release/`, `test-results/`, `playwright-report/`, obrázky, zvuky a písma (`*.png`, `*.jpg`, `*.webp`, `*.svg`, `*.mp3`, `*.ogg`, `*.woff2`, `*.mp4`).

```bash
git diff main -- . ':(exclude)package-lock.json' ':(exclude)*.png' ':(exclude)*.jpg' ':(exclude)*.webp' ':(exclude)*.svg' ':(exclude)*.mp3' ':(exclude)*.ogg' ':(exclude)*.woff2' ':(exclude)*.mp4'
```

## Vzhled

- Srovnání se schválenými hrami a z něj plynoucí pravidla vzhledu: `docs/design/COMPARISON.md`; paleta a scéna `docs/game/BRIEF.md` §9. Obal pro portály: `docs/design/cover/`. Kontrolní snímky A8: `docs/game/prototype-screens/` se seznamem `CHECKLIST.md`.

## Prostředí

- Testovací náhled: GitHub Pages `https://petrstastny1.github.io/marble-turn/` (push do `main` a `release/**`), až bude repozitář `PetrStastny1/marble-turn` na GitHubu založený.
- Nahrání na CrazyGames a Poki dělá Petr. Agent na portály nesahá.
