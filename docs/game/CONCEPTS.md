# Koncept a varianty pravidel

Koncept je daný Petrovým zadáním (3D těleso, gravitace, kuličky do cílů). Tady ho popisuju strukturou skillu a porovnávám varianty pravidel. Ověření na papíře a řešičem je v `PROTOTYPE.md`.

## Koncept: Marble Turn

- **Jedna věta:** Přejeď prstem a skleněná kostka se překlopí na tu stranu. Kuličky se skutálejí po drážkách přes hrany a každá musí dojet do jamky své barvy.
- **Hlavní mechanika:** Hráč má jen 4 tahy: překlopit kostku doleva, doprava, k sobě, od sebe. Stěna, na kterou se kostka překlopí, se stane podlahou. Všechny kuličky naráz sjedou po drážkách dolů až na doraz.
- **Proč se hráč vrátí:** Každá úroveň je malý „aha“ moment. Hvězdy za počet tahů, nové tvary těles (kvádr, „L“ z kostek) a nové prvky každých 8–12 úrovní.
- **Odlišnost od nejbližšího konkurenta:** Golf Maze a Labyrinth Puzzles jsou plynulá fyzika na šikovnost. corolo a Cubic Zone (iOS) mají jednu kuličku ve vnitřním bludišti a nejsou na portálech. CubeAway je ťukání na objekty a otáčení tam jen ukazuje. Podrobně v `RESEARCH.md`.
- **Největší riziko:** Hráč neodhadne, kam kulička dojede, a začne náhodně klikat. Opatření: viditelné drážky, 3 × 3 pole na stěnu, skleněná kostka (vidět je i zadní strana), propadla trestají náhodné klikání a hvězdy počítají tahy.

## Varianty pravidel

### V1. Plynulé naklánění (fyzika)
Hráč kostkou otáčí libovolně, kulička se kutálí fyzikálním enginem.
- Pro: známé z Golf Maze a Perplexu, hezký pohyb.
- Proti: je to hra na šikovnost, ne hádanka. Výsledek závisí na rychlosti ruky a snímkové frekvenci, takže úrovně nejde ověřit řešičem ani seřadit podle obtížnosti. Petr chce logickou hru bez akce. Na mobilu je plynulé otáčení prstem nepřesné. Fyzika přidává velikost buildu a ladění.

### V2. Diskrétní překlopení o 90°, kulička se pohne o 1 pole
- Pro: jednoduché počítání, hráč vidí každý krok.
- Proti: úroveň je dlouhá a nudná (10 polí = 10 tahů). Chybí radost z kutálení. Hloubka vzniká jen délkou, což Petra nebavilo v Parcel Pull.

### V3. Diskrétní překlopení o 90°, kuličky se kutálí až na doraz (doporučeno)
- Pro: každý tah přinese velký, uspokojivý pohyb. Stav je konečný a malý (6 směrů gravitace × pozice kuliček), takže řešič každou úroveň ověří a změří. Tah je nevratný, protože kuličky po vrácení otočení nedojedou zpátky (gravitace je jednosměrná). To dává opravdová rozhodnutí. Ovládání je 4 směry: přejetí, šipky na obrazovce, šipky na klávesnici.
- Proti: hráč musí číst 3D stav, který se po každém tahu otočí. Řeší to sklo, drážky a malá plocha 3 × 3.

### V4. Diskrétní otáčení kolem všech tří os (6 tahů včetně otočení „kolem pohledu“)
- Pro: víc možností.
- Proti: šest gest je těžší naučit a otočení kolem svislé osy kuličkami nepohne (podlaha se nemění), takže je to jen pohled. Stačí 4 tahy. Každý tah udělá podlahou jednu ze 4 sousedních stěn, takže všech 6 směrů gravitace je dosažitelných.

### Rozhodnutí o cíli (jamka)
- **Kulička zapadne, když jamkou projede nebo v ní zastaví (doporučeno).** Zapadnutí je okamžik odměny a uvolní místo. Pořadí zapadání pak je u víc kuliček zajímavé, protože kulička, která ještě nezapadla, slouží jako zarážka pro jinou.
- Kulička musí v jamce zůstat ležet: hráč musí udržet víc kuliček v cíli najednou, ale každý další tah je zase vytáhne ven. Matoucí.

### Rozhodnutí o kostce
- **Kuličky jedou v drážkách (trubičkách) po povrchu skleněné kostky (doporučeno).** Drážka kuličku drží i na spodní stěně, takže pravidlo je jednotné: na stěně, která je svislá, kulička jede dolů. Na stěně, která je vodorovná (horní i spodní), stojí. Sklem je vidět i zadní strana.
- Kuličky uvnitř duté krabice: fyzikálně názornější, ale kulička na stropě by měla spadnout napříč krabicí. To je další pravidlo a horší čitelnost.

## Srovnání (1–5)

| Kritérium | V1 plynulé | V2 o 1 pole | V3 na doraz | V4 3 osy |
|---|---|---|---|---|
| Srozumitelnost do 10 s | 5 | 4 | 4 | 2 |
| Hloubka (40+ úrovní, řešič) | 1 | 2 | 5 | 4 |
| Odlišnost od portálu | 2 | 4 | 5 | 4 |
| Postavitelnost | 2 | 5 | 5 | 4 |
| Vhodnost pro portál (mobil, sezení) | 3 | 3 | 5 | 3 |
| Reklama (přirozené pauzy, nápověda) | 3 | 4 | 5 | 4 |
| **Součet** | 16 | 22 | **29** | 21 |

**Doporučení: V3.** Diskrétní překlopení o 90° ve 4 směrech, kuličky se kutálí po drážkách až na doraz a zapadnou do jamky své barvy při průjezdu.

## Tři úpravy, které zadání vylepší
1. **Skleněná kostka s drážkami místo plné kostky.** Vidět je všech 6 stěn naráz, bez otáčení kamerou. Zároveň je to vlastní vzhled, odlišný od CubeAway (bílá krychle) i corolo.
2. **Gesto „přejeď tam, kam mají kuličky jet“.** Přejetí doprava udělá podlahou pravou stěnu, takže kuličky jedou doprava. Je to stejné jako naklonit krabici a hráč to pochopí bez textu.
3. **Propadla jako viditelná prohra a žádné tiché slepé uličky.** Generátor vyřadí úrovně, kde jde zůstat v nevyhratelném stavu bez varování (rozhodnutí arbitra, `docs/decisions/LOG.md`). Riziko je vidět a je férové.
