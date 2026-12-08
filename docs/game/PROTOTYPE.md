# Papírový prototyp a řešič

Datum: 2026-12-08. Ověřovací skript byl jednorázový, mimo repozitář (`mktemp`/scratchpad, Node, BFS). V repozitáři je jen jeho výstup: data 6 úrovní prototypu v `prototype-levels.json` a tento rozbor. Pravidla, podle kterých řešič počítal, jsou přesně pravidla z `BRIEF.md` §3.

## Model, který řešič prohledává

- Kostka 3 × 3 pole na stěnu, 54 polí. Drážka je hrana mezi dvěma sousedními poli (i přes hranu kostky).
- Stav = směr gravitace v souřadnicích kostky (6 možností) + pozice kuliček (+ příznak „prohra“). Natočení kostky kolem svislé osy kuličkami nepohne, proto se do klíče stavu nepočítá. Pořadí tahů a délka řešení vychází stejně jako s plnou orientací (24 možností).
- Tah = jedno ze 4 překlopení. Výsledek tahu podle §3 BRIEF.
- Metriky: délka nejkratšího řešení, počet nejkratších řešení, počet dosažitelných stavů, podíl slepých stavů, **riskantní kroky** (na optimální cestě existuje tah do propadla nebo do slepého stavu), **drahé kroky** (existuje tah do propadla nebo tah, který stojí ≥ 2 tahy navíc), **tiché slepé stavy** (nevyhratelné bez propadnutí, musí být 0).
- Drážky, kterými žádná kulička v žádném dosažitelném stavu neprojede, generátor odstraní. Hru to nezmění a kostka je čitelnější.

## Výsledky pro 6 úrovní prototypu

| # | Účel | Kuličky | Drážky | Propadla | Nejkratší řešení | Počet nejkratších | Stavy | Riskantní kroky | Drahé kroky | Tiché slepé |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | naučit tah | 1 | 2 | 0 | 1 | 1 | 6 | 0 | 0 | 0 |
| 2 | přes hranu a zpět | 1 | 5 | 0 | 2 | 1 | 14 | 0 | 0 | 0 |
| 3 | propadlo | 1 | 6 | 1 | 4 | 1 | 18 | 1 | 2 | 0 |
| 4 | těžká | 1 | 26 | 2 | 8 | 1 | 63 | 3 | 4 | 0 |
| 5 | nejtěžší | 1 | 55 | 3 | 11 | 2 | 125 | 4 | 6 | 0 |
| 6 | 2 kuličky | 2 | 35 | 1 | 9 | 2 | 593 | 3 | 6 | 0 |

Úrovně 4–6 vybral generátor z 3 000–15 000 náhodných kandidátů (hustota drážek 28–30 %), podmínky: délka, aspoň 3–4 riskantní kroky (u úrovně 6 aspoň 2), kuličky projedou aspoň 5 stěn, 0 tichých slepých stavů. U úrovně 6 navíc: aspoň 2 kroky, kdy jedna kulička zastaví o druhou, a první kulička zapadne až ve 2. polovině řešení. Úroveň 6: prošel 1 z 10 000 kandidátů (4 seedy po 2 500, hustota 0,28, 2 propadla před prořezáním).

Kontrola: data v `prototype-levels.json` přepočítal druhý, nezávisle napsaný řešič přímo podle textu BRIEF §3 (formát `CellId` z §5.1). Shoda ve všech 6 úrovních: řešení vede k výhře, délka nejkratšího řešení, počet stavů i 0 tichých slepých stavů. Tato kontrola a kontrola kritikem odhalily problém s kuličkami ve stejné výšce, které míří do stejného rohového pole: výsledek záležel na pořadí podle barvy, což hráč nemůže odvodit. Pravidlo je teď symetrické (srážka, BRIEF §3.4 krok 4) a data jsou přepočítaná. Úrovně 1–5 se nezměnily, úroveň 6 je nová.

Ověření proveditelnosti 3 kuliček: z 60 kandidátů prošel 1 (13 tahů, 63 796 stavů, 0 tichých slepých). Generátor pro 3 kuličky tedy potřebuje řádově tisíce kandidátů a rychlou reprezentaci stavu (celočíselný klíč, ne řetězce). Viz BRIEF §5.

## Průchod krok za krokem

Zápis pole: `<stěna>:<i>,<j>` podle BRIEF §5.1 (`+y` = horní, `+z` = přední, `+x` = pravá, `-y` spodní, `-z` zadní, `-x` levá ve výchozí poloze). „Podlaha“ je stěna ve výchozím pojmenování, která je po tahu dole. U každého kroku jsou ostatní tahy: `+k` = o kolik tahů se řešení prodlouží, `TRAP` = kulička spadne do propadla, `+0` = jiné stejně krátké řešení.

