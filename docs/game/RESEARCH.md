# Průzkum konkurence: Marble Turn (pracovně „Roll Cube“)

Stav k 8. 12. 2026. **[O]** = ověřeno ze zdroje (odkaz u bodu), **[E]** = můj odhad nebo úsudek.

Omezení: portály nemají veřejné vyhledávání ani počty hraní (CrazyGames `/search` a Poki `/search` vrátily jen navigaci nebo 404). Hry jsem hledal webovým vyhledáváním a otevřel jejich stránky. Komentáře hráčů portály ve stažené stránce neukazují, máme jen hodnocení a poměr like/dislike. Obecná data o portálech jsou v `../../../pruzkum/TRH-2026-12.md`.

## 1. Co je v žánru na portálech

Žánr „otoč bludiště, kulička se kutálí“ má na portálech skoro jen fyzikální hry na šikovnost. Diskrétní hádanku s řešičem, víc kuličkami a 3D tělesem jsem na CrazyGames ani Poki nenašel [O: výsledky hledání níže; E: že žádná taková neexistuje].

### Nejbližší konkurenti

| Hra | Kde | Mechanika | Co dělá dobře | Slabiny | Reklamy |
|---|---|---|---|---|---|
| **Golf Maze** (Nineties Games, 3/2026) | [CrazyGames](https://www.crazygames.com/game/golf-maze-ous) | Hráč tahem myši nebo prstu plynule otáčí celou plošinou a kulička se fyzikálně kutálí k jamce. Teleporty, trampolíny. | Hodnocení 8,7 z 1 220 hlasů, 1,1 tis. like / 128 dislike [O]. Funguje na mobilu na výšku i na šířku [O]. Jasný cíl „trefit jamku“. | Plynulá fyzika = šikovnost, ne plánování [E]. 2D plošina, žádný přechod přes hrany [E]. | Neuvedeno [O]. |
| **Labyrinth Puzzles** (Malani, 8/2026) | [CrazyGames](https://www.crazygames.com/game/labyrinth-puzzles) | 3D bludiště, hráč pošle kuličku směrem a ta jede až ke křižovatce. Uvádí „stovky ručně dělaných úrovní“. | 8,4 z 1 605 hlasů, 1,4 tis. like / 252 dislike [O]. Pravidlo „jede až na doraz“ se hráčům osvědčilo [E]. | Hráč ovládá kuličku, ne bludiště. Bez gravitace a bez víc kuliček [O/E]. | Neuvedeno [O]. |
| **Cube Story: Block Puzzle** (OldChild, 7/2026, předběžné vydání) | [CrazyGames](https://www.crazygames.com/game/cube-story-block-puzzle) (při ověření stránka vrátila 404, údaje z výsledku hledání) | 3D fyzikální hádanka: hráč přepíná gravitaci a otáčí bloky, aby dovedl kostku do cíle. Tahem se otáčí kamera. | Hodnocení 8,3 za posledních 6 měsíců [O]. Gravitace jako hlavní sloveso. | Fyzika (Unity), hráč ovládá několik věcí najednou: kameru, bloky i gravitaci [E]. | Neuvedeno. |
| **Maze Planet 3D** (DK Games, 2018) | [CrazyGames](https://www.crazygames.com/game/maze-planet-3d) | Kulička v 3D bludišti na stěnách „planety“, hráč ji řídí klávesami WASD. | 8,9 ze 7 405 hlasů, 6,5 tis. like [O]. Ukazuje, že 3D bludiště přes stěny hráče baví. | Jen počítač [O], ovládá se kulička, ne těleso. Starý vizuál [E]. | Neuvedeno. |
| **corolo: 3D Cube Maze Puzzle** (Ryo Takaoka, iOS, 2026) | [App Store](https://apps.apple.com/app/id6765526973) | Hráč táhnutím otáčí kostkou, „kulička vždy padá ke spodku obrazovky“. 30 úrovní na kostkách 3×3×3 až 5×5×5, pohled celkový nebo sledující kuličku. | Nejbližší myšlenka k naší hře: otočení tělesa = gravitace [O]. | Jedna kulička, jen 30 úrovní, otáčení tažením (z popisu nejde poznat, jestli po 90°) [O]. Recenze zatím žádné [O]. Není na portálech [E]. | Jednorázové nákupy [O]. |
| **Cubic Zone** (Alex Durrant, iOS, 2019) | [App Store](https://apps.apple.com/ca/app/cubic-zone/id1478893910) | „Otáčej hádankou a veď kuličku do cíle“, později víc kuliček a víc kostek, 36 neonových úrovní. | Víc kuliček jako zdroj obtížnosti [O]. | Placená (0,99 USD), bez hodnocení, poslední verze 2019 [O]. | Žádné, placená. |

Další nalezené, vzdálenější: Rolling In Gears (CrazyGames, kulička a ozubená kola), 3D Maze Control a RollMaze (crazygamesonline.com, jiný web než CrazyGames), Maze Rotate (toytheater.com, 2D otáčení bludiště), Rotate (Poki i CrazyGames, plošinovka s otáčením světa), Tilt Maze 3D, A Maze 3D, Twist Maze 3D (iOS, náklon telefonu). Zdroje: výsledky vyhledávání 8. 12. 2026 ([Poki Rotate](https://poki.com/en/g/rotate), [Maze Rotate](https://gamepix.com/play/maze-rotate), [3D Maze: Tilt Puzzle](https://apps.apple.com/us/app/-/id1471955173)).

Starší předloha samotné mechaniky je stolní hra **ThinkFun Tilt** a 2D „tilt“ hádanky: několik barevných kamenů na desce, náklon pošle všechny na doraz, každý má jít do své díry [O: [JayIsGames – Tilt](https://jayisgames.com/review/tilt.php), [Wolfram Tilt Puzzle](https://demonstrations.wolfram.com/TiltPuzzle/)]. Marble Turn přináší hlavně přenos na 3D těleso s přechodem přes hrany a 6 směry gravitace. Proto má být na portálovém náhledu úroveň, kde jsou kuličky aspoň na 2 stěnách a drážka vede přes hranu.

Fyzická předloha žánru je **Perplexus** (Spin Master): kulička v průhledné kouli, hráč koulí otáčí a vede kuličku po dráze. Oficiální webová verze neexistuje, jen komunitní projekt z roku 2016 [O: [Wikipedia/Wikiwand](https://wikiwand.com/en/articles/Perplexus), [html5gamedevs](https://www.html5gamedevs.com/topic/26697-perplexus-shadow-open-webgl-project/)].

### Co z toho plyne [E]
1. Hry s otáčením bludiště mají na CrazyGames slušné hodnocení (8,3–8,9). Hráči žánr znají, takže pravidlo pochopí rychle.
2. Všechny portálové hry stojí na plynulé fyzice a šikovnosti. Diskrétní hádanka „každé otočení je tah“ s řešitelnými úrovněmi a hvězdami za počet tahů tam chybí.
3. Víc kuliček najednou dělá jen malá placená iOS hra (Cubic Zone). Na portálech to nikdo nemá.
4. Nejbližší myšlenka (corolo) je mladá iOS hra bez recenzí a s jednou kuličkou. Musíme se odlišit viditelně: skleněná kostka s drážkami a barevné kuličky místo vnitřního bludiště, víc kuliček, propadla.

## 2. Srovnání s CubeAway / Tap Away 3D

Petr dřív zamítl „otáčení krychle jako herní tah (gravitace)“ s tím, že je to pro hráče stejné jako v CubeAway (`../../bludiste/docs/game/ZADANI-PRO-DESIGNERA.md`). Nové zadání otáčení jako tah výslovně chce. Tady je, čím se hraje jinak.

**CubeAway – 3DPuzzle / Arrow Cube Escape** (GOODROID, iOS a Android, 13. 3. 2026) [O: [App Store](https://apps.apple.com/app/id6760325543), [game-solver](https://game-solver.com/cubeaway-3dpuzzle/)]: krychle je pokrytá šipkami. Hráč krychlí volně otáčí, jen aby viděl, pak **ťukne na šipku** a ta vyjede ven, pokud jí nic nestojí v cestě. Hráči si stěžují, že se úrovně po čase opakují [O]. Monetizace: reklamy a „No Ads“ za 8,99 € [O].
**Tap Away 3D** (desítky klonů, např. Popcore, Hai Yen Nguyen Thi) [O: [App Store](https://apps.apple.com/us/app/-/id6449735991)]: stejné jádro, ťukání na bloky se šipkou, otáčení je jen pohled.

| | CubeAway / Tap Away 3D | Marble Turn |
|---|---|---|
| Co je tah | Ťuknutí na jeden objekt | Překlopení celé kostky o 90° (přejetí prstem) |
| Co dělá otáčení | Jen kamera, stav se nemění | Mění směr gravitace a pohne **všemi** kuličkami najednou |
| Co se hýbe | Jeden zvolený objekt | Všechny kuličky naráz, každá až na doraz, navzájem se blokují |
| Vratnost | Vyjetý blok je pryč, ale každé ťuknutí je nezávislé | Otočení jde vrátit, ale kuličky už ne: spadly jinam (gravitace je jednosměrná) |
| Na co hráč myslí | „Kterou šipku uvolnit jako první?“ | „Kterou stěnu udělat podlahou, aby kulička A dojela a B zůstala stát?“ |
| Chyba | Šipka narazí, ztráta života | Kulička spadne do propadla nebo se odkutálí daleko od cíle |
| Vzhled | Bílá krychle, černé šipky, plná plocha objektů | Skleněná kostka, barevné trubičkové drážky, 1–3 lesklé kuličky a jamky |

Podstatný rozdíl pro hráče: v CubeAway si vybírám **objekt**, tady si vybírám **směr** a následky dopadnou na všechno najednou. Hra je bližší klasickým „tilt“ hádankám (ThinkFun Tilt Maze, Perplexus) než tap-away žánru [E]. V náhledu je to vidět hned: kostka se překlopí a kuličky se rozjedou.

## 3. Srovnání s Parcel Pull (Petrova dřívější hra)

Parcel Pull: hráč klepne na okrajový magnet a **posune krabice v jedné řadě o jedno pole** (2D mřížka, desítky ovladačů na okrajích). Petra nebavilo, že delší úroveň byla jen delší, ne těžší.

Čím se Marble Turn hraje jinak:
- Hráč má vždy jen 4 volby (4 směry překlopení), ne seznam ovladačů. Obtížnost nevzniká délkou, ale tím, že jeden tah ovlivní všechny kuličky a že některé tahy jsou nevratné nebo končí v propadle.
- Pohyb je „až na doraz“, ne o jedno pole. Tah přinese velkou viditelnou změnu (kutálení přes stěny a hrany).
- Stav není vidět najednou z jedné plochy: kostka má 6 stěn a orientaci. Hloubka je prostorová (kudy kulička přejede přes hranu), ne pořadí v řadě.
- Riziko je přímé: propadlo = prohraný pokus. Hvězdy jsou za počet překlopení.

## 4. Volnost názvu

Ověřeno vyhledáváním 8. 12. 2026 (web, App Store, Steam, itch.io, CrazyGames, Poki) [O pro nalezené výsledky, E pro „neexistuje“]:
- **Roll Cube**: kolizní a generický. Existují „The Rolling Cube“ (novelgames), „Roll a Cube“ (2× itch.io, jedna je dokonce bludiště přes stěny kostky), „Rolling Cube 3D“ (Playgama), „Kube Roll“ (GamePix), „Cube Roller“ (itch.io). [Zdroj](https://da-pako.itch.io/roll-a-cube), [Playgama](https://playgama.com/game/rolling-cube-3d)
- **Tumble Cube**: obsazeno (iOS, 2026). [App Store](https://apps.apple.com/us/app/tumble-cube/id6761702601)
- **Quarter Turn**: obsazeno (itch.io plošinovka s otáčením gravitace). [itch.io](https://tedins.itch.io/quarter-turn)
- **Marble Turn**: žádná hra tohoto jména nenalezena (web ani obchody). Doporučeno, arbitr potvrdil, **k potvrzení Petrem** (`docs/decisions/LOG.md`). Před vydáním ověřit ještě ochrannou známku (EUIPO, USPTO), to jsem nedělal.
