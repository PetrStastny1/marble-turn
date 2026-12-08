# Kontrolní snímky A8

Kritérium A8 z `docs/game/BRIEF.md` §15 A: úrovně 1, 5 a 6 na 1366×768, 844×390, 390×844 a 320×480 a k nim seznam. Snímky jsou z dev serveru (Chromium, `en-US`, `devicePixelRatio` 1) po otevření úrovně přes `window.__gameTestControl.openLevel(n)` a doběhnutí úvodní animace (`window.__marbleTest.idle()`), stav na začátku úrovně, po WP4 včetně opravy z vizuální kontroly (větší těleso podle nového vzorce BRIEF §9.4, sytější drážky, klidné pozadí). Pořízeno 2026-12-08.

Body seznamu:

- **K** – kuličky na zadních stěnách i na podlaze jsou vidět celé (nezakryté sklem ani drážkou).
- **J** – jamky na zadních stěnách i na podlaze jsou vidět.
- **Z** – jamky jsou rozlišené znakem (red plná, blue vodorovný pruh, yellow tečka; v prototypu jen red a blue).
- **P** – podlaha je podbarvená (dlaždice po polích).
- **O** – šipky ani HUD (pauza, postup a hvězdy, tahy, cíl, Undo, Restart) nejsou oříznuté ani se nepřekrývají.

| Snímek | K | J | Z | P | O | Poznámka |
|---|---|---|---|---|---|---|
| `level-1.1366x768.png` | ano | ano | ano | ano | ano | Kulička nahoře, plná červená jamka na levé stěně, drážka mezi nimi. |
| `level-1.844x390.png` | ano | ano | ano | ano | ano | Cíl pod postupem vlevo, Undo a Restart v pravém sloupci. |
| `level-1.390x844.png` | ano | ano | ano | ano | ano | Cíl vpravo nahoře vedle postupu. |
| `level-1.320x480.png` | ano | ano | ano | ano | ano | Tahy na jednom řádku vedle cíle. |
| `level-5.1366x768.png` | ano | ano | ano | ano | ano | Jamka nahoře vzadu a tři propadla s vírem viditelné přes drážky. |
| `level-5.844x390.png` | ano | ano | ano | ano | ano | |
| `level-5.390x844.png` | ano | ano | ano | ano | ano | |
| `level-5.320x480.png` | ano | ano | ano | ano | ano | |
| `level-6.1366x768.png` | ano | ano | ano | ano | ano | Modrá kulička nahoře vzadu, jamky red (plná) a blue (pruh), propadlo na podlaze. |
| `level-6.844x390.png` | ano | ano | ano | ano | ano | Cíl se dvěma kuličkami pod postupem. |
| `level-6.390x844.png` | ano | ano | ano | ano | ano | |
| `level-6.320x480.png` | ano | ano | ano | ano | ano | Nejmenší rozměr: cíl se dvěma kuličkami a tahy se vejdou vedle sebe. |

Ořez na 320×480 (tahy se zalamovaly pod kapslí cíle) je opravený: místo pro kapsli se počítá z počtu kuliček úrovně (`--goal-count` v `src/marble/render/hud.css`). Že šipky, Undo a Restart leží uvnitř herní plochy a stav nad horní šipkou, ověřuje i e2e `the arrows stand around the body, clear of the HUD, at the smallest supported size`. Šipky stojí po zvětšení tělesa 4 px od kružnice opsané a 4 px od okraje plochy; žádná se neořízne ani nepřekryje HUD.
