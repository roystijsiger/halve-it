# DartLab — Pro Practices: onderzoeksindex

Onderzocht op 30 december 2026. Doel: een bibliotheek van oefenspellen die professionele (huidige én voormalige) darters aantoonbaar gebruiken, demonstreren of aanbevelen. Niet bedoeld als bewijs dat een speler een spel heeft uitgevonden of dagelijks nog hetzelfde schema volgt.

## Leeswijzer

- **G** — spelmechaniek goed gedocumenteerd; eventueel nog een klein implementatiebesluit.
- **D** — gedeeltelijk gedocumenteerd; ten minste één essentiële parameter of regel ontbreekt.
- **V** — relevante videobron gevonden; regels nog uit de gesproken demonstratie halen.
- **Linksoort:** interview/eigen uitleg, verslag met citaten, of demonstratie. De video's zijn geïndexeerd via hun titel/beschrijving en bijbehorende artikelen, niet integraal bekeken.
- Titels van oefeningen die geen officiële naam hebben, zijn functionele werktitels. Gedeelde routines staan bij meerdere spelers, maar horen in de app maar één onderliggende game-engine te gebruiken.
- De onderstaande parameters die als app-voorstel zijn aangeduid, komen niet noodzakelijk van de professional zelf.

## 1. Stephen Bunting

