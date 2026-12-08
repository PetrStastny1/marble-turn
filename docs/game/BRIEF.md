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
3. **Pořadí kuliček:** podle výšky `h = c · g` (větší = níž) sestupně. Kuličky se stejným `h` tvoří skupinu, skupiny se vyhodnotí postupně od nejnižší. Kuličky už vyhodnocených skupin stojí na svých nových polích a jsou překážky.
4. **Pohyb ve skupině:** každá kulička skupiny projde body a–g níže nezávisle na ostatních kuličkách téže skupiny (ty jsou ve stejné výšce, takže jí nikdy neleží v cestě):
   - a) Stojí-li na vodorovném poli, nepohne se.
   - b) Stojí-li na brzdě, na kterou v tomto tahu vjela pohybem, zastaví.
   - c) Další pole = soused ve směru `g` (§3.3). Když mezi poli není drážka, drážka je jednosměrka proti směru, závora je zavřená, nebo na dalším poli stojí kulička z dříve vyhodnocené skupiny nebo dosud nevyhodnocená kulička, zastaví.
   - d) Jinak se přesune na další pole.
   - e) Je-li to propadlo, kulička tam končí pádem.
   - f) Je-li to jamka její barvy, kulička tam končí zapadnutím. Je-li to spínač, zapamatuj si přepnutí.
   - g) Je-li nové pole vodorovné (kulička přejela hranu na podlahu nebo na strop), zastaví. Jinak pokračuj bodem b.
   - **Srážka:** když dvě nebo více kuliček skupiny skončí (zastavením, pádem nebo zapadnutím) na stejném poli, srazí se a každá z nich zůstane na předposledním poli své dráhy. Jiné místo setkání u kuliček ve stejné výšce nastat nemůže (jediný případ je rohové pole podlahy, kam vedou drážky ze dvou stěn).
   - Pak se výsledek skupiny zapíše: kulička, která skončila pádem, zmizí a tah je prohraný. Kulička, která zapadla, zmizí a pole se uvolní. Ostatní stojí na posledním poli dráhy.
5. **Spínače:** každá zapamatovaná aktivace přepne závory svého spínače (dvě aktivace = beze změny).
6. **Konec:** propadla kulička → prohra. Jinak, nezbývá žádná kulička → výhra. Jinak hráč pokračuje.

Kulička se nikdy nepohne proti gravitaci a na vodorovné stěně stojí. Proto po vrácení otočení nedojede zpátky. Na tom stojí celá hádanka.

Tah, který žádnou kuličkou nepohne, je platný tah: otočí těleso a počítá se.

### 3.5 Výhra, prohra, zaseknutí
- **Výhra:** všechny kuličky zapadly. `reportOutcome({ kind: 'won', level, stars, score: tahy })`.
- **Prohra:** kulička spadla do propadla. Prohraný stav je konečný (`Puzzle.moves` vrací `[]`) a všechny prohrané stavy mají jeden společný klíč `"lost"`. Animace pádu 500 ms, pak okno prohry (šablona přes `reportOutcome({ kind: 'lost' })`) s tlačítky „Retry“ (restart) a ve fázi F i „Rewind“ (§12). Ve fázi P jen „Retry“.
- **Tichá slepá ulička neexistuje.** Generátor a ověření úrovní zaručí, že z každého dosažitelného stavu bez propadnutí jde vyhrát (rozhodnutí arbitra, `LOG.md`). Hra proto za běhu nic nehledá.
- **Undo:** vrátí poslední tah (polohu tělesa i kuličky, zapadlé kuličky se vrátí na pole, ze kterého zapadly). Bez omezení, zdarma. **Počítadlo tahů se nevrací** (Undo stojí hvězdy, ne pokus). Na prohraném pokusu Undo není.
- **Restart:** výchozí stav, počítadlo 0, historie smazaná. Záměr: Undo je pohodlí při zkoušení, 3 hvězdy znamenají „přehraj úroveň čistě“. Kdo si řešení vyzkouší a pak dá Restart, hvězdy získá. To je v pořádku.
- **Nápověda** (fáze F, §12): ukáže další tah uloženého řešení. Když aktuální stav neleží na cestě uloženého řešení, hra nejdřív animovaně vrátí tahy (Undo) do posledního stavu z historie, který na cestě leží (nebo na začátek), a pak ukáže šipku. Shoda se porovnává **celou rotací `R` a pozicemi kuliček**, ne klíčem stavu z §5.1 (ten vynechává otočení kolem svislé osy, takže by tentýž tah řešení mohl znamenat jiný směr).

### 3.6 Okrajové případy

