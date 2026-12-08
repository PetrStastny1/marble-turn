# Marble Turn (pracovně „Roll Cube“)

Název „Marble Turn“ je k potvrzení Petrem (`docs/decisions/LOG.md`). Podklady: `RESEARCH.md`, `CONCEPTS.md`, `PROTOTYPE.md`, data prototypu `prototype-levels.json`.

## Zadání od Petra

> A) 3D bludiště s kuličkami (pracovně „Roll Cube“) – první hra postavená na šabloně
> - Princip: hráč otáčí 3D objektem (kostka, později další tvary – hranol, osmistěn, „L“ z kostek…), kulička se gravitací kutálí po stěnách a přes hrany, k cíli ji dovede správné pořadí otočení. Víc kuliček najednou = vyšší obtížnost (každá do svého cíle, mohou si překážet).
> - Udělej průzkum konkurence na CrazyGames a Poki (tilt maze, Perplexus, rotating cube puzzle apod.) a navrhni, čím bude naše hra odlišná. Musí být originální, ne klon.
> - Navrhni pravidla (diskrétní otočení o 90° vs. plynulé naklánění – doporuč a zdůvodni), prvky obtížnosti (víc kuliček, propadla, jednosměrné průchody, spínače…), ovládání myš/dotyk/klávesnice, technologii (Three.js nebo podobně, výkon na mobilu, velikost buildu), styl grafiky a jak se bude generovat a ověřovat aspoň 100 úrovní (řešič, křivka obtížnosti, kdy přichází nové tvary a prvky).
> - Výstup: BRIEF návrh + hratelný prototyp s 5 úrovněmi na kostce a 1 úrovní se 2 kuličkami, nasazený na github.io. Pošli mi odkaz a čekej na OK.

Obecné Petrovy podmínky: logická/casual hádanková hra pro CrazyGames/Poki, pravidla pochopitelná do 10 s bez textového návodu, aspoň 100 úrovní generovaných a ověřených řešičem seřazených podle obtížnosti s plynulou křivkou, průběžně nové prvky, dotažený vizuál/odezva/zvuky/animace, žádná akce ani multiplayer.

**Dvě fáze stavby.** Fáze P (prototyp) staví jen to, co je v §15 A: 6 úrovní, nasazení na github.io, pak čekat na Petrovo OK. Fáze F (plná hra) staví zbytek podle §15 B až po Petrově OK. Kde se fáze liší, je to u bodu napsané.

## 1. Shrnutí

- **Pitch:** Přejeď prstem a skleněná kostka se překlopí. Kuličky se skutálejí po drážkách přes hrany a každá musí dojet do jamky své barvy, aniž by spadla do propadla.
- **Žánr a konkurenti:** logická 3D hádanka typu „tilt maze“. Nejbližší jsou Golf Maze, Labyrinth Puzzles, Cube Story (CrazyGames), corolo a Cubic Zone (iOS), z jiného žánru CubeAway a Tap Away 3D. Viz `RESEARCH.md` §1–2.
- **Čím se lišíme:** Na portálech jsou jen plynulé fyzikální hry na šikovnost. Marble Turn je diskrétní: jeden tah = překlopení o 90°, všechno je deterministické a každá úroveň je ověřená řešičem. Pohne se vždy všemi kuličkami najednou, ty se navzájem blokují a zapadají každá do své jamky. Kostka je skleněná, takže vidíš všech 6 stěn. Proti CubeAway: tam ťukáš na objekty a otáčení je jen pohled. Tady je otočení jediný tah a mění gravitaci pro všechno.
- **Cílový hráč a sezení:** příležitostný hráč hádanek 12+, sezení 3–10 minut, úroveň 20–120 s.
- **Platforma:** HTML5 pro CrazyGames a Poki, desktop i mobil, na výšku i na šířku. Angličtina (hlavní) a čeština podle šablony.

## 2. Herní smyčky

- **Tah (≈1 s):** Hráč přejede prstem nebo myší, ťukne na šipku nebo stiskne klávesu. Kostka se za 240 ms překlopí na tu stranu. Kuličky pak naráz sjedou po drážkách až na doraz (70 ms na pole, nejvýš 600 ms). Zapadnutí do jamky má vlastní záblesk a zvuk, pád do propadla vlastní animaci.
- **Úroveň (20–120 s):** Hráč vidí kostku ve výchozí poloze, kuličky, jamky a propadla. Zkouší překlápět, vrací tahy (Undo) a hledá pořadí. Výhra: poslední kulička zapadne a kostka udělá oslavnou otočku. Pak okno výsledku s hvězdami. Prohra: kulička spadne do propadla.
- **Návrat (dny):** 3 hvězdy za každou úroveň (počet tahů), nové prvky a tvary těles v pevných intervalech (§5.3), denní odměna a mince ze šablony. Za mince v plné hře nic nekupuješ (viz §16, k rozhodnutí Petrem).

## 3. Pravidla

### 3.1 Herní objekty
- **Těleso:** sjednocení jednotkových krychlí („voxelů“) na celočíselné mřížce. Fáze P: jen kostka 1 voxel. Každá stěna voxelu, která nesousedí s jiným voxelem tělesa, je rozdělená na `k × k` polí (`k` = `cellsPerEdge`, kostka v P má `k = 3`). Těleso je skleněné.
- **Pole:** jedno políčko povrchu, má střed (3D bod) a vnější normálu (jedna z `±x, ±y, ±z`). Pole je **vodorovné**, když je jeho normála rovnoběžná s gravitací (horní nebo spodní stěna v aktuální poloze). Jinak je **svislé**.
- **Drážka:** spojení dvou sousedních polí (§3.3), i přes hranu. Kulička se pohybuje jen po drážkách. Pole bez drážky je jen sklo.
- **Kulička:** barva `red`, `blue` nebo `yellow` (nejvýš 3 v úrovni, každá barva nejvýš jednou). Stojí vždy na jednom poli, na poli je nejvýš jedna kulička.
- **Jamka:** pole s barvou. V úrovni je přesně jedna jamka na každou barvu kuličky. Cizí kuličkou se jamka chová jako obyčejné pole (kulička přes ni přejede nebo na ní zastaví). Po zapadnutí „své“ kuličky je jamka zaplněná a dál se chová jako obyčejné pole.
- **Propadlo:** pole. Kulička, která na něj vjede, spadne a pokus je prohraný.
- Prvky plné hry (fáze F, zavádí je §5.3):
  - **Jednosměrka:** drážka se šipkou, projede se jen ve směru `from → to`.
  - **Brzda:** pole s kroužkem. Kulička, která na brzdu vjede pohybem, na ní zastaví, i když je pole svislé. Kulička, která na brzdě stojí, z ní v dalším tahu normálně odjede.
  - **Spínač a závora:** spínač je pole, závora je drážka se stavem otevřeno/zavřeno. Každé vjetí kuličky na spínač (i průjezd) přepne všechny závory toho spínače. Přepnutí se projeví až po dokončení celého tahu (§3.4 krok 5).

