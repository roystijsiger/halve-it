# DartLab

## Webapp ontwikkelen en installeren

Voer na `npm install` het volgende uit:

```sh
npm run dev
```

Open de lokale URL die in de terminal verschijnt. Wijzigingen in `www` worden
automatisch in de browser ververst. Stop de server met Ctrl+C.

De app is als webapp installeerbaar via het browsermenu. Dat werkt op
`localhost` en op een website met HTTPS. Na het eerste bezoek zijn de
spelonderdelen offline beschikbaar; foto's zijn offline beschikbaar nadat ze
eerder zijn geladen. Geluiden hebben mogelijk een internetverbinding nodig.
Namen en statistieken blijven in de opslag van
de betreffende browser of geïnstalleerde webapp staan; gegevens uit de
Cordova-app worden niet automatisch overgezet. De bestaande Android-build blijft
beschikbaar.

## Spelers en lokale gegevens

Gebruik **Spelersprofielen** om profielen aan te maken, te bewerken of te
verwijderen. Profielen en spelgegevens blijven lokaal op het apparaat; standaard
spelernamen werken als gast. Via **Backup & herstel** kun je de lokale database
exporteren of herstellen. Herstellen vervangt de bestaande gegevens pas na
bevestiging.

Bij een profiel kun je optioneel een foto maken of een foto uit je galerij
kiezen. De app verkleint de afbeelding en bewaart deze lokaal; ze gaat ook mee
in de backup. De camera-optie is afhankelijk van de mogelijkheden en
toestemming van je apparaat. Bestaande avatar-URL's blijven bewaard totdat je
ze vervangt of verwijdert, maar worden niet automatisch opgehaald.

Zie [de Phase 1 architectuur](./docs/phase-1-architecture.md) voor de database,
events, gegevensmigratie, hervatten van actieve spellen en bekende beperkingen.
De [Phase 2 voortgangsdocumentatie](./docs/phase-2-progression.md) beschrijft
XP, missies, prestaties, streaks, persoonlijke records en de progressiedatabase.
Open **Voortgang & missies** in de app of kies **Voortgang** bij een speler om
de lokale voortgang te bekijken en cosmetische beloningen uit te rusten.

## Career Mode

Kies **Spelen → Career Mode** met een lokaal spelersprofiel. Iedere speler
heeft een eigen offline carrière; de bestaande backup bevat ook deze gegevens.
Kies per seizoen kort (3 competitiewedstrijden en een toernooi met 8 spelers),
standaard (6 en 8) of lang (10 en 16). Elke wedstrijd is first to 2 legs met
double-out: 301 in de Pub League, 501 op de hogere tours.

Competitiewinst levert 10 rankingpunten op, verlies 2; toernooiwinst per
wedstrijd 20, verlies 5. Er zijn extra punten en virtueel prijzengeld voor
competitie- en toernooiwinst. Promotie wordt na het seizoen bepaald door
rankingpunten, niet door een verplicht dartgemiddelde. De volgende tour opent
bij respectievelijk 100, 220, 360, 520 en 700 punten. Andere fictieve
wedstrijden worden lokaal gesimuleerd en beïnvloeden de spelersstatistieken
niet. Afgebroken wedstrijden kun je opnieuw spelen; afgeronde uitslagen worden
bij het openen van de carrière zo nodig hersteld.

De competitiestand en het toernooischema tonen werkelijke driepijlsgemiddelden,
berekend uit geregistreerde punten en pijlen; een bust telt voor nul punten.
Oude wedstrijden hebben geen bewaarde botgemiddelden. Een sterretje betekent
dat gegevens ontbreken, bijvoorbeeld bij oudere wedstrijden of totaalinvoer
zonder bekend aantal pijlen. Een streepje betekent dat geen pijlen bekend zijn.
Gemiddelden in de stand gaan alleen over competitiewedstrijden van dat seizoen;
in het toernooischema gelden ze per wedstrijd.

De fictieve tegenstanders hebben individuele richtgemiddelden, speelstijlen en
dubbelkansen. Een dubbelkans is de ingestelde trefkans per pijl op een dubbel,
niet een gegarandeerd wedstrijdgemiddelde of checkoutpercentage.
De carrièrebots zijn afgestemd op gemiddelden over gespeelde wedstrijden:
korte wedstrijden en afzonderlijke beurten kunnen daar flink van afwijken.
Bots die op een triple mikken kunnen ook een aangrenzende single of triple
raken; sterkere spelers missen het bedoelde vak minder vaak.
Bestaande uitslagen en een al gestarte wedstrijd behouden hun instellingen;
nieuwe wedstrijden gebruiken de aangepaste afstelling.