| Situace | Co se stane |
|---|---|
| Dvě kuličky padají do téhož pole (roh podlahy sousedí se dvěma svislými stěnami) | Níže položená dojede dřív a pole obsadí, druhá zastaví před ním. Při shodné výšce se srazí a obě zůstanou před ním (§3.4 krok 4, Srážka). Totéž platí, když je to pole jamka nebo propadlo jedné z nich. |
| Kulička je přímo nad druhou ve stejné drážce | Spodní se vyhodnotí první. Horní dojede těsně za ni, nebo až do místa, které spodní uvolnila zapadnutím. |
| Kulička přejede přes cizí jamku | Jede dál, jamka se nemění. |
| Kulička zastaví na cizí jamce | Stojí tam. Na zapadnutí nemá vliv. |
| Kulička přejede hranu na stěnu, která je teď strop | U kostky a hranolu nemůže nastat: kulička jede jen ve směru `g`, takže přes vnější hranu vždy přejede na stěnu s normálou `g`. Přes vnitřní hranu („L“, §3.3 bod 2) přejede na vodorovnou stěnu obrácenou nahoru (normála `−g`) a podle §3.4 g) tam zastaví. Animaci a pojmenování u „L“ doladit před F. Na strop se dostane jen tak, že stála na stěně, která se překlopením stala stropem. Tam pak stojí. |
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
- **Šipky na obrazovce:** 4 kruhová tlačítka 56 × 56 px (zásah aspoň 48 × 48), vlevo, vpravo, nad a pod tělesem. Stojí 4 px vně kružnice opsané tělesu na obrazovce (průmět opsané koule), ne podle obrysu. Obrys se po tahu mění a šipky nesmí skákat. Ikona ukazuje směr. Mají `aria-label` (např. „Tip right“ / „Překlopit doprava“).
- **Tlačítka HUD:** Undo, Restart, (F) Hint, každé 48 × 48 px, s textovým popiskem pro čtečku.
- **Během animace tahu** se vstup neprovede. Překlopení zadané v posledních 150 ms animace se uloží jako jediný čekající tah a provede se hned po ní. Další vstupy se zahodí. Undo a Restart se během animace neukládají, jen ignorují. Dvojklik nebo rychlé dvojí přejetí tedy udělá nejvýš 2 tahy, nikdy víc.
- Nic není jen na hover. Hover jen zvýrazní šipku.

## 5. Úrovně a obtížnost

### 5.1 Formát dat úrovně

Dodané úrovně jsou pole `DeliveredLevel<Level, Move>` šablony (`tools/levels/contract.ts`) v `src/marble/levels/levels.json`. `Move` = `"left" | "right" | "up" | "down"`.