### 3.2 Souřadnice a poloha
- Souřadnice tělesa: osa `x` doprava, `y` nahoru, `z` k hráči, jednotka = 1 pole (voxel má hranu `k`). Ve výchozí poloze je souřadný systém tělesa totožný se světem: `+y` je nahoře, `+z` vpředu (k hráči), `+x` vpravo.
- Poloha tělesa je rotace `R` (matice 3 × 3 s prvky −1/0/1), výchozí `R = I`. Gravitace ve světě je `(0, −1, 0)`. V souřadnicích tělesa je `g = Rᵀ · (0, −1, 0)`.
- Kamera je pevná (§9.4), takže hráč vidí, jak se těleso převrací. Kamera se nikdy neotáčí.

### 3.3 Sousední pole (pohyb o jedno pole ve směru `d`)
Pole má střed `c` a normálu `n`. Směr `d` je jednotkový vektor kolmý na `n`. Voxel pole je `v = floor((c − n/2) / k)`. Další pole se určí v tomto pořadí:
1. **Uvnitř stěny:** když `c + d` leží na téže stěně voxelu (souřadnice ve směru `d` zůstane uvnitř voxelu), je další pole `(c + d, n)`.
2. **Vnitřní hrana (konkávní):** když voxel `v + d_vox + n_vox` patří k tělesu (`d_vox`, `n_vox` jsou jednotkové kroky mezi voxely), je další pole `(c + d/2 + n/2, −d)`.
3. **Rovná návaznost:** jinak když voxel `v + d_vox` patří k tělesu, je další pole `(c + d, n)` (stěna pokračuje na sousedním voxelu).
4. **Vnější hrana (konvexní):** jinak je další pole `(c + d/2 − n/2, d)`.

U kostky (fáze P) nastává jen 1 a 4.

### 3.4 Tah: překlopení
Hráč zvolí směr `left`, `right`, `up` nebo `down` (směr na obrazovce, kam mají kuličky jet). Vyhodnocení:
1. **Otočení:** `R ← T · R`, kde `T` je rotace světa o 90°:
   - `down`: kolem osy `x` o +90°, `T = [[1,0,0],[0,0,−1],[0,1,0]]` (horní stěna jde k hráči, přední stěna dolů),
   - `up`: kolem `x` o −90°, `T = [[1,0,0],[0,0,1],[0,−1,0]]` (horní dozadu, zadní dolů),
   - `right`: kolem `z` o −90°, `T = [[0,1,0],[−1,0,0],[0,0,1]]` (horní doprava, pravá dolů),
   - `left`: kolem `z` o +90°, `T = [[0,−1,0],[1,0,0],[0,0,1]]` (horní doleva, levá dolů).
   Stěna, ke které hráč táhne, se stane podlahou.
2. **Nová gravitace:** `g = Rᵀ · (0, −1, 0)`.
3. **Pořadí kuliček:** od nejníže položené: podle `c · g` sestupně, při shodě v pořadí `red`, `blue`, `yellow`.
4. **Pohyb každé kuličky** (postupně v tomto pořadí, už posunuté kuličky jsou překážky):
   - a) Stojí-li na vodorovném poli, nepohne se.
   - b) Stojí-li na brzdě, na kterou v tomto tahu vjela pohybem, zastaví.
   - c) Další pole = soused ve směru `g` (§3.3). Když mezi poli není drážka, drážka je jednosměrka proti směru, závora je zavřená, nebo na dalším poli stojí kulička, zastaví.
   - d) Jinak se přesune na další pole.
   - e) Je-li to propadlo, kulička spadne (zmizí) a tah je prohraný. Ostatní kuličky se dál vyhodnotí normálně, kvůli animaci.
   - f) Je-li to jamka její barvy, kulička zapadne (zmizí, pole se uvolní). Je-li to spínač, zapamatuj si přepnutí.
   - g) Je-li nové pole vodorovné (kulička přejela hranu na podlahu nebo na strop), zastaví. Jinak pokračuj bodem b.
5. **Spínače:** každá zapamatovaná aktivace přepne závory svého spínače (dvě aktivace = beze změny).
6. **Konec:** propadla kulička → prohra. Jinak, nezbývá žádná kulička → výhra. Jinak hráč pokračuje.

Kulička se nikdy nepohne proti gravitaci a na vodorovné stěně stojí. Proto po vrácení otočení nedojede zpátky. Na tom stojí celá hádanka.

Tah, který žádnou kuličkou nepohne, je platný tah: otočí těleso a počítá se.

### 3.5 Výhra, prohra, zaseknutí
- **Výhra:** všechny kuličky zapadly. `reportOutcome({ kind: 'won', level, stars, score: tahy })`.
- **Prohra:** kulička spadla do propadla. Animace pádu 500 ms, pak okno prohry (šablona přes `reportOutcome({ kind: 'lost' })`) s tlačítky „Retry“ (restart) a ve fázi F i „Rewind“ (§12). Ve fázi P jen „Retry“.
- **Tichá slepá ulička neexistuje.** Generátor a ověření úrovní zaručí, že z každého dosažitelného stavu bez propadnutí jde vyhrát (rozhodnutí arbitra, `LOG.md`). Hra proto za běhu nic nehledá.
- **Undo:** vrátí poslední tah (polohu tělesa i kuličky, zapadlé kuličky se vrátí na pole, ze kterého zapadly). Bez omezení, zdarma. **Počítadlo tahů se nevrací** (Undo stojí hvězdy, ne pokus). Na prohraném pokusu Undo není.
- **Restart:** výchozí stav, počítadlo 0, historie smazaná.
- **Nápověda** (fáze F, §12): ukáže další tah uloženého řešení. Když aktuální stav neleží na cestě uloženého řešení, hra nejdřív animovaně vrátí tahy (Undo) do posledního stavu z historie, který na cestě leží (nebo na začátek), a pak ukáže šipku. Shoda se porovnává klíčem stavu (§5.1).

