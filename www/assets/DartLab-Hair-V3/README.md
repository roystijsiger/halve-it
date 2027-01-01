# DartLab — Streetwear Collection

24 extra kledingassets: 12 broeken en 12 paar schoenen, met onder andere cargo's, techwear, denim, joggers, nette wedstrijdbroeken, high-tops, runners, skate sneakers en nette schoenen.

## Installatie

1. Voeg de nieuwe PNG's uit `assets/trousers/` en `assets/shoes/` toe aan je bestaande avatar-assetroot. Laat alle bestaande kleding staan.
2. Voeg de entries uit `streetwear-options.patch.json` per sleutel toe aan `catalog.options`. De complete referentiecatalogi (`catalog.json`, `catalog.js`) bevatten ook de V1-, Hair V2/V3-, Premium Clothing- en Darts Collection-opties. Overschrijf je eigen aangepaste catalogus niet.
3. Optioneel: neem de voorstellen in `shop-items.suggested.json` over in de bestaande Career Shop. Dat bestand geeft uitsluitend voorgestelde prijzen in fictief carrièregeld. Pas rarity, ownership, valuta-id en winkelprijzen aan de bestaande economie aan. Geen enkel item geeft een gameplayvoordeel.

Alle assets gebruiken hetzelfde 512 × 768 RGBA avatarcanvas. De standaardlaagvolgorde blijft: trousers → shoes → skin → jersey → eyes → brows → beard → hair. Niet trimmen, apart schalen of verschuiven. Door de verschillende pasvormen en schoenhoogtes zijn de omtrekken bewust niet voor ieder kledingstuk identiek.

## Bronmodel

De broekmodellen gebruiken de oorspronkelijke avatarbroek met nieuwe pasvormen, naden, manchetten, panelen en cargo-zakken. De schoenmodellen zijn originele geometrieën met verschillende leesten, zolen, hoogtes en kleurpanelen. Geen externe merkartwork gebruikt.

Het meegeleverde Blender-bestand bevat de V3-avatarbasis en de 24 nieuwe kledingcollecties. Opnieuw genereren (Blender 4.3+):

```sh
blender -b /pad/naar/DartLab-avatar-v3.blend --python source/build_streetwear.py
```

De previews tonen de echt meegeleverde PNG's in combinatie met de basislagen. Het pakket bevat geen appcode of geanimeerde kleding.