```ts
type Color = 'red' | 'blue' | 'yellow'
/** "<normála>@<2·cx>,<2·cy>,<2·cz>": normála "+x"…"-z", střed pole v souřadnicích §3.2 vynásobený 2 (celá čísla). */
type CellId = string
/** Dvojice polí seřazená podle kódových jednotek UTF-16 (výchozí `Array.prototype.sort`) a spojená "|", např. "+y@3,6,3|+y@3,6,5". */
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
- **Klíč stavu** (`Puzzle.key`): `g` (např. `"0,-1,0"`) + pozice kuliček v pořadí barev (`-` u zapadlé) + stav závor. Prohraný stav má klíč `"lost"` (jeden pro všechny). Otočení kolem svislé osy se do klíče nepočítá (nemění chování), viz `PROTOTYPE.md`.
- **`fingerprint`:** řetězec úrovně = `JSON.stringify` úrovně, ve které jsou po transformaci znovu sestavené `CellId` a `GrooveId` (§5.1) a seřazená pole `grooves`, `traps`, `brakes`, `oneWay`, `switches` a `closedGates`. Otisk je nejmenší takový řetězec přes symetrie, které zachovají výchozí gravitaci `(0,−1,0)`, tedy 4 otočení kolem svislé osy × zrcadlení (8 symetrií), a přes všechna přebarvení kuliček (pravidla na barvě nezávisí, jen jamka patří barvě). U polycube jen ty z nich, které těleso převedou samo na sebe, se souřadnicemi voxelů posunutými na minimum 0.
- **`elements`:** podmnožina `trap`, `marble2`, `oneWay`, `brake`, `prism`, `switch`, `cube4`, `lshape`, `marble3`, vždy v tomto pořadí (pořadí `ElementPlan.order`).

### 5.2 Úrovně prototypu (fáze P)

Přesná data jsou v `docs/game/prototype-levels.json` (6 položek: `level`, `solution`, `elements`, `introduces` a orientační metriky z prototypového řešiče). **`src/marble/levels/levels.json` zapisuje `npm run levels:prototype`** (`tools/marble/write-prototype.ts`) z `level` a `solution` prototypu: `fingerprint` a `metrics` přepočte řešičem šablony nad implementací `LevelGame` hry. Ručně se nic nepíše. Ve fázi P se kampaň **nezapisuje** do `tools/levels/campaigns.ts`: `levels:verify` šablony porovnává `levels.json` s `buildCampaign(settings)` a 6 pevných úrovní prototypu by neprošlo. Místo toho vlastní test `tools/marble/levels.test.ts` (běží v `npm test`) volá `verifyDelivered(marbleLevelGame, levels, { levelCount: 6, maxStates: 500000 })` a čeká `[]`. Dál ověří 0 tichých slepých stavů a že `solutionLength` a `shortestSolutions` jsou stejné jako v `prototype-levels.json`. (`states` a `deadEndShare` se mohou lišit, protože šablona počítá prohrané stavy jedním klíčem `"lost"`. Řešič šablony naměří u úrovně 6 asi 572 stavů, prototypový 593.) Souhrn:

| # | Účel | Kuličky | Propadla | Drážky | Nejkratší řešení | Riskantní kroky |
|---|---|---|---|---|---|---|
| 1 | tah = kuličky jedou tam, kam táhnu | 1 | 0 | 2 | `down` | 0 |
| 2 | přes hranu a zpět | 1 | 0 | 5 | `right left` | 0 |
| 3 | propadlo | 1 | 1 | 6 | `down left down left` | 1 |
| 4 | těžká | 1 | 2 | 26 | `right down left down right up up left` | 3 |
| 5 | nejtěžší | 1 | 3 | 55 | 11 tahů | 4 |
| 6 | 2 kuličky (červená 2× zastaví o modrou) | 2 | 1 | 35 | 9 tahů | 3 |

Plná hra (F) převezme jen úrovně 1–3 jako pevný úvod. Úrovně 4–6 z prototypu se do F nepřebírají, slouží jen k ověření hloubky. Ostatní úrovně F vybere generátor podle §5.3–5.5, aby seděly do křivky, proto tu nejsou jako data. Ruční úpravy generovaných úrovní nejsou povolené. Pevné úrovně 1–3 jsou vyjmuté z pravidel §5.5 o délce, riskantních krocích a počtu stěn.

### 5.3 Křivka a plán nových prvků (fáze F, 120 úrovní)

Nejvýš jeden nový prvek na úroveň. Úroveň, která prvek zavádí, je krátká (řešení ≤ 4 tahy) a jiné nové věci nemá. Je vyjmutá z minim délky, riskantních kroků a `costlySteps / solutionLength` v §5.3 a §5.5, ostatní validace platí.

| Úrovně | Těleso | Nový prvek (zavádí první úroveň bloku) | Kuličky | Délka řešení | Riskantní kroky min. |
|---|---|---|---|---|---|
| 1–3 | kostka 3 | tah, přes hranu, `trap` (úr. 3), pevné úrovně | 1 | 1–4 | 0–1 |
| 4–8 | kostka 3 | – | 1 | 3–8 | 1–3 |
| 9–20 | kostka 3 | `marble2` | 2 | 3–10 | 1–3 |
| 21–32 | kostka 3 | `oneWay` | 1–2 | 4–10 | 2–3 |
| 33–44 | kostka 3 | `brake` | 1–2 | 4–10 | 2–4 |
| 45–56 | hranol 1×1×2 voxely, `k = 3` | `prism` | 1–2 | 4–11 | 2–4 |
| 57–68 | kostka 3 nebo hranol | `switch` | 1–2 | 5–12 | 2–4 |
| 69–80 | kostka 4 (`k = 4`) | `cube4` | 1–2 | 5–12 | 3–5 |
| 81–92 | „L“ ze 3 voxelů, `k = 3` | `lshape` | 1–2 | 5–12 | 3–5 |
| 93–120 | všechna tělesa | `marble3` (úr. 93) | 2–3 | 6–14 | 3–6 |

Od bloku 21–32 má aspoň 60 % úrovní každého bloku 2 a více kuliček. Hloubka se ukazuje hlavně na víc kuličkách (úroveň 6 prototypu má 593 stavů podle prototypového řešiče (řešič šablony asi 572), náhodné 2kuličkové kandidáty až ~4 000, úrovně s 1 kuličkou 18–125).

Pořadí prvků: `['trap','marble2','oneWay','brake','prism','switch','cube4','lshape','marble3']`. Zavedení na pozicích 3, 9, 21, 33, 45, 57, 69, 81, 93. Po úrovni se zavedením obtížnost klesne na začátek pásma a během bloku roste (pila). Poslední úroveň bloku je nejtěžší z bloku. Současný `ElementPlan` šablony (jedno `practiceLevels`, zavedení na pevném rozestupu) ani pevné úvodní úrovně neumí. Změna je v seznamu změn šablony v §14.

**Obtížnost** (`LevelGame.difficulty`, první nastavení, doladí test s lidmi):
`d = 0.5·solutionLength + 3·riskySteps + 1.5·costlySteps + 3·(kuličky − 1) + 0.5·log2(states) − min(shortestSolutions − 1, 3)`. Rozhodnutí váží víc než délka, aby delší úroveň nebyla jen delší.
- `riskySteps`: počet kroků nejkratšího řešení, kde aspoň jeden jiný tah vede do propadla.
- `costlySteps`: počet kroků, kde jiný tah vede do propadla nebo prodlouží řešení o ≥ 2 tahy.
- Obě metriky ani počet kuliček šablonové `DifficultyMetrics` nemají a `difficulty(metrics)` nedostane úroveň. Potřebná změna kontraktu je v seznamu v §14 (F).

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
- Kuličky v nejkratším řešení projedou dohromady aspoň 4 stěny.
- `costlySteps / solutionLength ≥ 0,4`.
- Úrovně se 2+ kuličkami: v nejkratším řešení aspoň 2 kroky, kdy kulička zastaví o jinou stojící kuličku (srážka podle §3.4 krok 4 se nepočítá), a první kulička zapadne nejdřív v druhé polovině řešení.
- Strop drážek pro čitelnost: kostka 3 nejvýš 65, kostka 4 nejvýš 90, hranol 90, „L“ 110. Hustota `p` = 0,2–0,3 (úr. 4–20), 0,28–0,3 (21–80), 0,3 (81+). Kostka 3 nejvýš 45 drážek do úrovně 32.
- Startovní stav není vyřešený a žádná kulička nezačíná na jamce ani na propadle.
- Unikátní `fingerprint` v celé kampani.

## 6. Učení hry

- **Úroveň 1:** po 1,5 s nečinnosti se objeví animovaná ruka (SVG), která přejede dolů, a šipka dolů pulzuje (scale 1 → 1,15, 600 ms, opakuje). Zmizí po prvním tahu. Text žádný.
- **Úroveň 2:** ruka ukáže `right` a po prvním tahu `left`, jen když hráč 4 s nic neudělá.
- **Úroveň 3:** propadlo na začátku úrovně 2× krátce zabliká fialovým okrajem (2 × 300 ms). Žádná ruka.
- **Zavedení prvku (F):** na začátku úrovně kamera nic nedělá, jen kolem nového prvku 3× pulzuje kroužek (400 ms) a vedle se na 2 s ukáže štítek nejvýš 2 slova (`One way` / `Jednosměrka`, `Brake` / `Brzda`, `Switch` / `Spínač`, `New shape` / `Nový tvar`, `Second marble` / `Druhá kulička`, `Third marble` / `Třetí kulička`).
- Hvězdy a počítadlo tahů vidí hráč od úrovně 1 ve formátu z §7.

## 7. Skóre a odměny

- `L` = délka nejkratšího řešení úrovně (`metrics.solutionLength`), `t` = provedené tahy (včetně vrácených přes Undo).
- 3 hvězdy: `t ≤ L`. 2 hvězdy: `t ≤ L + max(2, ceil(L / 2))`. 1 hvězda: výhra s víc tahy.
- `score` = `t`, `betterScore: 'lower'`.
- HUD ukazuje `t` a hranici pro 3 hvězdy, např. `Moves: 5 · ★★★ 8` / `Tahy: 5 · ★★★ 8` (text bez skloňování podle šablony).
- Odemykání: úroveň `n+1` po výhře úrovně `n` (šablona).
- Mince (F, návrh k rozhodnutí Petrem před F): mince z denní odměny a nově +5 za každou novou hvězdu jdou utratit za Hint (30 mincí) a Rewind (50 mincí) jako alternativu k reklamě. Hráč tak má cíl pro mince a vidí méně reklam. Vyžaduje přístup hry k mincím (seznam změn šablony v §14). Ve fázi P se mince nepoužívají.

## 8. Pocit ze hry

Zvuk a vibrace jen přes služby šablony (`services.sound.play(Effect)`, `services.haptics.pulse(HapticPattern)`). Hra si nesmí zakládat vlastní `AudioContext`: obešla by ztlumení při reklamě, skryté kartě, portálu i vypínač hráče. Sloupec „Zvuk P“ je závazný pro prototyp. Sloupec „Zvuk F“ je cíl pro plnou hru a nové efekty přidá šablona (seznam změn v §14).

| Událost | Animace (ms, easing) | Zvuk P (`Effect` šablony) | Zvuk F (nový efekt) | Vibrace (`HapticPattern`) |
|---|---|---|---|---|
| Překlopení | rotace 90° kolem osy procházející středem tělesa (u hranolu a „L“ středem obalového kvádru), těleso zůstává na místě, 240 ms, `easeInOutCubic`; na konci dosednutí 80 ms (scale 1,00 → 0,98 → 1,00) | `move` | `whoosh` (šum + pásmová propust, 120 ms) | `tap` |
| Kutálení kuličky | 70 ms na pole, celkem nejvýš 600 ms (zrychlí se), první pole `easeInQuad`, pak lineárně; kulička se otáčí podle ujeté dráhy | – | `roll` (šum, hlasitost podle délky) | – |
| Přejezd hrany | trajektorie po čtvrtkruhu poloměru 0,5 pole | – | – | – |
| Zastavení o konec drážky | odraz 60 ms (o 0,08 pole zpět a zpět) | – | `tick` | – |
| Zastavení o kuličku | obě se lehce zhoupnou 60 ms | `blocked` | `clack` (sinusy 900 a 1 300 Hz, 40 ms) | – |
| Srážka (§3.4 krok 4) | obě kuličky dojedou do poloviny cesty k rohovému poli (o 0,5 pole dál než jejich předposlední pole), pak 120 ms odraz zpět na předposlední pole, `easeOutQuad` | `blocked` | `clack` | `tap` |
| Zapadnutí do jamky | kulička klesne a zmenší se na 0 za 260 ms `easeInBack`, jamka se zaplní barvou, kruh světla 400 ms | `star` | `chime` (red C5, blue E5, yellow G5) | `success` |
| Pád do propadla | kulička se točí a mizí do středu 500 ms `easeInCubic`, propadlo pulzuje fialově, scéna ztmavne o 20 % | `blocked` | `drop` (400 → 80 Hz, 450 ms) | `failure` |
| Výhra | těleso udělá 1 otočku kolem svislé osy 700 ms `easeOutBack`, konfety v barvách kuliček (24 částic, 900 ms) | `win` | `win` | `success` |
| Undo | zpětná animace tahu zrychleně, 160 ms | `move` | `undo` | – |
| Začátek úrovně | těleso se objeví: scale 0,9 → 1 a opacity 0 → 1, 300 ms `easeOutCubic` | – | – | – |
| Nepovolený vstup (během animace) | nic | nic | nic | – |
| Klik na šipku | tlačítko scale 0,92 na 80 ms | `tap` | `tap` | – |

Při `prefersReducedMotion()` se rotace zkrátí na 120 ms, kutálení na 40 ms/pole, bez konfet, bez dosednutí.


## 9. Vizuální styl

Čistý, světlý, „hmatatelný“ styl inspirovaný Apple: skleněná kostka, lesklé kuličky, měkké světlo. Žádné textury ani cizí grafika.

Po srovnání s 10 nedávno schválenými hrami CrazyGames (`docs/design/COMPARISON.md`, WP4) platí: paleta světlá a pestrá, pozadí je vždy nejklidnější vrstva, kuličky a jamky nejvýraznější, kolem kostky bohatší scéna (podstavec, dlaždice podlahy), cíl a postup úrovně vždy v HUD.

### 9.1 Paleta

| Prvek | Barva |
|---|---|
| Pozadí (`src/assets/backdrop-*.svg`) | klidný gradient shora dolů `#E2E9F5` → `#F5EEE8`, jen dvě velmi měkké skvrny v protějších rozích (`#FFE9DC` vlevo nahoře, `#E3F2EC` vpravo dole) a světlá záře uprostřed; žádné tvary, které by připomínaly kuličky nebo dílky, a žádné odstíny drážek |
| Sklo kostky | `#FFFFFF`, opacity 0,16, hrany a zaoblení (poloměr 0,12 pole) `#FFFFFF` opacity 0,55 |
| Hrany skla | `#FFFFFF` opacity 0,85, tloušťka 0,035 pole |
| Drážky (trubičky) | `#5468D4` s vlastním světlem 0,12, poloměr 0,09 pole, na zadních stěnách přirozeně tlumené sklem |
| Podlaha | dlaždice po polích: `#5B8CFF` se světlým zaobleným čtvercem `#FFFFFF` 55 %, celá vrstva opacity 0,30 |
| Podstavec | horní plocha `#FFFFFF`, bok `#FFC9D4`, stín `#3A3F7A` opacity 0,22 |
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
- Kostka: zaoblená skleněná kostka nad nízkým kulatým podstavcem (poloměr 0,42 velikosti kostky, výška 0,3 pole, horní plocha 0,72 pole pod podlahou, tedy pod kuličkami na podlaze), na podstavci měkký stín (radiální gradient, opacity 0,22). Podstavec se nehýbe, kreslí se první a nezapisuje hloubku, takže překlápějící se kostku nikdy nezakryje.
- Kuličky: koule poloměr 0,32 pole, `MeshPhysicalMaterial` roughness 0,25, metalness 0,1, clearcoat 1 (roughness 0,08) a vlastní světlo ve své barvě 0,18, aby byla kulička jasná i ve stínu.
- Jamka: prohlubeň (prstenec tloušťky 0,06 pole + tmavší disk) v barvě kuličky. Propadlo: černý disk s fialovým prstencem a jemným vírem (rotace textury 4 s/otáčka).
- Světla: `HemisphereLight` (nebe `#FFFFFF`, zem `#B8C4D6`, 1,2) a `DirectionalLight` (`#FFFFFF`, 1,6) z (3, 5, 4). Bez stínů ze světla.
- Bližší stěny jsou vidět přímo, vzdálenější skrz sklo. Hlavní stav hry leží po každém tahu na podlaze, tedy na spodní stěně, která je od kamery nejdál. Proto platí tato pravidla vykreslení (povinná už v P):
  - **Podlaha** (stěna s normálou `g`) má podklad z dlaždic po polích (§9.1) s opacity 0,30. Při překlopení se podklad prolne na novou podlahu za 240 ms.
  - **Strop** (stěna s normálou `−g`): trubičky mají opacity 0,4, protože se kříží přes pohled na podlahu.
  - **Kuličky, jamky a propadla** se kreslí až po skle (`renderOrder` vyšší než sklo, `depthTest` zapnutý vůči tělesu bez skla) a mají tenký světlý obrys (`#FFFFFF`, 0,04 pole). Nikdy je nezakryje trubička ani sklo.
  - Kuličky na vzdálenějších stěnách zůstávají plně barevné. Jediná hloubková nápověda je velikost v perspektivě.