### 3.6 Okrajové případy

| Situace | Co se stane |
|---|---|
| Dvě kuličky padají do téhož pole (roh spodní stěny sousedí se dvěma svislými stěnami) | První podle pořadí z §3.4 krok 3 pole obsadí, druhá zastaví před ním. |
| Kulička je přímo nad druhou ve stejné drážce | Spodní se vyhodnotí první. Horní dojede těsně za ni, nebo až do místa, které spodní uvolnila zapadnutím. |
| Kulička přejede přes cizí jamku | Jede dál, jamka se nemění. |
| Kulička zastaví na cizí jamce | Stojí tam. Na zapadnutí nemá vliv. |
| Kulička přejede hranu na stěnu, která je teď strop | Nemůže nastat: kulička jede jen ve směru `g`, takže přes hranu vždy přejede na stěnu s normálou `g` (podlaha). Na strop se dostane jen tak, že stála na stěně, která se překlopením stala stropem. Tam pak stojí. |
| Tah, kterým se nic nepohne | Těleso se otočí, tah se počítá, zvuk „tick“ bez kutálení. |
| Kulička vjede na propadlo a zároveň jiná zapadne do jamky v témže tahu | Prohra má přednost, výhra se nevyhodnotí. |
| Poslední kulička zapadne | Výhra hned po animaci tahu. Okno výsledku po oslavě (900 ms). |
| Spínač aktivovaný dvakrát v jednom tahu | Závory beze změny (§3.4 krok 5). |
| Kulička stojí na brzdě a v dalším tahu je pole svislé ve směru odjezdu | Odjede (brzda zastavuje jen při vjetí). |
| Startovní pozice kuličky | Vždy klidová: buď vodorovné pole, nebo pod ní ve směru výchozí gravitace `(0,−1,0)` není průjezdná drážka nebo stojí kulička. Hlídá generátor i `levels:verify`. |

## 4. Ovládání

| Akce | Myš | Dotyk | Klávesnice |
|---|---|---|---|
| Překlopit | Tah myší kdekoli v herní ploše | Přejetí prstem kdekoli v herní ploše | Šipky nebo WASD |
| Překlopit (alternativa) | Klik na jednu ze 4 šipek kolem tělesa | Ťuknutí na šipku | – |
| Undo | Tlačítko Undo | Tlačítko Undo | `Z`, `Backspace` |
| Restart | Tlačítko Restart | Tlačítko Restart | `R` |
| Nápověda (F) | Tlačítko Hint | Tlačítko Hint | `H` |
| Pauza | Tlačítko pauzy šablony | dtto | `Esc` (šablona) |

- **Gesto:** stisk a posun aspoň 24 CSS px do 700 ms. Směr určí delší ze složek posunu. Kratší nebo pomalejší pohyb se ignoruje. Při `pointercancel` nebo opuštění okna se gesto zahodí. Jedno gesto = nejvýš jeden tah.
- **Šipky na obrazovce:** 4 kruhová tlačítka 56 × 56 px (zásah aspoň 48 × 48), vlevo, vpravo, nad a pod tělesem, 16 px od obrysu tělesa. Ikona ukazuje směr. Mají `aria-label` (např. „Tip right“ / „Překlopit doprava“).
- **Tlačítka HUD:** Undo, Restart, (F) Hint, každé 48 × 48 px, s textovým popiskem pro čtečku.
- **Během animace tahu** se vstup neprovede. Vstup v posledních 150 ms animace se uloží jako jediný čekající tah a provede se hned po ní. Další vstupy se zahodí. Dvojklik nebo rychlé dvojí přejetí tedy udělá nejvýš 2 tahy, nikdy víc.
- Nic není jen na hover. Hover jen zvýrazní šipku.

## 5. Úrovně a obtížnost

### 5.1 Formát dat úrovně

Dodané úrovně jsou pole `DeliveredLevel<Level, Move>` šablony (`tools/levels/contract.ts`) v `src/marble/levels/levels.json`. `Move` = `"left" | "right" | "up" | "down"`.

```ts
type Color = 'red' | 'blue' | 'yellow'
/** "<normála>@<2·cx>,<2·cy>,<2·cz>": normála "+x"…"-z", střed pole v souřadnicích §3.2 vynásobený 2 (celá čísla). */
type CellId = string
/** Dvojice polí seřazená podle řetězce a spojená "|", např. "+y@3,6,3|+y@3,6,5". */
type GrooveId = string
interface Level {
  body: { kind: 'cube'; size: number } // size = k, 1 voxel na [0,k]^3
      | { kind: 'polycube'; cellsPerEdge: number; voxels: [number, number, number][] }
  grooves: GrooveId[]           // seřazené
  marbles: Partial<Record<Color, CellId>>
  holes: Partial<Record<Color, CellId>> // stejné barvy jako marbles
  traps: CellId[]
  oneWay?: { from: CellId; to: CellId }[]  // každá musí být i v grooves
  brakes?: CellId[]
  switches?: { cell: CellId; gates: GrooveId[] }[]
  closedGates?: GrooveId[]      // závory zavřené na začátku
}
```