### Úroveň 1: jeden tah
Hráč vidí kuličku nahoře uprostřed a drážku, která vede k sobě přes přední hranu do jamky. Kolem kostky pulzují 4 šipky, ta dolů nejvýrazněji. Přejetím dolů se kostka překlopí k hráči, přední stěna je podlaha a kulička sjede do jamky. Jiný tah kuličkou nepohne (drážka vede jen jedním směrem), hráč tedy rychle zjistí, že „kuličky jedou tam, kam táhnu“.

### Úroveň 2: přes hranu a zpátky
Kulička jede doprava přes hranu na pravou stěnu (pravá stěna je podlaha, kulička zůstane ležet hned za hranou). Druhý tah vrátí kostku zpět, pravá stěna je zase svislá a kulička sjede po ní dolů do jamky. Učí: kulička na vodorovné stěně stojí, na svislé jede dolů.

### Úroveň 3: propadlo
Po 1. tahu leží kulička na přední stěně těsně nad propadlem. Nejpřirozenější tah „vrátit zpět“ (nahoru) ji pošle do propadla, to je první riskantní rozhodnutí. Správně je překlopit doleva, kulička se vrátí přes hranu na levou stěnu, pak přes hranu na horní stěnu a po ní do jamky.

### Úrovně 1–6 výstup řešiče
```
 L1 {"solutionLength":1,"shortestSolutions":1,"states":6,"deadEndShare":0,"silentDead":0} risky 0 silent 0 costlySteps 0 grooves 2
 1. down → floor front; red +y:1,1 → +y:1,2 → +z:1,2 (sinks)  | other swipes: up: +2, left: +1, right: +1
 L2 {"solutionLength":2,"shortestSolutions":1,"states":14,"deadEndShare":0,"silentDead":0} risky 0 silent 0 costlySteps 0 grooves 5
 1. right → floor right; red +y:0,1 → +y:1,1 → +y:2,1 → +x:2,1  | other swipes: up: +1, down: +1, left: +2
 2. left → floor bottom; red +x:2,1 → +x:1,1 → +x:0,1 (sinks)  | other swipes: up: +1, down: +1, right: +2
 L3 {"solutionLength":4,"shortestSolutions":1,"states":18,"deadEndShare":0.05555555555555558,"silentDead":0} risky 1 silent 0 costlySteps 2 grooves 6
 1. down → floor front; red -x:2,0 → -x:2,1 → -x:2,2 → +z:0,2  | other swipes: up: +2, left: +1, right: +1
 2. left → floor left; red +z:0,2 → -x:2,2  | other swipes: up: TRAP, down: +1, right: +2
 3. down → floor top; red -x:2,2 → +y:0,2  | other swipes: up: +2, left: +4, right: +2
 4. left → floor back; red +y:0,2 → +y:0,1 (sinks)  | other swipes: up: +2, down: +1, right: +2
 L4 {"solutionLength":8,"shortestSolutions":1,"states":63,"deadEndShare":0.06349206349206349,"silentDead":0} risky 3 silent 0 costlySteps 4 grooves 26
 1. right → floor right; red +y:1,2 → +y:2,2 → +x:2,2  | other swipes: up: +1, down: TRAP, left: +2
 2. down → floor front; red +x:2,2 → +z:2,2  | other swipes: up: +2, left: +1, right: +2
 3. left → floor bottom; red +z:2,2 → +z:2,1  | other swipes: up: +2, down: TRAP, right: +2
 4. down → floor left; red +z:2,1 → +z:1,1 → +z:0,1 → -x:1,2  | other swipes: up: +2, left: +1, right: +1
 5. right → floor front; red -x:1,2 → +z:0,1  | other swipes: up: +1, down: +1, left: +2
 6. up → floor bottom; red +z:0,1 → +z:0,0 → -y:0,2  | other swipes: down: +2, left: +2, right: +4
 7. up → floor back; red -y:0,2 → -y:0,1 → -y:0,0 → -z:0,0  | other swipes: down: +2, left: +2, right: TRAP
 8. left → floor left; red -z:0,0 → -x:0,0 (sinks)  | other swipes: up: +1, down: +1, right: +2
 L5 {"solutionLength":11,"shortestSolutions":2,"states":125,"deadEndShare":0.040000000000000036,"silentDead":0} risky 4 silent 0 costlySteps 6 grooves 55
 1. up → floor back; red +z:2,1  | other swipes: down: +0, left: TRAP, right: TRAP
 2. up → floor top; red +z:2,1 → +z:2,2 → +y:2,2  | other swipes: down: +2, left: TRAP, right: TRAP
 3. right → floor right; red +y:2,2 → +x:2,2  | other swipes: up: +1, down: +1, left: +2
 4. down → floor back; red +x:2,2 → +x:2,1  | other swipes: up: +2, left: +2, right: TRAP
 5. right → floor bottom; red +x:2,1 → +x:1,1 → +x:0,1 → -y:2,1  | other swipes: up: +1, down: +1, left: +2
 6. up → floor right; red -y:2,1 → +x:0,1  | other swipes: down: +2, left: +1, right: +1
 7. left → floor back; red +x:0,1 → +x:0,0  | other swipes: up: +4, down: +2, right: +2
 8. up → floor top; red +x:0,0 → +x:1,0  | other swipes: down: +2, left: +1, right: +1
 9. down → floor back; red +x:1,0 → -z:2,1  | other swipes: up: TRAP, left: +1, right: +1
 10. up → floor top; red -z:2,1 → -z:2,2 → +y:2,0  | other swipes: down: +2, left: +3, right: +2
 11. up → floor front; red +y:2,0 → +y:2,1 (sinks)  | other swipes: down: +2, left: +1, right: +1
 L6 {"solutionLength":9,"shortestSolutions":2,"states":593,"deadEndShare":0.03709949409780777,"silentDead":0} risky 3 silent 0 costlySteps 6 grooves 35
 1. right → floor right; blue +y:0,1 → +y:1,1 → +y:2,1; red -y:0,2 → -y:1,2 → -y:2,2 → +x:0,2  | other swipes: up: TRAP, down: +1, left: +2
 2. down → floor front; red +x:0,2 → +z:2,0; blue +y:2,1 → +y:2,2 → +z:2,2  | other swipes: up: +2, left: +1, right: +1
 3. down → floor left; blue +z:2,2 → +z:1,2 → +z:0,2; red +z:2,0  | other swipes: up: +2, left: +2, right: +2
 4. left → floor bottom; red +z:2,0 → -y:2,2; blue +z:0,2 → +z:0,1 → +z:0,0 → -y:0,2  | other swipes: up: +1, down: +1, right: +2
 5. right → floor left; blue -y:0,2; red -y:2,2 → -y:1,2  | other swipes: up: +2, down: TRAP, left: +4
 6. up → floor front; blue -y:0,2 → +z:0,0; red -y:1,2 → +z:1,0  | other swipes: down: TRAP, left: +1, right: +1
 7. down → floor left; blue +z:0,0 → -x:0,2; red +z:1,0 → +z:0,0  | other swipes: up: +2, left: +2, right: +4
 8. down → floor back; blue -x:0,2 → -x:0,1 (sinks); red +z:0,0  | other swipes: up: +1, left: +5, right: +0
 9. right → floor top; red +z:0,0 → +z:0,1 (sinks)  | other swipes: up: +2, down: +4, left: +2
```