### 9.4 Kamera a rozvržení
- Perspektivní kamera, zorné pole 30°, dívá se na střed tělesa ze směru, který je od osy `+z` otočený o 30° doprava a o 28° nahoru. Průměr opsané koule tělesa na obrazovce = `min(0,85 · kratší strana, kratší strana − 2 · (56 + 4 + 4))` CSS px, kde „kratší strana“ je kratší strana plochy pro těleso (definice na konci odstavce); 56 px je šipka, 4 px odstup a 4 px okraj (WP4: těleso co největší, plocha plná). Na 320 × 480 vyjde 192 px, na 390 × 844 262 px. Při změně velikosti se přepočítá, nic se neořízne. Plocha pro těleso je herní plocha bez pruhu HUD a tlačítek (na výšku výška − 2 × 64 px, na šířku šířka − 72 px).
- HUD: postup „Level n/6“ / „Úroveň n/6“ se třemi hvězdami, které ukazují, kolik hvězd by výhra dala s dosavadními tahy (§7), pod ním `Moves: t · ★★★ L`. Cíl úrovně: kapsle s kuličkou každé barvy úrovně (barva + znak z §9.1); kulička, která zapadla, se v kapsli změní na fajfku ve své barvě. Kulička se počítá jako zapadlá až ve chvíli, kdy ji animace do jamky dovede. Čtečka čte „Stars: n“ a „Marbles in their holes: x of y“.
- Tlačítka hry jsou jen ikonová, kulatá, s `aria-label` a plochou aspoň 48 × 48 px (šipky 56 px).
- Na výšku: HUD nahoře (vlevo postup a tahy vedle pauzy, vpravo kapsle cíle), těleso uprostřed se 4 šipkami, dole tlačítka Undo, Restart, (F) Hint.
- Na šířku: těleso uprostřed, HUD vlevo nahoře (pod pauzou postup a tahy, pod nimi kapsle cíle), tlačítka v pravém sloupci.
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
- **Titulní obrazovka.** Fáze P (WP4): titulka šablony (název, velké Play, ikonová tlačítka Levels a nastavení, mince) a za ní scéna hry přes `GameDefinition.createTitleScene` (spec R7 šablony): skleněná kostka úrovně 6 na podstavci se každých 1,6 s překlopí podle řešení úrovně, po výhře chvíli počká a objeví se znovu od začátku. Stojí v ose titulu nad názvem a vyplní místo od horního okraje k názvu (podstavec leží za názvem); poloha názvu ze šablony je v `src/marble/title.ts` (`titleName`). Když by kostka vyšla menší než poloměr 40 px, nekreslí se. Při `prefers-reduced-motion` stojí v počátečním stavu. Obal pro portál: `docs/design/cover/` (16:9, 2:3, 1:1). Fáze F (logo, pořadí a velikosti prvků vyžadují slot ve shellu šablony, seznam změn v §14):
  - Logo: „MARBLE“ nad „TURN“, systémové písmo tloušťky 800, `#1D2433`, řádek „TURN“ pootočený o −6°. Za „TURN“ leží červená kulička `#FF4D5E` velikosti verzálky, která se každé 4 s odkutálí o 12 px doprava a vrátí (600 ms, `easeInOutSine`).
  - Pohyb: za logem ve smyčce scéna ze hry. Skleněná kostka s 2 kuličkami se každých 1,6 s překlopí (pevný scénář: všech 9 tahů řešení úrovně 6 prototypu, kuličky zapadnou v 8. a 9. tahu, pak reset prolnutím 400 ms). Ze scény je poznat „překlopím, kuličky jedou“.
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
  - Když `supportsAd('rewarded')` je `false` (lokálně, CrazyGames Basic Launch): Hint je zdarma nejvýš 3× za úroveň (počítadlo se nuluje při otevření úrovně z výběru nebo z „Next“, Restart ho nenuluje), Rewind zdarma 1× za pokus.
  - **Potřebná změna šablony:** `GameServices` dnes reklamu nenabízí. Hra potřebuje `services.rewarded: { available(): boolean; request(): Promise<boolean> }` (shell zajistí pauzu, ztlumení a zámek vstupu podle API.md). Změnu kontraktu dělá šablona přes svého manažera, ne hra. Do té doby platí varianta „bez reklamy“.