- Příklad pole: horní střed kostky `size: 3` má střed `(1.5, 3, 1.5)` a normálu `+y`, takže `"+y@3,6,3"`.
- **Klíč stavu** (`Puzzle.key`): `g` (např. `"0,-1,0"`) + pozice kuliček v pořadí barev + stav závor + příznak prohry. Otočení kolem svislé osy se do klíče nepočítá (nemění chování), viz `PROTOTYPE.md`.
- **`fingerprint`:** nejmenší řetězec úrovně přes všech 48 symetrií krychle (24 otočení × zrcadlení) a všechny přebarvení kuliček. U polycube jen symetrie, které těleso převedou samo na sebe.
- **`elements`:** `trap`, `marble2`, `oneWay`, `brake`, `prism`, `switch`, `cube4`, `lshape`, `marble3`.

### 5.2 Úrovně prototypu (fáze P)

Přesná data jsou v `docs/game/prototype-levels.json` (6 položek ve formátu výše, s řešením a metrikami). Stavba je zkopíruje do `src/marble/levels/levels.json` a `levels:verify` je musí potvrdit beze změny řešení. Souhrn:

| # | Účel | Kuličky | Propadla | Drážky | Nejkratší řešení | Riskantní kroky |
|---|---|---|---|---|---|---|
| 1 | tah = kuličky jedou tam, kam táhnu | 1 | 0 | 2 | `down` | 0 |
| 2 | přes hranu a zpět | 1 | 0 | 5 | `right left` | 0 |
| 3 | propadlo | 1 | 1 | 6 | `down left down left` | 1 |
| 4 | těžká | 1 | 2 | 26 | `right down left down right up up left` | 3 |
| 5 | nejtěžší | 1 | 3 | 55 | 11 tahů | 4 |
| 6 | 2 kuličky (modrá 2× zastaví o červenou) | 2 | 1 | 43 | 10 tahů | 2 |

Plná hra (F) začíná těmito úrovněmi 1–3. Úrovně 4–6 z prototypu se v plné hře zařadí podle obtížnosti (podle vzorce §5.3 odhadem kolem úrovní 12, 24 a 20). Úrovně 4–15 plné hry vybere generátor podle §5.3–5.5, aby seděly do křivky. Konkrétní data tu proto nejsou. Ruční úpravy generovaných úrovní nejsou povolené.

### 5.3 Křivka a plán nových prvků (fáze F, 120 úrovní)

Nejvýš jeden nový prvek na úroveň. Úroveň, která prvek zavádí, je krátká (řešení ≤ 4 tahy) a jiné nové věci nemá.

| Úrovně | Těleso | Nový prvek (zavádí první úroveň bloku) | Kuličky | Délka řešení | Riskantní kroky min. |
|---|---|---|---|---|---|
| 1–3 | kostka 3 | tah, přes hranu, `trap` (úr. 3) | 1 | 1–4 | 0–1 |
| 4–12 | kostka 3 | – | 1 | 3–8 | 1–3 |
| 13–24 | kostka 3 | `marble2` | 2 | 3–9 | 1–3 |
| 25–36 | kostka 3 | `oneWay` | 1–2 | 4–10 | 2–3 |
| 37–48 | kostka 3 | `brake` | 1–2 | 4–10 | 2–4 |
| 49–60 | hranol 1×1×2 voxely, `k = 3` | `prism` | 1–2 | 4–11 | 2–4 |
| 61–72 | kostka 3 nebo hranol | `switch` | 1–2 | 5–12 | 2–4 |
| 73–84 | kostka 4 (`k = 4`) | `cube4` | 1–2 | 5–12 | 3–5 |
| 85–96 | „L“ ze 3 voxelů, `k = 3` | `lshape` | 1–2 | 5–12 | 3–5 |
| 97–120 | všechna tělesa | `marble3` (úr. 97) | 2–3 | 6–14 | 3–6 |

Pro šablonu: `ElementPlan.order` = `['trap','marble2','oneWay','brake','prism','switch','cube4','lshape','marble3']`, `practiceLevels = 11`. Po úrovni se zavedením obtížnost klesne na začátek pásma a během bloku roste (pila). Každá 12. úroveň (12, 24, …) je nejtěžší z bloku.

**Obtížnost** (`LevelGame.difficulty`, první nastavení, doladí test s lidmi):
`d = solutionLength + 2·riskySteps + 0.5·costlySteps + 3·(kuličky − 1) + 0.5·log2(states) − min(shortestSolutions − 1, 3)`.
- `riskySteps`: počet kroků nejkratšího řešení, kde aspoň jeden jiný tah vede do propadla.
- `costlySteps`: počet kroků, kde jiný tah vede do propadla nebo prodlouží řešení o ≥ 2 tahy.
- Obě metriky počítá hra ve své implementaci `difficulty` z vlastního průchodu (šablonové `DifficultyMetrics` je nemají). Pokud to obecné nástroje nedovolí, rozšíří se kontrakt přes manažera šablony.

Plynulost: rozdíl `d` mezi sousedními úrovněmi v rámci bloku ≤ 3, přes hranici bloku je pokles povolený.

### 5.4 Generátor (fáze F)

- `candidate(random, elements)`: vybere těleso podle bloku. Každou možnou drážku (dvojice sousedních polí) zapne s pravděpodobností `p` podle tabulky §5.5. Na pole s drážkou rozmístí jamky, propadla a prvky, pak kuličky na klidová pole (§3.6). Žádné pole nemá dva objekty.
- Po vyřešení **odstraní drážky, kterými v žádném dosažitelném stavu žádná kulička neprojede**, a propadla na polích bez drážky. Úroveň se tím nezmění a je čitelnější (ověřeno v prototypu).
- Determinismus: `Random` ze seedu (šablona). Seed každého bloku je v `tools/marble/seeds.json`, stejný seed = stejné úrovně.
- Rychlost: klíč stavu jako celé číslo (index `g` × pozice kuliček), ne řetězec. Prototyp v Node s řetězci zvládl 2 kuličky (do ~4 200 stavů) do 0,2 s na kandidáta, 3 kuličky (64 000 stavů) ~8 s na kandidáta. U 3 kuliček je přijato jen ~1 ze 60 kandidátů, proto rychlý klíč a víc pokusů.

### 5.5 Validace (každá dodaná úroveň)

