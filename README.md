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

## X01 dartbord

Kies tijdens X01 voor **Dartbord** om pijlen afzonderlijk in te voeren. Tik op
de plek van de pijl; houd vast en verschuif voor een vergrote, fijnere selectie.
Laat los om de pijl vast te leggen. Gebruik **MISS** voor een misser en
**Wissen** om de laatste pijl te verwijderen. Het dartkeyboard blijft een
alternatief voor invoer met een toetsenbord.
De gekozen invoermethode wordt per spelersnaam en speltype op het apparaat
onthouden en automatisch gekozen als die speler weer aan de beurt is.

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
respectievelijk 15 en 20 minuten.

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