- **Události:** šablona (start, restart, výhra, prohra, opuštění úrovně, reklamy, `reportProgress`). Hra hlásí `gameplayStart` po animaci „Začátek úrovně“ z §8 a `gameplayStop` při výhře nebo prohře.
- **Ukládání:** šablona (profil, hvězdy, skóre). Herní data `Profile.game`: `{ seenIntro: string[] }` (které prvky už hráč viděl, aby se štítek z §6 neukazoval znovu).
- Hra jde spustit lokálně bez SDK (lokální adaptér šablony).
- Při stavbě F ověřit aktuální dokumentaci SDK: https://docs.crazygames.com a https://developers.poki.com.

## 13. Měření

- Události šablony (`record` volá shell): začátek, restart, výhra, prohra a opuštění úrovně, reklamy, `reportProgress`. Hra sama nic neposílá, protože `GameServices` žádné `record` nemá. Poki mapuje události úrovní na `measure('level', …)`.
- Otázky, na které šablonové události odpoví: kolik hráčů dohraje úrovně 1, 5, 10 a 24, na které úrovni nejčastěji končí, kolik restartů a proher připadá na úroveň v bloku (ladění vzorce obtížnosti §5.3), kolik hráčů hraje dál po výhře.
- Herní metriky (počet Undo, Hint, Rewind na úroveň) přijdou až se změnou kontraktu (seznam v §14), pokud ji Petr bude chtít.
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
- **WebGL v CI:** e2e běží v Chromiu i WebKitu bez obrazovky. Šablona WebGL ve WebKitu v CI zatím neověřila. Prvním krokem stavby je ověřit, že scéna Three.js ve WebKitu v CI naběhne. Když ne, vrátit to manažerovi šablony. Testy neoslabovat ani nepřeskakovat.
- **Seznam změn šablony pro fázi F** (dělá je šablona přes svého manažera a musí být schválené a hotové před startem F; prototyp je nepotřebuje):
  1. Kampaň: pevné úvodní úrovně (1–3) a explicitní pozice zavedení prvků místo jednoho `practiceLevels` (§5.3). Pevné úrovně musí umět `buildCampaign` i `levels:verify`.
  2. `LevelGame.difficulty(level, metrics)` nebo rozšíření metrik o vlastní hodnoty hry (`riskySteps`, `costlySteps`, počet kuliček).
  3. Interstitial: nejdřív po úrovni 5 a nejvýš 1× za 180 s (dnes při každém „Next“).
  4. `GameServices.rewarded` (§12) a vlastní akce v okně prohry („Rewind“).
  5. Přístup hry k mincím (útrata za Hint a Rewind, §7), pokud to Petr schválí.
  6. Slot titulní obrazovky: vlastní scéna hry (`GameDefinition.titleScene?(host)`), součet hvězd a přepnutí Play/Continue (§10).
  7. Nové zvukové efekty z §8 (sloupec „Zvuk F“).
  8. Volitelně `record` pro herní metriky (§13).