- Řešič: `kind: 'solved'` v `maxStates = 500 000`.
- **0 tichých slepých stavů** (§3.5).
- Délka řešení a riskantní kroky podle §5.3.
- `shortestSolutions ≤ 6` (méně = méně náhodného zásahu).
- Kulička v nejkratším řešení projede aspoň 3 stěny (od úrovně 4 aspoň 4).
- Úrovně se 2+ kuličkami: v nejkratším řešení aspoň 1 krok, kdy kulička zastaví o jinou kuličku, a první kulička zapadne nejdřív v druhé polovině řešení.
- Strop drážek pro čitelnost: kostka 3 nejvýš 45 drážek do úrovně 36, pak 65. Kostka 4 nejvýš 90. Hustota `p` = 0,15–0,2 (úr. 1–12), 0,25–0,3 (13–72), 0,3 (73+).
- Startovní stav není vyřešený a žádná kulička nezačíná na jamce ani na propadle.
- Unikátní `fingerprint` v celé kampani.

## 6. Učení hry

- **Úroveň 1:** po 1,5 s nečinnosti se objeví animovaná ruka (SVG), která přejede dolů, a šipka dolů pulzuje (scale 1 → 1,15, 600 ms, opakuje). Zmizí po prvním tahu. Text žádný.
- **Úroveň 2:** ruka ukáže `right` a po prvním tahu `left`, jen když hráč 4 s nic neudělá.
- **Úroveň 3:** propadlo na začátku úrovně 2× krátce zabliká fialovým okrajem (2 × 300 ms). Žádná ruka.
- **Zavedení prvku (F):** na začátku úrovně kamera nic nedělá, jen kolem nového prvku 3× pulzuje kroužek (400 ms) a vedle se na 2 s ukáže štítek nejvýš 2 slova (`One way` / `Jednosměrka`, `Brake` / `Brzda`, `Switch` / `Spínač`, `New shape` / `Nový tvar`, `Second marble` / `Druhá kulička`, `Third marble` / `Třetí kulička`).
- Hvězdy a počítadlo tahů vidí hráč od úrovně 1: „Tahy: 3 / 3★ 4“ (§7).

## 7. Skóre a odměny

- `L` = délka nejkratšího řešení úrovně (`metrics.solutionLength`), `t` = provedené tahy (včetně vrácených přes Undo).
- 3 hvězdy: `t ≤ L`. 2 hvězdy: `t ≤ L + max(2, ceil(L / 2))`. 1 hvězda: výhra s víc tahy.
- `score` = `t`, `betterScore: 'lower'`.
- HUD ukazuje `t` a hranici pro 3 hvězdy, např. `Moves: 5 · ★★★ 8` / `Tahy: 5 · ★★★ 8` (text bez skloňování podle šablony).
- Odemykání: úroveň `n+1` po výhře úrovně `n` (šablona). Mince: jen denní odměna ze šablony. Za co je utrácet, viz §16 a §17.

## 8. Pocit ze hry

| Událost | Animace (ms, easing) | Zvuk | Vibrace |
|---|---|---|---|
| Překlopení | rotace 90° kolem hrany středu, 240 ms, `easeInOutCubic`, na konci dosednutí 80 ms (scale 1,00 → 0,98 → 1,00) | `whoosh` krátký (syntéza, šum + pásmová propust, 120 ms) | 10 ms |
| Kutálení kuličky | 70 ms na pole, celkem nejvýš 600 ms (zrychlí se), `easeInQuad` první pole, pak lineárně; kulička se otáčí podle ujeté dráhy | `roll` (šum, hlasitost podle délky) | – |
| Přejezd hrany | trajektorie po čtvrtkruhu poloměru 0,5 pole | – | – |
| Zastavení o zarážku | odraz 60 ms (o 0,08 pole zpět a zpět) | `tick` | – |
| Zastavení o kuličku | obě se lehce zhoupnou 60 ms | `clack` (dva sinusy 900 a 1 300 Hz, 40 ms) | 8 ms |
| Zapadnutí do jamky | kulička klesne a zmenší se na 0 za 260 ms `easeInBack`, jamka se zaplní barvou, kruh světla 400 ms | `chime` (stoupající tón podle barvy: red C5, blue E5, yellow G5) | 25 ms |
| Pád do propadla | kulička se točí a mizí do středu 500 ms `easeInCubic`, propadlo pulzuje fialově, celá scéna ztmavne o 20 % | `drop` (klesající tón 400 → 80 Hz, 450 ms) | 2 × 40 ms |
| Výhra | těleso udělá 1 otočku kolem svislé osy 700 ms `easeOutBack`, konfety v barvách kuliček (24 částic, 900 ms) | `win` (arpeggio) | 30 ms |
| Undo | zpětná animace tahu zrychleně, 160 ms | `undo` (krátký opačný whoosh) | – |
| Nepovolený vstup (během animace) | nic | nic | – |
| Klik na šipku | tlačítko scale 0,92 na 80 ms | `tap` šablony | – |

Při `prefersReducedMotion()` se rotace zkrátí na 120 ms, kutálení na 40 ms/pole, bez konfet, bez dosednutí.

Zvuky: šablona má syntetické efekty (`Effect` v `src/audio/contract.ts`). Chybějící (`whoosh`, `roll`, `clack`, `chime`, `drop`) se přidají do šablonového seznamu efektů přes manažera šablony, nebo jako vlastní syntéza hry. Rozhodne stavba, zapíše do `LOG.md`.

## 9. Vizuální styl

Čistý, světlý, „hmatatelný“ styl inspirovaný Apple: skleněná kostka, lesklé kuličky, měkké světlo. Žádné textury ani cizí grafika.

### 9.1 Paleta

| Prvek | Barva |
|---|---|
| Pozadí (gradient shora dolů) | `#EEF3FA` → `#DCE6F5` |
| Sklo kostky | `#FFFFFF`, opacity 0,16, hrany a zaoblení (poloměr 0,12 pole) `#FFFFFF` opacity 0,55 |
| Drážky (trubičky) | `#8FA3BF`, poloměr 0,09 pole, na zadních stěnách přirozeně tlumené sklem |
| Kulička red / hole red | `#FF4D5E` |
| Kulička blue / hole blue | `#2E7CF6` |
| Kulička yellow / hole yellow | `#FFC21A` |
| Propadlo | `#1B1F2A` s okrajem `#6B4EFF` |
| Jednosměrka (šipka na drážce) | `#1D2433` 70 % |
| Brzda | kroužek `#4A5568` |
| Spínač / závora | `#1F6FE5` (otevřeno), `#9AA6B8` (zavřeno) |
| Text | `#1D2433` (kontrast s pozadím 12,3–13,9 : 1) |
| Vedlejší text | `#4A5568` (6,75 : 1) |
| Primární tlačítko | `#1A62D6`, bílý text (5,58 : 1) |

