# Požadavky na šablonu portal-game-template

Zjištěné při stavbě prototypu Marble Turn (fáze P). Šablona se v rámci hry nemění; tyto body jdou přes manažera šablony. Seznam změn pro fázi F je v `docs/game/BRIEF.md` §14.

1. **Next u poslední úrovně.** Okno výhry poslední úrovně nabízí jen „Play again“ a „Levels“ (`src/main.ts`, `src/shell/result.ts`, test `e2e/screens.spec.ts` „the last level offers no next one“). BRIEF hry chce „Next“, které vede na výběr úrovní. Návrh: `hasNext` při výhře vždy, `onNext` u poslední úrovně otevře výběr úrovní; upravit spec shellu a test.
2. **Restart z herního tlačítka.** Hra má vlastní tlačítko Restart (a klávesu `R`), ale kontrakt `GameServices` nemá, jak restart nahlásit shellu. Portál proto nedostane `level_restart`, když hráč restartuje ve hře (z pauzy a okna prohry ano). Návrh: `services.restarted()` nebo `services.requestRestart()`.
3. **Sdílený klíč `retry`.** Okno prohry a okno chyby startu používají stejný klíč, hra nemůže změnit text jednoho bez druhého. Návrh: oddělit klíče, nebo dovolit hře vlastní texty okna prohry.
4. **WebGL v CI.** (Ověřeno: WebKit + WebGL na Linuxu v CI funguje, PR #1 marble-turn.) README šablony uvádí, že WebKit + WebGL v CI neověřila. Výsledek prvního běhu CI hry (Three.js) doplnit do README šablony.
5. **Rozvržení titulu pro scénu hry.** `createTitleScene` (R7) dává hře host přes celou obrazovku, ale sloupec titulu je centrovaný svisle a hra nezná polohu názvu a tlačítek. Kostka Marble Turn proto zabírá jen asi 42 % výšky nad názvem a polohu názvu odhaduje z konstant (`titleName` v `src/marble/title.ts`). Návrh: hra může požádat o rozvržení „scéna nahoře / sloupec dole“ (na šířku „scéna vlevo / sloupec vpravo“, BRIEF §10 F), nebo shell hře předá obdélník volný pro scénu.