### Avatar en cosmetics

Open **Avatar aanpassen** in het carrièreprofiel om in de Avatar Studio met
de categorieknoppen en pijlen je darter aan te passen. Basisitems zijn gratis;
in de Cosmetic Shop koop je kleding met je beschikbare carrièreprijzengeld.
De shop groepeert premium shirts, broeken en schoenen apart van beloningen.
Met **Passen** bekijk je een item op je avatar zonder het te kopen of je
opgeslagen outfit te veranderen. De premium- en streetwearcollecties bevatten
ook de extra kleding uit het meegeleverde assetpakket.
Een X01-overwinning en promotie naar de tweede tour ontgrendelen ieder een
exclusief shirt. De dartshirts hebben eigen achievements; hun voorwaarden,
zeldzaamheid en voortgang staan in de shop. Ze zijn niet te koop. Alleen het
Robin Hood-shirt is voor £250 verkrijgbaar: een echte Robin Hood is niet uit
de scores te herkennen. Gekochte en vrijgespeelde items staan in Inventory en blijven
ook na een nieuw seizoen beschikbaar. Alles is uitsluitend visueel en wordt
met de carrière lokaal en in backups opgeslagen.

Prestaties tellen in voltooide sessies. Een trainingsreeks telt alleen voltooide
Practice Like a Pro- en Checkout Trainer-sessies op opeenvolgende lokale dagen.
Bullseyes, T20 en Shanghai vereisen geregistreerde individuele pijlen; voor
Big Fish 170 en Nine Darter wordt de volledige finish gecontroleerd. Zonder
die details wordt een oude totaalscore daarvoor niet als bewijs gebruikt.
Bestaande prestaties en aantoonbare oudere resultaten worden meegenomen zonder
achteraf XP toe te kennen.

De catalogus in `www/assets/avatar/catalog.js` bevat de keuzes, standaardwaarden,
laagvolgorde en optionele `price` of `unlock` per item. Voeg bij nieuwe keuzes
de bijbehorende transparante PNG-varianten toe volgens de padtemplates; de
optionele `asset` koppelt een catalogus-ID aan een ander laagbestand. De
serviceworker neemt cataloguslagen automatisch mee voor offline gebruik. De
bestaande selectie bevat het starterpakket en de beschikbare V3-haaruitbreiding;
de niet-meegeleverde V2-kapsels zijn niet opgenomen.

## X01 dartbord

Kies tijdens X01 voor **Dartbord** om pijlen afzonderlijk in te voeren. Tik op
de plek van de pijl; houd vast en verschuif voor een vergrote, fijnere selectie.
Laat los om de pijl vast te leggen. Gebruik **MISS** voor een misser en
**Wissen** om de laatste pijl te verwijderen. Het dartkeyboard blijft een
alternatief voor invoer met een toetsenbord.
De gekozen invoermethode wordt per spelersnaam en speltype op het apparaat
onthouden en automatisch gekozen als die speler weer aan de beurt is.
Bij een botbeurt gaat de ingestelde wachttijd in nadat de caller klaar is.
Met de optie Direct speelt de bot meteen na de omroep; zonder caller gaat de
ingestelde wachttijd direct in. Dit geldt ook voor wedstrijden in Career Mode.
Een pijl die bust veroorzaakt wordt bij dartkeyboard en dartbord direct verwerkt.
Met **BUST** kun je ook zelf een bust doorgeven; bij een onbekende bustworp
worden geen score of ontbrekende pijlen verzonnen.

Als een finishdubbel tijdens een menselijke X01-beurt mogelijk was, vraagt
DartLab hoeveel pijlen daarop zijn gegooid, ook bij bust. Bij een finish via
totaalinvoer leidt de app het totale pijlaantal waar mogelijk af; alleen als
meerdere aantallen mogelijk zijn volgt een extra vraag. Je kunt de vragen
overslaan; onbekend is niet hetzelfde als nul. DartLab leidt het mikpunt
niet af uit de geraakte vakken. Bij Statistieken is het X01-checkoutpercentage
het aantal finishes gedeeld door de bekende finishdubbelpogingen. Overgeslagen
beurten en oude gegevens zonder deze registratie tellen niet mee. Bot- en
Ghost-beurten tellen niet mee. Dit werkt ook offline en in Career Mode.

## Heatmap en Half-It

Ook in Half-It kun je met **Dartbord** de werkelijke plek van elke pijl
invoeren, inclusief pijlen naast het doel. De bestaande knoppen blijven
beschikbaar. Bij een speciale opdracht kun je een ingevulde worp aantikken
om deze te wijzigen.