- `gameConfig`: `id: 'marble-turn'`, `name: 'Marble Turn'` (k potvrzení Petrem, `id` jde změnit jen do prvního vydání na portál), `levelsPerWorld: 20`.

## 15. Akceptační kritéria

### A) Fáze P – prototyp (teď)
1. Projekt založený z šablony, `lint`, `typecheck`, `test`, `build` a e2e projdou lokálně i v CI (Chromium i WebKit, viz §14 WebGL v CI).
2. Unit testy logiky pokrývají každé pravidlo §3.4 a každý řádek tabulky §3.6, který se týká kostky bez prvků F (souběh na rohu s různou i shodnou výškou (srážka), kulička nad kuličkou, cizí jamka, tah bez pohybu, propadlo a výhra v jednom tahu, poslední kulička, klidový start).
3. Hra má 6 úrovní, které zapsal `npm run levels:prototype` z `prototype-levels.json` (§5.2). Test `tools/marble/levels.test.ts` projde: `verifyDelivered` vrátí `[]`, 0 tichých slepých stavů, `solutionLength` a `shortestSolutions` stejné jako v prototypu.
4. Překlopení podle §4: Playwright projde úroveň 1 skutečným gestem myší (desktop) i dotykem (mobilní zobrazení), úroveň 2 klávesnicí a úroveň 3 šipkami na obrazovce.
5. Vstup během animace: 3 rychlá přejetí za sebou provedou nejvýš 2 tahy (e2e).
6. Undo, Restart, počítadlo tahů a hvězdy podle §3.5 a §7 (unit test i e2e). Pád do propadla na úrovni 3 ukáže prohru s „Retry“.
7. Učení podle §6: na úrovni 1 se po 1,5 s nečinnosti ukáže ruka a pulzující šipka a po tahu zmizí, na úrovni 2 ruka po 4 s, na úrovni 3 záblesk propadla (e2e kontroluje přítomnost prvků).
8. Vykreslení podle §9.3 a §9.4. Kontrolní snímky úrovní 1, 5 a 6 na 1366×768, 844×390, 390×844 a 320×480 a k nim seznam: kuličky i jamky na zadních stěnách a na podlaze viditelné, jamky rozlišené znakem, podlaha podbarvená, šipky ani HUD neoříznuté.
9. Zvuky a vibrace podle sloupců „Zvuk P“ a „Vibrace“ v §8, jen přes služby šablony.
10. Všechny texty hry (HUD, aria-label šipek a tlačítek) jsou v `en.json` i `cs.json`.
11. Uložení a obnovení postupu (šablona) po znovunačtení stránky.
12. Velikost buildu ≤ 300 KB gzip. Změřené číslo je v předávací zprávě.
13. Po výhře úrovně 6 vede „Next“ na výběr úrovní (e2e).
14. Gesto: posun 23 px ani posun 24 px trvající déle než 700 ms tah nespustí, posun 24 px do 700 ms ano (e2e).
15. Nasazeno na GitHub Pages z větve `release/*`. Odkaz ověřený v prohlížeči je v předávací zprávě, pak se čeká na Petrovo OK.

