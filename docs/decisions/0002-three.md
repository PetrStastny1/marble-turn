# 0002 Three.js pro vykreslení hry

Datum: 2026-12-08. Stav: přijato (BRIEF §14, `LOG.md` „Technologie“).

## Rozhodnutí

| Co | Verze | Proč |
|---|---|---|
| three | 0.187.0 (přesně, `dependencies`) | Hra je 3D: skleněná kostka, kterou hráč překlápí, kuličky na všech 6 stěnách. Three.js je nejrozšířenější WebGL knihovna s dobrou podporou mobilů a s tree-shakingem při pojmenovaných importech. Verze ověřená `npm view three version` 2026-12-08. |
| @types/three | 0.187.0 (přesně, `devDependencies`) | Typy ke stejné verzi; `three` vlastní typy nedodává. |

Je to výjimka z doporučeného stacku her (`game-stack.md`: Canvas nebo Phaser). Canvas 2D by 3D kostku s průhledností a perspektivou musel kreslit ručně, Phaser je 2D.

Bez fyzikálního enginu: pohyb kuliček je dán diskrétními pravidly (BRIEF §3) v `src/marble/logic/`, vykreslení jen interpoluje výsledek tahu. Logika Three.js neimportuje (testuje se v Node bez WebGL).

## Důsledky

- Jen pojmenované importy (`import { Mesh } from 'three'`), `RoundedBoxGeometry` z `three/examples/jsm`.
- Velikost: minimální scéna Three.js 0.187 s Vite 8 změřená při návrhu na 133 KB gzip; cíl celého buildu ≤ 300 KB gzip (BRIEF §14, kritérium A12 měří WP3).
- WebGL ve WebKitu bez obrazovky v CI šablona zatím neověřila; ověřuje to první krok WP2 (`docs/plan/PLAN.md`).
- Verze je přesná, aktualizace jen vědomě s novým měřením velikosti a vizuální kontrolou.