**Bron B1:** [The Bunting Effect — These Darts Tips Can Improve Any Player](https://www.youtube.com/watch?v=dV3vlktr3gc) · [Decent Darts: samenvatting, kopje Bonus Tip: Practice Routine](https://decentdarts.com/stephen-bunting-gives-his-ultimate-tips-to-get-better-at-darts/)

**Bron B2:** [The Bunting Effect — How To Hit Doubles Consistently](https://www.youtube.com/watch?v=APAKIGIdhmo) · [DartsNews: golden rules for finishing under pressure](https://dartsnews.com/pdc/if-you-cant-hit-a-double-it-doesnt-matter-how-big-you-score-stephen-buntings-golden-rules-for-finishing-under-pressure)

| ID | Oefening | Status | Regels / informatie | Bron |
|---|---|---|---|---|
| BUN-01 | 501 vs dartlimiet | G | Speel 501 volgens het format van een komende wedstrijd. Bepaal de dartlimiet op basis van niveau van de denkbeeldige tegenstander. Bunting hanteert als richtwaarde 15 pijlen; een snelle finish levert een leg op, te laat finishen kost een leg. Verlaag de limiet wanneer je een niveau beheerst. | B1 |
| BUN-02 | Favourite doubles | G | 15 pijlen op D16, 15 op D20 en 15 op bull. Noteer treffers; herhaal als het resultaat tegenvalt. | B2 |
| BUN-03 | Round the Board Doubles | G | D1–D20 en bull in volgorde, doorgaan na een treffer. Meet gebruikte pijlen. Een moeilijkere terugvalvariant is genoemd; precieze miss-trigger nog verifiëren. | B2 |
| BUN-04 | Doubles assessment | D | Een Reddit-gebruiker beschrijft naar aanleiding van Buntings video 15 pijlen per dubbel D1–D20 en het aantal treffers per dubbel noteren. Geen primaire verificatie van deze volledige 300-dartvariant. | [Discussie](https://www.reddit.com/r/Darts/comments/1n38ci5) / B2 |

**Implementatiebesluit BUN-01:** het tekstverslag noemt minder dan 15 als winst en meer dan 15 als verlies, maar zegt niet expliciet wat er op precies dart 15 gebeurt. Definieer in DartLab een inclusieve grens (checkout op dart 15 = winst); markeer die keuze als eigen interpretatie totdat de video dit definitief bevestigt.

Aanvullende video's: [My Darts Practice Routine](https://www.youtube.com/watch?v=XtiFtTbSDwU) · [Do THIS To Improve At Darts](https://www.youtube.com/watch?v=Z1PFZB4j2TA) · [At Home With Bunting: WK-voorbereiding](https://www.youtube.com/watch?v=ek7HHHzBRBo).

## 2. Meer bekende darters — concrete routines

| ID | Darter(s) | Oefening | Status | Regels / informatie | Bron |
|---|---|---|---|---|---|
| MVG-01 | Michael van Gerwen, Vincent van der Voort | 7 out of 10 | D | Finish 51 t/m 60: één poging per score. Minimaal zeven successen nodig om door te gaan naar 61–70, enz. Het precieze aantal darts per poging en gedrag bij falen worden niet expliciet vermeld. | [MvG-livestreamverslag](https://dartsnews.com/pdc/zero-i-never-used-to-practise-michael-van-gerwen-makes-remarkable-admission-during-his-first-online-stream) |
| MVG-02 | Michael van Gerwen | 121 | G/D | Hij noemt 121 zijn favoriete oefenspel. De bankervariant is door Nicholson bevestigd als gezamenlijk gespeeld; zie NIC-01. | [MvG-interview](https://dartsnews.com/pdc/zero-i-never-used-to-practise-michael-van-gerwen-makes-remarkable-admission-during-his-first-online-stream), [Nicholson](https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678) |
| MVG-03 | Michael van Gerwen | Half It – 3 lives | D | Nicholson noemt een variant met drie levens; na drie mislukte beurten op dezelfde opdracht verlies je een leven. Verdere details: zie NIC-02. | [Nicholson](https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678) |
| VIN-01 | Vincent van der Voort | 121 to 150 | G | Begin op 121, uit binnen negen pijlen: +1. Mislukken: terug naar 121. Doel: 150 finishen. | [Vincent vertelt over zijn training](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/vincent-van-der-voort-practice-routine/) |
| VIN-02 | Vincent van der Voort | Double sequence | D | Finish achtereenvolgens 40, 36, 32, 24, 20, 16, 12, 8, 4, 2. Bij falen terug naar 40. De bron laat 28 weg en noemt geen dartlimiet; niet stilzwijgend corrigeren. | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/vincent-van-der-voort-practice-routine/) |
| VIN-03 | Vincent van der Voort | 1100 in 30 darts | G | Tien beurten; streef naar 1100 totaal (110 per beurt). | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/vincent-van-der-voort-practice-routine/) |
| VIN-04 | Vincent van der Voort | Mid-range finishes | D | Finishes 61–120 oefenen; precieze volgorde/limieten onbekend. | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/vincent-van-der-voort-practice-routine/) |
| LIT-01 | Luke Littler | Tournament 501 vs bot | G | 501 tegen een dartsbot in het format van het aanstaande toernooi, inclusief sets wanneer toepasselijk. Botniveau niet bekend. | [Interviewverslag](https://dartsnews.com/pdc/actually-caught-my-dad-going-to-the-chippy-instead-of-me-going-bowling-luke-littler-recalls-paparazzi-blunder-in-sealing-saudi-title-on-eve-of-19th-birthday) |
| DOB-01 | Chris Dobey | Bull warm-up | G | 20–30 minuten op bull mikken om nauwkeurigheid te oefenen. Geen puntendoel genoemd. | [Interview met talkSPORT, transcriptfragment](https://decentdarts.com/chris-dobey-reveals-his-crazy-long-warm-up-routine-for-darts-practice/) |
| DOB-02 | Chris Dobey | 121 – 6 darts | D | 121 met een oefenpartner en zes pijlen om uit te gooien; verder niet gespecificeerd welke terugvalregel geldt. | [Zelfde bron](https://decentdarts.com/chris-dobey-reveals-his-crazy-long-warm-up-routine-for-darts-practice/) |
| DOB-03 | Chris Dobey | Around the Doubles | D | Oefent dubbels rondom het bord; volgorde en strafregels onbekend. | [Zelfde bron](https://decentdarts.com/chris-dobey-reveals-his-crazy-long-warm-up-routine-for-darts-practice/) |
| BOB-01 | Bob Anderson | Bob's 27 | G | Start 27. D1 t/m D20 en bull, steeds drie pijlen. Per raak: voeg de dubbelwaarde toe. Hele beurt gemist: trek die waarde eenmaal af. Bij ≤0 afgelopen. | [Dr. Darts, editie 49, p. 3](https://darts501.com/dr-darts-newsletter-archive/dr-darts-newsletter-archive-issue-49.pdf#page=3), [Darts World](https://dartsworld.com/2020/06/game-of-the-day-bobs-27/) |
| WHI-01 | Simon Whitlock | Double Doubles | G | Volgorde D1–D20; raak dezelfde dubbel tweemaal in drie darts om door te gaan. De sponsor beschrijft ook eigen uitbreidingen met ruimere limieten. | [Winmau](https://winmau.com/blogs/news/double-doubles-a-darts-training-game-for-champions) |
| WHI-02 | Simon Whitlock | Half It – Shanghai bonus | G/D | Half It met +100 extra als je op een nummerronde 15–20 een single, double en treble van het doel raakt. Zie NIC-02. | [Nicholson](https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678) |
| JVD-01 | Jules van Dongen | Stars & Stripes | G/D | Vier starts: 40/36/32/24. Normale double-out; succes +1, mislukte out −1. Doel 10 per start. Na een finish kunnen resterende pijlen voor een nieuwe poging op dezelfde out worden gebruikt. Randgevallen rond mislukte resterende darts en scoreminimum verifiëren. | [Winmau](https://winmau.com/blogs/news/the-new-game-stars-stripes-by-godartspro), [Darts World](https://dartsworld.com/2024/05/stars-and-stripes/) |
| WRI-01 | Peter Wright | Back-to-back 180s | G | Twee opeenvolgende maximale beurten. Speelt dit soms na warming-up; geen vaste sessieduur buiten zijn bloklimiet. | [Peter Wright bij Red Dragon](https://www.reddragondarts.com/blogs/news/practice-helps-make-peter-perfect) |
| WRI-02 | Peter Wright | Single Doubles | D | Telkens een dubbel rondom het bord; details niet gespecificeerd. | [Zelfde bron](https://www.reddragondarts.com/blogs/news/practice-helps-make-peter-perfect) |
| HAM-01 | Andy Hamilton | 180s in 15 minutes | G | Gooi zoveel mogelijk 180s in een kwartier. | [Hamiltons routine](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/andy-hamilton-practice-routine/) |
| HAM-02 | Andy Hamilton | Checkout blocks | D | Oefent 80–120 en daarna 121–170, afgewisseld met power scoring. Exacte pogingen/volgorde onbekend. | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/andy-hamilton-practice-routine/) |
| HAM-03 | Andy Hamilton | Two doubles round the board | D | Alle dubbels twee keer raken. Onbekend of dit in dezelfde beurt moet gebeuren. | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/andy-hamilton-practice-routine/) |
| HAM-04 | Andy Hamilton | End on 180 | G | Sluit een eigen trainingssessie af met een 180. | [Zelfde bron](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/andy-hamilton-practice-routine/) |
| MIT-01 | Scott Mitchell | 1000 on Bull | D | De BDO-wereldkampioen beschrijft 1000 punten op bull; bij missen opnieuw beginnen. Of de 25 meetelt en of een volledige beurt of dart de reset veroorzaakt is niet duidelijk. | [Global Darts, interview (DE)](https://www.globaldarts.de/globalDartsDE/interviews/ScottMitchell.html) |
| MIT-02 | Scott Mitchell | Perfect Doubles Round | D | Start op bull en ga de dubbels rond. Een misser leidt tot herstart. Exacte beurtstructuur/volgorde verifiëren. | [Zelfde bron](https://www.globaldarts.de/globalDartsDE/interviews/ScottMitchell.html) |
| CAV-01 | Jamie Caven | Checkout ladder 81–100 | D | Begin op 81; binnen drie pogingen uit: +1, anders −1. Elke poging begint opnieuw op de doelstand. Doel 100. Hoeveel pijlen per poging staat niet helemaal eenduidig; beginners kunnen 41–60 gebruiken. | [Dr. Darts, editie 49, p. 3–4](https://darts501.com/dr-darts-newsletter-archive/dr-darts-newsletter-archive-issue-49.pdf#page=3) |
| CAV-02 | Jamie Caven | 1000 on 20 | G | Alleen de 20-sector telt, tot een totaal van minstens 1000. | [Zelfde bron](https://darts501.com/dr-darts-newsletter-archive/dr-darts-newsletter-archive-issue-49.pdf#page=4) |
| DEL-01 | Keith Deller; ook Phil Taylor volgens Deller | Timed Checkout Ladder | G/D | Na warming-up twee uur finishes vanaf 80; na succes +1, streef naar 130. Leg hoogste behaalde stand vast. Dartlimiet niet genoemd. | [Deller in Dr. Darts, editie 49, p. 4](https://darts501.com/dr-darts-newsletter-archive/dr-darts-newsletter-archive-issue-49.pdf#page=4) |
| WAD-01 | James Wade | Long Set Match | G | 501 met trainingspartner, meestal best of 11 sets, vijf legs per set. | [Interview Darts1](https://www.darts1.de/interviews/wade4e.php) |
| THO-01 | Robert Thornton | Doubles & Trebles Round | D | Rond het bord langs dubbels en trebles. Geen verdere regels. | [Interview Darts1](https://www.darts1.de/interviews/thornton3e.php) |
| ROI-01 | Bernd Roith | Doubles with penalty | D | D1–D20 plus bull. Per drie pijlen minstens eenmaal raak; bij falen moet de dubbel twee keer worden geraakt. Niet duidelijk hoe de straf zich opstapelt. Daarnaast T10–T20 oefenen. | [Global Darts interview](https://www.globaldarts.de/globalDartsEN/interviews/BerndRoith.html) |
| ROS-01 | Michael Rosenauer | Computer level 5 | D | Speelt tegen computer: niveau 5 geeft volgens hem circa 18 darts om uit te gaan, tegenstander gebruikt hoogstens twee à drie dubbeldarts. Niet genoeg voor exacte botsimulatie. | [Interview Darts1](https://www.darts1.de/interviews/rosenauer2e.php) |
| EVA-01 | Ricky Evans | 121, Cricket, Tonnes | V | De drie spellen worden genoemd in een video waarin Evans ze uitlegt. Varianten en puntentelling uit video halen. | [Rapid Ricky Evans Explains Darts Practice Games](https://www.youtube.com/watch?v=OOGuXfb36lw) |
| NIJ-01 | Wessel Nijman | 121 | D/V | Video over zijn favoriete routines; een kijker verwijst specifiek naar 121. Zijn exacte variant nog rechtstreeks in video verifiëren. | [Practice Routines with Wessel Nijman](https://www.youtube.com/watch?v=Q0V07Kt6UY8), [secundaire demonstratie](https://www.youtube.com/watch?v=dIUPON-eEBo) |
| GRE-01 | Beau Greaves | Two-dart finishes | D | Oefent tweepijlsfinishes en andere checkouts die onder druk nodig zijn. Geen scorelijst, limiet of slagingsdoel. | [Interview Doncaster Free Press](https://www.doncasterfreepress.co.uk/news/what-doncaster-darts-ace-beau-greaves-was-thinking-as-she-beat-the-men-9523630) |

## 3. Paul Nicholson — 10 spelregels en gedeelde proftrainingen

Nicholson beschrijft vijf oefenspellen en vijf individuele drills. De koppelingen met andere professionals hieronder berusten op zijn eigen toelichting; niet elk spel is zijn uitvinding.

Bron N1: [Sporting Life — five practice games](https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678).
Bron N2: [Sporting Life — five practice drills](https://www.sportinglife.com/darts/news/darts-tips-practice-drills-from-paul-nicholson-to-help-you-improve-your-game/178998).

| ID | Spel | Status | Regels (compacte samenvatting) | Bron |
|---|---|---|---|---|
| NIC-01 | 121 Banker | G | Team van 2–3; negen darts totaal per checkout vanaf 121. Uit: +1. Mislukt: terug naar 121 of laatste binnen drie pijlen behaalde checkout (banker). Roteer startspeler. | N1 |
| NIC-02 | Half It | D | Start 40. Volg scorekaart; geslaagd = punten erbij, mislukt = totaal halveren en doel herhalen. Exacte volgorde en afronding uit scorekaart/video verifiëren. | N1 |
| NIC-03 | Golf | G | Doelen 1–18, drie pijlen elk. Beste treffer: T −1, D 0, S +1, geen +2. Laagste totaal wint. Gelijkspel: 19,20,bull. | N1 |
| NIC-04 | Hog | G/D | Dubbel 1–20 en bull. Twee treffers per beurt: volgende dubbel plus extra beurt. Bij mislukking kan derde dart op bull je beurt redden. Controleer randgeval met één dubbel. | N1 |
| NIC-05 | One Dart Double Race | G | Elke beurt max. drie verschillende nog open dubbels. Raak = afvinken; drie raak = extra beurt. Inclusief bull. Eerste klaar wint. | N1 |
| NIC-06 | Rock Around the Clock | G | 1–20 en bull; maximaal drie darts per doel. Raak: vooruit, alles mis: één stap terug. | N2 |
| NIC-07 | Bogey Double and Split | D | Oefen oneven dubbels; bij raak op de single herstellen via een passende single en dubbel, bv. rest 17 → S9/D4. | N2 |
| NIC-08 | Doubles Snakes and Ladders | G | D1–D20/bull. Drie darts per doel: raak +1, alles mis −1. | N2 |
| NIC-09 | Advanced 201 | G | 201 uit in zes darts: leg winst, anders verlies. Best of 11. Alternatief: 9 darts of 101 in 6. | N2 |
| NIC-10 | Advanced Doubles – No Splits | G/D | Ga langs alle dubbels vanaf D1. Buiten missen mag; binnen de bedoelde dubbel missen: terug naar D1. Exacte classificatie afwijkende segmenten verifiëren. | N2 |

### Gedeelde spelerskoppelingen

| Spel | Naast Nicholson aantoonbaar gebruikt door of met |
|---|---|
| 121 Banker | Michael van Gerwen, Robert Thornton, Steve West |
| Half It | Simon Whitlock; Kevin Painter (extra opdracht: ≤7 punten); MvG (drie levens) |
| Hog | Mark Webster, Dave Chisnall (Nicholson zegt dat Chisnall het graag speelt) |
| One Dart Double Race | Barrie Bates, Wes Newton (zij leerden Nicholson het spel) |

Voor Half It staan o.a. 15–20, doubles, trebles, three colours, 65+, dezelfde sector en bull op de scorekaart. Behandel de precieze scorekaart als nog te controleren, niet als programmeerklare specificatie. Voor Golf geldt bij de bull-playoff: binnenste bull −1, buitenste bull 0, alle drie missen +1.

## 4. Videobronnen: uitpluizen vóór implementatie

Deze tabel is een werkvoorraad, geen bevestiging van onbekende regels. Sommige filmpjes gaan over meerdere routines.

| Darter(s) | Bron | Waarop letten |
|---|---|---|
| Luke Humphries & Mark Webster | [PDC: HOW TO PLAY DARTS EP4](https://www.youtube.com/watch?v=aFUWi67GA_c) / [Your Darts Journey: Practice Routines](https://www.youtube.com/watch?v=7Or-UyurP9A) / [seriesamenvatting Red Dragon](https://www.reddragondarts.com/blogs/news/luke-humphries-video-blog-1) | Rond het bord, singles, doubles, trebles, gevorderde checkoutdrills; exacte doelen en spelregels. |
| Luke Humphries | [Sky Sports Darts Dilemmas](https://www.youtube.com/watch?v=EUtHyyPtk1g&t=100s) | Praktijkadvies vanaf 1:40. |
| Wayne Mardle | [Practice Like A Pro](https://www.youtube.com/watch?v=vRxmKkzUHkQ) / [Straight 20s, embedded video bij Darts Corner](https://www.dartscorner.com/blogs/how-to/darts-practice-routines-to-help-improve-your-game) | Favoriete scoretraining Straight 20s; andere spellen en concrete regels. |
| Wayne Mardle | [Consistency and Rhythm](https://www.youtube.com/watch?v=jAL14AW8dCI) | Precisie en ritme. |
| Matthew Edgar | [Power scoring](https://www.youtube.com/watch?v=k6D6iZdYM5M) | Concrete scoring drill die volgens beschrijving veel op de tour wordt gespeeld. |
| Matthew Edgar | [Pro dart player practice drill](https://www.youtube.com/watch?v=vaYY4X2-fWI) | Exact spel en regels uit demonstratie. |
| Matthew Edgar & Kevin Painter | [Practice routine](https://www.youtube.com/watch?v=OMlVZFiFwX0) | Spellen die zij samen oefenen. |
| Darryl Fitton | [Weekly Practice Drills – Set Up Play](https://www.youtube.com/watch?v=BR4iQ6fOWmE) | Lage finishcombinaties en set-up play; doelen/punten. |
| Martin Schindler | [The best training game](https://www.youtube.com/watch?v=UfTxLgegWPw) | Spel demonstratie met MarcelScorpion; exacte regels. |
| Steve Beaton | [Darts Practice with Steve Beaton](https://www.youtube.com/watch?v=N9ijJyVCHWg) | Eigen routines volgens de beschrijving. |
| Dennis Smith | [Perfect Darts Practice](https://www.youtube.com/watch?v=94UBN277jjY) | Eigen trainingsvoorbereiding. |
| Jeff Smith | [Perfect Your Darts Throw](https://www.youtube.com/watch?v=baf3G6Ec2iw) | Trainingsroutines naast werptechniek. |
| Gerwyn Price | [Gerwyn Price's practice regime](https://www.youtube.com/watch?v=QVYbb8Kgeao) | Short over wat hij doet om te oefenen. |
| Nathan Aspinall | [Team Target interview](https://www.youtube.com/watch?v=lycOYY3BtgE) | Oefenroutine, partners en eventuele spellen. |
| Rob Cross | [Rob Cross Secret to a Clean Dart Release](https://www.youtube.com/watch?v=jeW7F6e31V8&t=490s) | Training vanaf 8:10. |
| Gian van Veen | [Learn The Perfect Darts Technique](https://www.youtube.com/watch?v=QWAc4yGLFEI&t=262s) / [Challenge Tour interview](https://www.youtube.com/watch?v=ngu3HGT64Ok) | Oefengewoontes vanaf 4:22 in eerste video en verdere routines in tweede. |
| Michael Smith & Paul Nicholson | [Paul Practices With…](https://www.youtube.com/watch?v=jmQxgOZnums) | Wat voor spel in deze rubriek wordt gespeeld; niet automatisch eigen vaste routine. |
| Ryan Searle & Gary Anderson | [Ryan Searle on practice sessions with Gary](https://www.youtube.com/watch?v=wVXIdNPc7Iw) | Vorm van hun trainingssessies; mogelijk vooral matchplay. |
| Mission Darts-serie (diverse profs) | [Checkout #1](https://www.youtube.com/watch?v=V_eTvzJGDIM) · [Bull #2](https://www.youtube.com/watch?v=vb4_6IJgvtk) · [Partner doubles #3](https://www.youtube.com/watch?v=9xjhusBBTyk) · [Scoring #5](https://www.youtube.com/watch?v=t5fu1hH0tFs) · [Doubles #7](https://www.youtube.com/watch?v=7BhRk09D_g4) | Per aflevering vaststellen wie het spel demonstreert en welke spelregels gelden. |

### Overige leads: wel trainingsgedrag, nog geen uniek spel

| Speler | Wat bevestigd is / nog ontbreekt | Bron |
|---|---|---|
| Damon Heta | Verschillende checkout- en scoringgames; namen/regels niet genoemd. | [Fox Sports interview](https://www.foxsports.com.au/en-AU/news/other/from-ashes-sledges-to-being-ridiculously-good-looking-the-aussie-star-taking-darts-by-storm/92rhfcbwrzd9czu63a8xt3my5) |
| Danny Noppert | Oefent onder andere met Gian van Veen; manager bedenkt finishes. Regels niet genoemd. | [DartsNews interview](https://dartsnews.com/pdc/everyone-can-play-well-at-home-but-you-need-to-play-matches-danny-nopperts-advice-to-darting-stars-of-the-future) |
| Mark Webster | Vooral 501 en finishing/doubles; Hog aantoonbaar via Nicholson. | [Darts1](https://www.darts1.de/interviews/webster3e.php) |
| Adrian Lewis | Matchplay en dubbels; geen specifiek spel. | [Darts1](https://www.darts1.de/interviews/lewis3e.php) |
| John Part | Speelt matches met partner. | [Darts1](https://www.darts1.de/interviews/part3e.php) |
| Martin Schindler & John Part | Raden o.a. 170-start, checkout 60, doelgericht gooien en denkbeeldige tegenstander op eigen niveau aan. Geen persoonlijke exacte spelparameters. | [FITBOOK interview](https://www.fitbook.de/mind-body/tipps-darts-profi) |
| Lisa Ashton | Oefende specifiek dubbels en checkouts. | [Sky Sports](https://www.skysports.com/darts/news/12078654/lisa-ashton-says-competing-on-the-pdc-pro-tour-is-improving-her-game) |
| Irina Armstrong | 501, dubbels en finishes. | [Darts1](https://www.darts1.de/interviews/armstrong3e.php) |
| Charlie Manby | Oefenblokken van 45 minuten met pauzes om toernooiritme na te bootsen; trainingsgames op app, niet getiteld. | [DartsNews](https://dartsnews.com/pdc/ive-never-hit-one-in-a-game-ive-missed-double-12-a-few-times-top-talent-charlie-manby-holds-development-tour-average-record-without-ever-hitting-nine-dart-finish) |
| Mark Hylton | Best-of-11 trainingscompetitie, 25+ competitieve legs, simuleert toernooiformat. | [Eigen routine](https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/mark-hylton-practice-routine/) |
| Raymond van Barneveld | Nicholson zag hem met MvG een wedstrijd best of 13 sets trainen. | [Nicholson: five practice games](https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678) |
| Darren Webster | Gespeelde oefensessies met 'winner stays on', volgens Nicholson. | [Sporting Life](https://www.sportinglife.com/darts/news/how-professional-and-amateur-darts-players-can-evolve-to-reach-new-levels-paul-nicholson-on-why-change-is-more-important-than-ever-before/208409) |

Niet alle profs hebben openbare specifieke oefenregels. Geen verzonnen training koppelen aan bijvoorbeeld Fallon Sherrock, Gary Anderson of iemand anders alleen om diens profiel te vullen.

## 5. Aanbeveling voor DartLab-implementatie (eigen ontwerp)

### Pro Practice: structuur

- Selecteer een darter, toon geverifieerde spelkaarten en eventueel trainingsroutine als playlist. Dezelfde game via verschillende profielen.
- Kies origineel (profparameters) of aangepast (persoonlijk niveau); bewaar afzonderlijke records per variant.
- Maak onderscheid tussen 'gebruikt door', 'gedemonstreerd door', 'aanbevolen door' en 'bedacht door'. Koppel de bron aan ieder spel. Geen impliciete officiële samenwerking suggereren.
- Oefeningen met ontbrekende spelregels nog niet als authentiek publiceren; eventueel expliciet als DartLab-variant markeren.
- Gebruik eigen teksten, illustraties en UI; bij publieke/commerciële publicatie de rechten op namen, foto's, merken en eventuele officiële partnersuggestie beoordelen. Bronnen linken in plaats van video's of tekst integraal overnemen.
- Mobiel: één scherm tijdens de training; actuele opdracht, resterende darts, voortgang en score-input. Gebruik de bestaande individuele S/D/T-input wanneer de exacte segmenten tellen.

### Voorbeeld: Bunting op eigen niveau

Neem de 3-dart average uit recente afgeronde 501-legs, inclusief dubbels. Een theoretische schatting van benodigde darts is:

```ts
const expectedDarts = 1503 / average;
// Afronden op dichtstbijzijnde volledige beurt (DartLab-keuze):
const dartLimit = Math.max(9, 3 * Math.round(501 / average));
```

| 3-dart average | Afgeronde indicatieve dartlimiet |
|---:|---:|
| 30 | 51 |
| 40 | 39 |
| 45 | 33 |
| 50 | 30 |
| 55 | 27 |
| 60 | 24 |
| 70 | 21 |
| 80 | 18 |
| 90 | 18 |
| 100 | 15 |

Dit is een startschatting, geen garantie of officiële Bunting-formule. Bijvoorbeeld 60 gemiddeld geeft theoretisch circa 25,05 darts; de dichtstbijzijnde veelvoud van drie is 24. Voor een mildere start kun je naar boven afronden. Beter nog: met genoeg historische data de mediaan van werkelijk uitgespeelde 501-legs gebruiken en een limiet kiezen die ongeveer 40–60% winst geeft; voor beginnende gebruikers een iets hoger succespercentage.

- Gebruik bij te weinig data een handmatige limiet of korte kalibratie.
- Leg de limiet vast vóór de match; pas hem niet midden in de wedstrijd aan.
- Binnen of precies op de limiet geldig double-out = speler +1 leg; niet uit na de limiet = tegenstander +1.
- Bust herstelt de score aan het begin van de beurt en verbruikte darts worden correct geteld volgens het gekozen spel. Geef nooit extra darts boven de limiet.
- Begin volgende leg op 501. Format selecteerbaar: best of 3/5/7/11, of sets.
- Registreer gewonnen/verloren legs, exacte darts-to-finish, restscore bij verlies, gemiddelden en checkoutpercentage. Veranderingen in niveau uitsluitend tussen matches.
- Na voldoende matches met bv. ≥70% winst één beurt minder; bij herhaaldelijk verlies één beurt meer. Drempels zijn een voorstel, geen door Bunting bevestigde waarden.

### Herbruikbare game-engines

| Engine | Parameters / voorbeelden |
|---|---|
| x01-limit-match | score, dartLimit, best-of, sets, inclusiveDeadline; Bunting 501 / Nicholson 201 |
| x01-bot | score, botLevel, tournamentFormat; Littler |
| checkout-ladder | start/goal, maxDarts, successStep, failMode(reset/step/stay/banker), bankerDarts, timeLimit; Vincent, Nicholson, Caven, Deller |
| checkout-block | scoreRange, minSuccess, attemptLimit, failsPolicy; MvG 7/10 |
| target-sequence | targets, hitRequirement, perVisitLimit, failPolicy, penalty, timeLimit; doubles around board, snakes and ladders, HOG |
| fixed-target-count | targets, dartsPerTarget, timer, scoreMode; Bunting doubles, Dobey bull, Hamilton 180 |
| scoring-total | visits/totalDarts, scoreGoal, eligibleTargets; Vincent 1100, Caven 1000 |
| streak | requiredConsecutive, target, resetMode; Wright 2×180 |
| points-penalty | startingScore, hitReward, missPenalty, eliminationLimit; Bob's 27, Half It |
| checkout-repetitions | startingScores, requiredNetPoints, attemptRules; Jules van Dongen |
| target-checklist-race | remaining targets, attempts per visit, bonus visits; Nicholson One Dart Double Race |
| golf-round | holes, best-hit reward, tiebreak; Nicholson |

Vermijd een afzonderlijke implementation class per professional. Maak presets met herbruikbare engine-configuraties, bronverwijzingen en expliciete statusvelden. Belangrijke datavelden:

```ts
interface ProPracticePreset {
  id: string;
  title: string;
  playerIds: string[];
  engineId: string;
  verification: 'documented' | 'partial' | 'video-only';
  attribution: 'used' | 'demonstrated' | 'recommended' | 'invented';
  sourceUrls: string[];
  originalRules: string;
  openQuestions: string[];
  originalConfig: Record<string, unknown> | null;
  adaptiveConfig: Record<string, unknown> | null;
}
```

### Geadviseerde eerste release

1. Bunting 501 vs dartlimiet + doubles-assessment (D16, D20, bull).
2. MvG/Vincent 7 uit 10 (eigen voorstel voor missende parameters duidelijk labelen).
3. Vincent 121-to-150 + 1100 scoring.
4. Bob's 27.
5. Whitlock Double Doubles.
6. Nicholson Advanced 201 + 121 Banker + Doubles Snakes and Ladders.
7. Littler 501 Tournament Bot.
8. Jules van Dongen Stars & Stripes na verificatie van randgevallen.

Dit is een brede eerste index, geen gegarandeerd volledige inventaris van alle ooit gepubliceerde proftrainingen. Exacte video's en ontbrekende regels kunnen bij een tweede onderzoeksronde worden aangevuld.