Bij **Statistieken** staat een heatmap met filters voor speler, spel en het
aantal recent geregistreerde pijlen. Pijlen zonder exacte locatie tellen mee
in het gekozen aantal, maar worden niet op de kaart getekend. Een pijl buiten
het scorebord wordt apart geteld; de MISS-knop bewaart geen locatie. Locaties
worden alleen voor nieuwe bord-invoer bij het bevestigen van de beurt lokaal
opgeslagen en zijn niet uit oude scores af te leiden. De kleuren tonen de
relatieve concentratie binnen de geselecteerde pijlen.

## Personal Coach

Open de offline coach via Home, Training of Profiel met een geselecteerd lokaal
profiel. De coach gebruikt uitsluitend voltooide sessies van die speler en
maakt een indicatief schema van drie trainingen; het eerste voorstel is voor
vandaag. Bij onvoldoende gegevens is het een algemeen startvoorstel.

Het X01-gemiddelde gebruikt de laatste 90 dagen en alleen beurten met bekende
pijlaantallen: minimaal 10 beurten en 30 pijlen. Een bust telt voor nul
punten. De maandvergelijking vereist per kalendermaand minimaal 5 beurten en
15 bekende pijlen. Consistentie is de spreiding van minimaal 10 beurten met
drie bekende pijlen; een lagere spreiding betekent gelijkmatiger, niet
automatisch beter. Totaalinvoer met onbekend pijlaantal telt niet mee.

De segmentanalyse vergelijkt twee opeenvolgende perioden van 30 dagen. Ze
gebruikt numerieke Half-It-doelen en Around the Clock-doelen; voor Around the
Clock telt de datum waarop de sessie is afgerond. Doeltypes zoals
single, dubbel en triple blijven apart. Dubbelpogingen met bekend doel komen
uit Bob's 27 en Around the Clock. Ongedaan gemaakte Bob-pijlen tellen niet
mee. Het dubbelpercentage verschijnt vanaf 15 pogingen; aantallen per
afzonderlijke dubbel kunnen klein en voorlopig zijn. X01 registreert normaal
niet waarop gemikt werd, dus de coach leidt daaruit geen gemiste dubbels af.

Checkout Trainer meet routekennis, geen daadwerkelijk geworpen checkouts.
Vanaf 10 antwoorden over 90 dagen toont de coach hoeveel routes aanbevolen of
een goed alternatief waren; andere geldige routes kunnen riskant zijn. De
heatmap gebruikt de bestaande geregistreerde bordlocaties, niet het mikpunt.

De vaardigheidsscore is een app-indicatie, geen officiële rating: scoring
weegt 60, doelgerichte dubbels 25 en routekennis 15. De scoringcomponent is
het X01-gemiddelde, begrensd op 100; de andere componenten zijn percentages.
Scoring is verplicht, ontbrekende onderdelen tellen niet mee en de beschikbare
gewichten worden herverdeeld. De score kan daardoor veranderen wanneer nieuwe
soorten metingen beschikbaar komen.

## Practice like a pro

Kies in het hoofdmenu een professional en start de getoonde oefening. De
tegelvolgorde is een momentopname van recente Engelstalige
Wikipedia-paginabezoeken, geen officiële populariteitsranglijst. De foto's
zijn lokaal beschikbaar; de fotocredits en licenties staan bij de tegels en
de oefeningen. Als er geen foto beschikbaar is, worden initialen getoond.
Gedeelde oefeningen staan één keer in de selectie. De bron staat bij de
speluitleg. Voer treffers per pijl in en corrigeer zo nodig de laatste pijl.
Bij de teamspellen worden spelers aangeduid met nummers. De uitkomsten van
deze oefeningen worden niet in de algemene statistieken opgeslagen.

De niveaus Gemakkelijk, Gevorderd en Moeilijk zijn app-varianten; Origineel
gebruikt de oorspronkelijke spelparameters:

| Oefening | Origineel | Gemakkelijk | Gevorderd | Moeilijk |
|---|---|---|---|---|
| 121 Banker | 9 pijlen | 18 pijlen | 15 pijlen | 12 pijlen |
| Vincent: 30 pijlen | 1100 punten | 400 punten | 700 punten | 900 punten |
| Bob's 27 | 27 startpunten | 100 | 60 | 40 |
| Double Doubles | 2 in 3 pijlen | 1 in 3 | 2 in 6 | 3 in 3 |
| Wright en Hamilton | 180 per beurt | minimaal 40 | minimaal 60 | minimaal 100 |
| Caven: scoren op 20 | 1000 punten | 250 | 500 | 750 |