### B) Fáze F – plná hra (po OK)
1. Všechna kritéria A.
2. 120 úrovní podle §5.3, každá projde validací §5.5 v `npm test`. Křivka obtížnosti a plán prvků podle §5.3 jsou vidět v souhrnu, který vypíše `levels:report`.
3. Unit testy pro jednosměrky, brzdy, spínače se závorami, hranol, kostku 4 a „L“ (sousední pole přes vnitřní hranu §3.3 bod 2).
4. Zavedení prvků podle §6, štítky v en i cs.
5. Hint a Rewind podle §12 přes lokální adaptér (varianta bez reklamy) i přes testovací platformu šablony (reklama `completed` dá odměnu, jiný výsledek ne).
6. Průběžná reklama podle §12 (test s testovací platformou: po úrovni 3 žádná, po úrovni 6 ano, druhá do 180 s ne).
7. Titulní obrazovka podle §10 F a změny šablony z §14 jsou hotové.
8. Všechny obrazovky §10 na 1920×1080, 1366×768, 844×390 a 390×844 bez ořezu. Titulní obrazovka má animovanou scénu.
9. Výkon: 60 fps v Chrome DevTools s 4× CPU throttling na úrovni 93+ během animace tahu (průměr ≥ 55 fps), start ≤ 2 s v profilu Fast 4G.
10. Portálové buildy a `release:check` šablony projdou.