**Barvoslepost:** jamka i kulička mají kromě barvy znak. Red = plná, blue = vodorovný pruh, yellow = tečka (na kuličce jako světlejší kresba, v jamce jako vyražený symbol).

### 9.2 Písmo
Systémové: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Žádné webové písmo.

### 9.3 Tvary a světlo
- Kostka: zaoblená skleněná kostka, pod ní měkký stín (radiální gradient na rovině, opacity 0,18).
- Kuličky: koule poloměr 0,32 pole, `MeshStandardMaterial` roughness 0,25, metalness 0,1, jedno bodové odlesky ze směrového světla.
- Jamka: prohlubeň (prstenec + tmavší disk) v barvě kuličky. Propadlo: černý disk s fialovým prstencem a jemným vírem (rotace textury 4 s/otáčka).
- Světla: `HemisphereLight` (nebe `#FFFFFF`, zem `#B8C4D6`, 1,2) a `DirectionalLight` (`#FFFFFF`, 1,6) z (3, 5, 4). Bez stínů ze světla.
- Bližší stěny jsou vidět přímo, vzdálenější skrz sklo. Kuličky a jamky na vzdálenějších stěnách zůstávají plně barevné, jen je překryje sklo (opacity 0,16), takže jsou o něco světlejší. To je hloubková nápověda.

### 9.4 Kamera a rozvržení
- Perspektivní kamera, zorné pole 30°, dívá se na střed tělesa ze směru, který je od osy `+z` otočený o 30° doprava a o 28° nahoru. Těleso zabere 70 % kratší strany herní plochy (podle opsané koule). Při změně velikosti se přepočítá, nic se neořízne.
- Na výšku: HUD nahoře (číslo úrovně, tahy a hranice hvězd), těleso uprostřed se 4 šipkami, dole tlačítka Undo, Restart, (F) Hint.
- Na šířku: těleso uprostřed, HUD vlevo nahoře, tlačítka v pravém sloupci.
- Nejmenší podporované rozlišení: 320 × 480 CSS px (na výšku) a 480 × 320 (na šířku).

```
Na výšku (390×844)               Na šířku (844×390)
┌───────────────────────┐        ┌──────────────────────────────────────┐
│ ⏸  Level 4   Moves 3 ★8│        │ ⏸ Level 4                     [Undo] │
│                       │        │ Moves 3 · ★★★ 8      ▲        [Rest] │
│          ▲            │        │                  ◀ [KOSTKA] ▶ [Hint] │
│     ◀ [KOSTKA] ▶      │        │                      ▼               │
│          ▼            │        └──────────────────────────────────────┘
│                       │
│ [Undo] [Restart][Hint]│
└───────────────────────┘
```

## 10. Obrazovky a stavy

Hra používá obrazovky šablony (titul, výběr úrovní, nastavení, pauza, denní odměna, výsledek, chyba, načítání). Mění jen obsah a vzhled podle §9. Každé okno má křížek a cestu na titulní obrazovku (šablona).

- **Načítání:** pozadí, logo, tenký pruh postupu. Do 2 s na 4G (§14).
- **Titulní obrazovka (celá obrazovka):**
  - Logo: „MARBLE“ nad „TURN“, systémové písmo tloušťky 800, `#1D2433`, řádek „TURN“ pootočený o −6°. Za „TURN“ leží červená kulička `#FF4D5E` velikosti verzálky, která se každé 4 s odkutálí o 12 px doprava a vrátí (600 ms, `easeInOutSine`).
  - Pohyb: za logem ve smyčce scéna ze hry. Skleněná kostka s 2 kuličkami se každých 1,6 s překlopí (pevný scénář 6 tahů z úrovně 6 prototypu, pak reset prolnutím 400 ms). Kuličky jedou, jedna zapadne. Ze scény je poznat „překlopím, kuličky jedou“.
  - Hlavní tlačítko „Play“ / „Hrát“ (při uloženém postupu „Continue“ / „Pokračovat“), 64 px vysoké, `#1A62D6`. Menší „Levels“ a ikona nastavení.
  - Postup: součet hvězd `★ 42 / 360` a mince ze šablony.
  - Na výšku: logo nahoře (25 % výšky), scéna uprostřed, tlačítka dole. Na šířku: scéna vlevo (55 %), logo a tlačítka vpravo.
  ```
  Na výšku                        Na šířku
  ┌─────────────────┐             ┌──────────────────────────────┐
  │   MARBLE        │             │              │  MARBLE       │
  │      TURN ●     │             │  [kostka se  │     TURN ●    │
  │                 │             │   překlápí]  │  ★ 42 / 360   │
  │ [kostka se      │             │              │  [  PLAY  ]   │
  │  překlápí]      │             │              │  Levels  ⚙    │
  │  ★ 42 / 360     │             └──────────────────────────────┘
  │  [   PLAY   ]   │
  │  Levels   ⚙     │
  └─────────────────┘
  ```
- **Výběr úrovní:** šablona (světy po 20 úrovních), dlaždice s hvězdami. Ve fázi P 6 úrovní, 1 svět.
- **Hra:** §9.4.
- **Pauza:** šablona (Resume, Restart, Levels, Home, nastavení).
- **Výhra:** okno šablony s hvězdami, tahy a „Next“. Ve fázi P po úrovni 6 vede „Next“ na výběr úrovní.
- **Prohra:** okno šablony „Marble lost“ / „Kulička spadla“, „Retry“, ve fázi F „Rewind“ (§12).
- **Reklama nedostupná (F):** tlačítka Hint a Rewind mají variantu bez reklamy (§12), takže hláška není potřeba. Když `requestAd` vrátí `error` nebo `unavailable`, ukáže se toast 2 s „Ad not available“ / „Reklama není k dispozici“ a odměna se nedá.

