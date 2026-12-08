# Marble Turn – prototyp (fáze P)

Nasazeno: https://petrstastny1.github.io/marble-turn/ · CI zelené na 8436510 · nemergováno.

## Obsah
- Skleněná kostka se překlápí o 90° přejetím, šipkami na obrazovce i klávesami; kuličky se kutálí po drážkách přes hrany do jamek své barvy, propadla znamenají prohru.
- 5 úrovní s 1 kuličkou + 1 úroveň se 2 kuličkami, ověřené řešičem šablony.
- Undo, Restart, počítadlo tahů a hvězdy, prohra s Retry, uložení postupu.
- Animace, zvuky a vibrace podle BRIEF §8; učení bez textu (ruka a pulzující šipka v úrovních 1–2, záblesk propadla v úrovni 3).
- Vzhled podle Petrových pravidel: srovnání s 10 schválenými hrami (`docs/design/COMPARISON.md`), světlá paleta, cíl a postup v HUD, ikonová tlačítka, úvodní scéna s kostkou a velké Play, obal (`docs/design/cover/`), kontrolní snímky (`docs/game/prototype-screens/`).
- Ze šablony: pravidlo celoobrazovkové reklamy, denní odměna při zavření okna, háček titulní scény. Build ~165 KB gzip.

## Kontroly
- WP1–WP4: kontroly + reviewer, WP4 i vizuální kontrola; vzhled schválil arbitr.
- Kontrola celku: reviewer našel 1 blocker (tah zadaný během Undo/úvodní animace visel ve frontě), opraven + 4 e2e; QA 15 scénářů bez blocker/major.

## K potvrzení Petrem
1. Vzhled a odchylky: kostka na titulu ~42 % výšky (víc nedovolí šablona, TEMPLATE-REQUESTS bod 5); na telefonu volné místo kolem kostky kvůli šipkám; „plná plocha“ řešena bohatší scénou.
2. Z návrhu: název Marble Turn, varianta pravidel, Undo zdarma s počítáním tahů do hvězd, meta progrese před fází F.

## Neověřeno
- Zvuk a vibrace na skutečném zařízení; skutečný dotyk v Safari/iPhonu; 60 fps a start na mobilu (kritéria fáze F); srážka kuliček jen unit testem časování.

## Otevřené body (minor)
- Překryv jamek na levé stěně v úrovni 6; restart tlačítkem se portálu nehlásí (kontrakt šablony); README je zatím návod šablony. Další v `docs/plan/STATUS.md`, požadavky na šablonu v `docs/plan/TEMPLATE-REQUESTS.md`.