121 Banker kan alleen of samen met twee of drie spelers gespeeld worden; de
dartlimiet is ook zelf in te stellen. De banker blijft een checkout binnen
drie pijlen. Bij Wright en Hamilton is de minimumscore ook zelf in te stellen.
De timers van Hamilton en Dobey zijn instelbaar; standaard zijn dat
respectievelijk 15 en 20 minuten. Bij oefeningen met een tijdslimiet staat
de resterende tijd groot in beeld. Waar de spelregels het toelaten toont snelle
invoer alleen relevante vakken en **Naast doel**. Daarbij wordt het werkelijk
geraakte vak niet verzonnen; via **Alle vakken tonen** kun je dat wel vastleggen,
ook als je naast het doel raakt. Bij score- en checkoutopdrachten blijven alle
benodigde vakken beschikbaar. Het Half-It-dartbord accepteert ook treffers
buiten de opdracht, zodat hun werkelijke locatie op de heatmap kan verschijnen.

Bij Stephen Bunting wordt de 501-limiet vóór de wedstrijd bepaald op basis van
het ingevoerde gemiddelde per drie pijlen: `max(3, rond(501 / gemiddelde))`
beurten. Een finish op de laatste toegestane pijl telt; een bust beëindigt
de beurt. De berekening is een app-keuze, geen officiële formule.

Bij Luke Littler is het oorspronkelijke botniveau onbekend. De app gebruikt
een eenvoudige, instelbare botsimulatie; het gekozen niveau is geen weergave
van Littlers daadwerkelijke trainingsbot. Dobey beschrijft een warming-up van
20–30 minuten; de ingestelde timer kan daarvan afwijken.

## Checkout engine

`www/js/checkout-engine.js` is shared by the trainer and X01. It runs in the
browser and can also be loaded with `require()` for tests. Scores are integers
from 2 to 170; available darts are 1, 2 or 3. Invalid arguments throw.

- `getAllValidCheckouts(score, darts)` returns every legal double-out route,
  including routes with misses and routes using fewer than the available darts.
- `getRecommendedCheckout(score, darts, preferences)` returns one route or
  `null`; `getAlternativeCheckouts` returns strategically comparable routes.
- `validateCheckout` returns `{ valid, reason }`; `evaluateCheckout` returns
  `{ classification, reason }`, with `PREFERRED`, `ALTERNATIVE`, `RISKY` or
  `INVALID`.
- `isCheckable(score, darts)` tests a specific number of darts;
  `isBogey(score)` tests whether a score is unfinishable in three darts.
- `getRecoveryOptions(score, darts, actualHit, preferences)` applies one
  actual hit to the score *before* that dart, with `darts` including that
  dart. It returns `BUST`, `CHECKOUT` or `CONTINUE`, the remaining score and
  a recommended route with the darts still in hand, if one exists.

Routes are arrays of dart objects. Input routes and hits may instead use
labels such as `S20`, `T20`, `D16`, `Bull` (25), `DBull` (50) and `Miss`.
Preferences are optional:

```js
const preferences = {
    preferredDoubles: ['D16', 'D20'],
    overrides: { '80/2': ['T20', 'D10'] }
};
CheckoutEngine.getRecommendedCheckout(80, 2, preferences);
```

Overrides can also use a score key (for every dart count); an override must
be a legal checkout within the requested darts or an error is thrown. Preferred
doubles are ordered. Ranking is a heuristic, not a probability model: it weighs
miss-to-single recovery with the actual darts left, dart count, difficult
setup targets, bust risk, bull finishes and double-halving chains. Different
players may reasonably prefer different routes.

### Package assessment

Both [`@tungstenstudio/outschart-generator`](https://gitlab.com/tungstenstudio/libs/outschart-generator)
and [`darts-checkout`](https://www.npmjs.com/package/darts-checkout) were
investigated. The first provides enumeration and miss-aware scoring, but its
published miss analysis checks against a three-dart chart rather than the
actual darts left. Its published chart also suggests bull setups for 132 and
135 and a bull finish for 130 despite regular-double routes. The alternative
accepts darts left and avoids unnecessary bulls, but is ESM-only and ranks
shorter routes first. Neither directly fits this unbundled Cordova application
and its recovery, preference and evaluation requirements. The local engine
reuses the existing dart model without adding a dependency.

The generated routes were also compared with the
[Darts501 checkout chart](https://darts501.com/Check.html). For example, 126,
130, 132 and 170 agree. Its discussion of 77 highlights why T19 is preferable
to T15 with three darts: a single 19 leaves a single-plus-double route, while
a single 15 leaves a harder finish. Other routes differ because the engine
weighs recovery and preferred doubles; a chart is not a unique solution.

Run tests with `npm test`.