## 11. Zvuk

- Efekty: §8, syntéza přes Web Audio (šablona). Žádné soubory.
- Hudba: ve fázi P žádná. Ve fázi F jedna klidná smyčka pro menu a jedna pro hru, CC0 se záznamem zdroje v `docs/ASSETS.md`, nebo bez hudby. Rozhodne stavba F, zapíše do `LOG.md`.
- Hlasitost efektů 0,6, hudby 0,35. Vypnutí v nastavení šablony (hudba a efekty zvlášť). Během reklamy, při skryté kartě a portálovém ztlumení je ticho (šablona).

## 12. Portál a monetizace

- **Fáze P:** jen lokální adaptér, žádné reklamy, Hint a Rewind nejsou.
- **Průběžná reklama (F):** jen při „Next“ z okna výhry (šablona). Nejdřív po úrovni 5. Nejvýš jednou za 180 s. Nikdy po prohře ani během úrovně.
- **Odměněná reklama (F):**
  - **Hint:** 1 reklama = další 1 tah řešení (§3.5). Bez limitu za úroveň.
  - **Rewind:** v okně prohry vrátí stav před osudným tahem, počítadlo tahů zůstává. 1 reklama = 1 rewind.
  - Když `supportsAd('rewarded')` je `false` (lokálně, CrazyGames Basic Launch): Hint je zdarma nejvýš 3× za úroveň, Rewind zdarma 1× za pokus.
  - **Potřebná změna šablony:** `GameServices` dnes reklamu nenabízí. Hra potřebuje `services.rewarded: { available(): boolean; request(): Promise<boolean> }` (shell zajistí pauzu, ztlumení a zámek vstupu podle API.md). Změnu kontraktu dělá šablona přes svého manažera, ne hra. Do té doby platí varianta „bez reklamy“.
- **Události:** šablona (start, restart, výhra, prohra, opuštění úrovně, reklamy, `reportProgress`). Hra hlásí `gameplayStart` po dokončení úvodní animace úrovně a `gameplayStop` při výhře nebo prohře.
- **Ukládání:** šablona (profil, hvězdy, skóre). Herní data `Profile.game`: `{ seenIntro: string[] }` (které prvky už hráč viděl, aby se štítek z §6 neukazoval znovu).
- Hra jde spustit lokálně bez SDK (lokální adaptér šablony).
- Při stavbě F ověřit aktuální dokumentaci SDK: https://docs.crazygames.com a https://developers.poki.com.

## 13. Měření

Události šablony (`record`) plus herní:
- `level_start`, `level_win` (tahy, hvězdy, použité hinty, undo), `level_lose` (číslo tahu, propadlo), `level_restart`, `hint_used`, `rewind_used`.
- Otázky: kolik hráčů dohraje úrovně 1, 5, 10 a 24, kde nejčastěji končí (úroveň s nejvyšším podílem odchodů), kolik prohraných pokusů a undo připadá na úroveň v každém bloku (ladění vzorce obtížnosti §5.3), kolik hráčů hraje dál po výhře, kolik hintů na hráče a den.
- Ve fázi P se nic neměří (lokální adaptér).

## 14. Technické zadání

- **Základ:** kopie šablony `/Users/petrstastny/Documents/Projekty/hry/portal-game-template` (README, `docs/plan/API.md`). Šablona se nemění. Co jí chybí, jde přes jejího manažera (§12, §8).
- **Výjimka ze stacku:** `references/game-stack.md` doporučuje Canvas nebo Phaser. Tahle hra je 3D, proto **Three.js** (`three`, přesná verze `0.187.0`, ověřeno `npm view three version` 8. 12. 2026). Zdůvodnit v `docs/decisions/0002-three.md`. Jen pojmenované importy (tree-shaking), `RoundedBoxGeometry` z `three/examples/jsm`. Bez fyzikálního enginu: pohyb je dán pravidly §3, animace jsou interpolace.
- **Velikost (ověřeno měřením 8. 12. 2026):** minimální scéna Three.js 0.187 s Vite 8 (renderer, perspektivní kamera, zaoblená kostka, instanced trubičky, koule, torus, 2 světla) = 544 KB JS, **133 KB gzip**. Šablona dnes 54 KB JS a CSS, 18 KB gzip. Cíl: celý build ≤ 300 KB gzip (JS + CSS + úrovně), ≤ 1 MB na disku bez hudby.
- **Struktura:**
  - `src/marble/logic/` – čistý TS: těleso a sousední pole (§3.3), tah (§3.4), klíč stavu, historie (Undo), hvězdy. Bez Three.js a bez DOM.
  - `src/marble/render/` – Three.js scéna, animace, vstup (gesta, šipky, klávesy), HUD v DOM nad canvasem.
  - `src/marble/levels/levels.json` – dodané úrovně.
  - `src/game/index.ts` – export `game` (šablona).
  - `tools/marble/` – implementace `LevelGame` (puzzle, elements, fingerprint, candidate, difficulty) pro obecné nástroje šablony, seedy.
- **Výkon:** 60 fps na středním mobilu (cíl: Android s Chrome a 4 GB RAM, iPhone 11). Vykreslovat jen při animaci nebo změně (render on demand). `pixelRatio = min(devicePixelRatio, 2)`. Nejvýš 30 draw callů: trubičky, ohyby a jamky přes `InstancedMesh`. Žádné `MeshPhysicalMaterial` s `transmission` (další průchod renderem), sklo je `MeshStandardMaterial` s průhledností. Start do hratelné úrovně ≤ 2 s na 4G (Fast 4G profil v Chrome DevTools).
- Statický build, za běhu žádné požadavky mimo SDK portálu. Pages build s `pagesBase = '/marble-turn/'`.
- `gameConfig`: `id: 'marble-turn'`, `name: 'Marble Turn'` (k potvrzení Petrem, `id` jde změnit jen do prvního vydání na portál), `levelsPerWorld: 20`.

## 15. Akceptační kritéria