## 16. Mimo rozsah první verze
- Osmistěn a jiná tělesa s nečtvercovými stěnami (gravitace by táhla po všech stěnách najednou, jiná pravidla). Kandidát na v2.
- Plynulé naklánění a volné otáčení kamerou.
- Obchod se vzhledy kuliček za mince (Petr má rád meta progresi, ale šablona hře nedává přístup k mincím a obchod je další obrazovka; k rozhodnutí Petrem po prototypu).
- Denní výzva, žebříčky, editor úrovní, nákupy.

## 17. Rizika a otevřené body

**K potvrzení Petrem:**
1. Název „Marble Turn“ (id `marble-turn`, změna levná jen do prvního vydání). Ochrannou známku jsem neověřoval.
2. Pravidla V3: překlopení o 90° ve 4 směrech, kuličky až na doraz, zapadnutí při průjezdu (`CONCEPTS.md`).
3. Undo zdarma, ale počítadlo tahů se nevrací (hvězdy). Restart počítadlo nuluje (3★ = přehraj čistě). Prohra jen propadlem.
4. Meta progrese pro F: mince za hvězdy a útrata za Hint/Rewind (§7), nebo obchod se vzhledy kuliček (§16), nebo nic. Rozhodnout před F.
5. Seznam změn šablony pro F (§14) schválit s manažerem šablony před startem F.

**Rizika:**
- **Čitelnost 3D stavu:** hráč po překlopení musí znovu najít kuličky. Opatření: sklo, 3 × 3 pole, šipky kolem tělesa, podbarvená podlaha a ztlumený strop (§9.3), nejvýš 45 drážek do úrovně 32. Ověří prototyp a test s lidmi.
- **Náhodné klikání místo přemýšlení:** jen 4 tahy a malý stavový prostor. Opatření: propadla na místech, kam vede nejpřirozenější tah, hvězdy počítají i vrácené tahy. Sledovat v měření počet undo na úroveň.
- **Blízký konkurent corolo (iOS, 2026)** se stejnou myšlenkou „otoč kostku, kulička padá“. Odlišení: skleněná kostka s drážkami, víc kuliček, propadla, prvky, portál. Před vydáním znovu zkontrolovat, jestli corolo nevyšlo na webu.
- **Generování 3 kuliček** je pomalé (§5.4). Když nevyjde dost úrovní, omezí se hloubka nebo počet kuliček, pravidlo o tichých slepých uličkách se nemění (arbitr).
- **Změny šablony** (§14, 8 bodů): šablona se dokončuje souběžně. Prototyp je nepotřebuje, plná hra bez nich nejde postavit.
- **Hloubka úrovní s 1 kuličkou** je malá (18–125 stavů). Proto vzorec obtížnosti váží rozhodnutí víc než délku a od úrovně 21 převažují 2 kuličky (§5.3).

## 18. Test s lidmi (dělá Petr)
- Po prototypu dát odkaz 8–10 lidem bez vysvětlování (mix: 3 hráči hádanek, 5 příležitostných, 2 děti 10–14 let). Po plné hře 20 lidem.
- Měřit (pozorovat nebo se zeptat): pochopí bez textu do 10 s, že přejetí překlopí kostku a kuličky jedou tam? Dohrají úroveň 3 bez pomoci? Kolik času a kolikrát Undo na úrovni 4 a 5? Řeší přemýšlením, nebo zkoušením? Chtějí hrát dál po úrovni 6? Poslali by hru někomu?
- Hranice: když ≥ 7 z 10 pochopí ovládání bez pomoci a ≥ 5 z 10 dohraje úroveň 5, pokračovat na plnou hru. Když hráči úrovně 4–5 jen naslepo klikají (≥ 5 z 10 bez plánu), upravit: zmenšit hustotu drážek, přidat náhled dráhy při držení šipky (k rozhodnutí). Když < 5 z 10 pochopí ovládání, hru zastavit nebo předělat ovládání.