### Co z průchodu plyne
- **Úroveň 4 (těžká):** 8 tahů s jediným nejkratším řešením. Ve 3 z 8 kroků vede jeden ze tří zbývajících tahů do propadla. Klíčový moment je krok 3: kulička leží na přední stěně, nabízí se „k sobě“, ale ten ji pošle do propadla `+z:1,2`. Správně je doleva, aby kulička udělala jen krok o jedno pole a zachytila se. Hráč musí číst, která drážka na podlaze vede kam.
- **Úroveň 5 (nejtěžší):** 11 tahů, 3 propadla. V prvních dvou krocích vedou 2 ze 3 jiných tahů do propadla. Prvním tahem se kulička nepohne, jen se připraví směr gravitace. To je hlavní „aha“: někdy je správný tah ten, který „nic neudělá“.
- **Úroveň 6 (2 kuličky):** 9 tahů, 2 nejkratší řešení. Červená dvakrát zastaví o stojící modrou (kroky 5 a 7; srážka podle BRIEF §3.4 krok 4 se do tohoto počtu nepočítá a v řešení žádná není), modrá tedy slouží jako zarážka. Modrá zapadne v kroku 8, červená až posledním tahem. Ve 3 krocích vede jiný tah do propadla a v 6 krocích stojí chybný tah ≥ 2 tahy navíc.
- Mechanika dává zajímavá rozhodnutí od úrovně 3. Nejde vyřešit náhodným klikáním bez rizika, protože propadla jsou na místech, kam vede nejpřirozenější tah. Mechanika projde krokem 5 skillu.

## Rizika, která papír neověří
- Jestli hráč 3D stav přečte dost rychle (skleněná kostka, natočení po tahu). Ověří hratelný prototyp a test s lidmi (BRIEF §18).
- Hustota drážek 55–64 u úrovní 5–6 může na mobilu působit nepřehledně. V prototypu sledovat. Pokud ano, generátor má strop drážek podle fáze (BRIEF §5.5).