### A) Fáze P – prototyp (teď)
1. Projekt založený z šablony, `lint`, `typecheck`, `test`, `build` a e2e projdou lokálně i v CI.
2. Unit testy logiky pokrývají každé pravidlo §3.4 a každý řádek tabulky §3.6, který se týká kostky bez prvků F (souběh na rohu, kulička nad kuličkou, cizí jamka, tah bez pohybu, propadlo a výhra v jednom tahu, poslední kulička, klidový start).
3. Hra má 6 úrovní z `prototype-levels.json`. `levels:verify` projde: řešení vede k výhře, řešič naměří stejnou délku řešení a 0 tichých slepých stavů.
4. Překlopení gestem, šipkami na obrazovce i klávesnicí funguje podle §4. Playwright projde úroveň 1 skutečným gestem na desktopu (myš) i v mobilním zobrazení (dotyk) a úroveň 2 klávesnicí.
5. Undo, Restart, počítadlo tahů a hvězdy podle §3.5 a §7. Pád do propadla ukáže prohru s „Retry“.
6. Vzhled a animace podle §8 a §9 (bez konfet je povoleno), skleněná kostka, kuličky viditelné i na zadních stěnách.
7. Uložení a obnovení postupu (šablona) po znovunačtení stránky.
8. Velikost buildu ≤ 300 KB gzip. Změřené číslo je v předávací zprávě.
9. Nasazeno na GitHub Pages z větve `release/*`. Odkaz ověřený v prohlížeči je v předávací zprávě, pak se čeká na Petrovo OK.

### B) Fáze F – plná hra (po OK)
1. Všechna kritéria A.
2. 120 úrovní podle §5.3, každá projde validací §5.5 v `npm test`. Křivka obtížnosti a plán prvků podle §5.3 jsou vidět v souhrnu, který vypíše `levels:report`.
3. Unit testy pro jednosměrky, brzdy, spínače se závorami, hranol, kostku 4 a „L“ (sousední pole přes vnitřní hranu §3.3 bod 2).
4. Zavedení prvků podle §6, štítky v en i cs.
5. Hint a Rewind podle §12 přes lokální adaptér (varianta bez reklamy) i přes testovací platformu šablony (reklama `completed` dá odměnu, jiný výsledek ne).
6. Průběžná reklama nejvýš podle §12 (test s testovací platformou: po úrovni 3 žádná, po 6 ano, dvakrát do 180 s ne).
7. Všechny obrazovky §10 na 1920×1080, 1366×768, 844×390 a 390×844 bez ořezu. Titulní obrazovka má animovanou scénu.
8. Výkon: 60 fps v Chrome DevTools s 4× CPU throttling na úrovni 97+ během animace tahu (průměr ≥ 55 fps), start ≤ 2 s v profilu Fast 4G.
9. Portálové buildy a `release:check` šablony projdou.

## 16. Mimo rozsah první verze
- Osmistěn a jiná tělesa s nečtvercovými stěnami (gravitace by táhla po všech stěnách najednou, jiná pravidla). Kandidát na v2.
- Plynulé naklánění a volné otáčení kamerou.
- Obchod se vzhledy kuliček za mince (Petr má rád meta progresi, ale šablona hře nedává přístup k mincím a obchod je další obrazovka; k rozhodnutí Petrem po prototypu).
- Denní výzva, žebříčky, editor úrovní, nákupy.

## 17. Rizika a otevřené body

**K potvrzení Petrem:**
1. Název „Marble Turn“ (id `marble-turn`, změna levná jen do prvního vydání). Ochrannou známku jsem neověřoval.
2. Pravidla V3: překlopení o 90° ve 4 směrech, kuličky až na doraz, zapadnutí při průjezdu (`CONCEPTS.md`).
3. Undo zdarma, ale počítadlo tahů se nevrací (hvězdy). Prohra jen propadlem.
4. Obchod se vzhledy kuliček ano/ne (§16).

**Rizika:**
- **Čitelnost 3D stavu:** hráč po překlopení musí znovu najít kuličky. Opatření: sklo, 3 × 3 pole, šipky kolem tělesa, nejvýš 45 drážek do úrovně 36. Ověří prototyp a test s lidmi.
- **Náhodné klikání místo přemýšlení:** jen 4 tahy a malý stavový prostor. Opatření: propadla na místech, kam vede nejpřirozenější tah, hvězdy počítají i vrácené tahy. Sledovat v měření počet undo na úroveň.
- **Blízký konkurent corolo (iOS, 2026)** se stejnou myšlenkou „otoč kostku, kulička padá“. Odlišení: skleněná kostka s drážkami, víc kuliček, propadla, prvky, portál. Před vydáním znovu zkontrolovat, jestli corolo nevyšlo na webu.
- **Generování 3 kuliček** je pomalé (§5.4). Když nevyjde dost úrovní, omezí se hloubka nebo počet kuliček, pravidlo o tichých slepých uličkách se nemění (arbitr).
- **Změny šablony** (rewarded pro hru, zvuky): šablona se dokončuje souběžně. Prototyp je nepotřebuje.

## 18. Test s lidmi (dělá Petr)
- Po prototypu dát odkaz 8–10 lidem bez vysvětlování (mix: 3 hráči hádanek, 5 příležitostných, 2 děti 10–14 let). Po plné hře 20 lidem.
- Měřit (pozorovat nebo se zeptat): pochopí bez textu do 10 s, že přejetí překlopí kostku a kuličky jedou tam? Dohrají úroveň 3 bez pomoci? Kolik času a kolikrát Undo na úrovni 4 a 5? Řeší přemýšlením, nebo zkoušením? Chtějí hrát dál po úrovni 6? Poslali by hru někomu?
- Hranice: když ≥ 7 z 10 pochopí ovládání bez pomoci a ≥ 5 z 10 dohraje úroveň 5, pokračovat na plnou hru. Když hráči úrovně 4–5 jen naslepo klikají (≥ 5 z 10 bez plánu), upravit: zmenšit hustotu drážek, přidat náhled dráhy při držení šipky (k rozhodnutí). Když < 5 z 10 pochopí ovládání, hru zastavit nebo předělat ovládání.
