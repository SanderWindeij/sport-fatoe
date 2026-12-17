# Sport Fatoe – projectregels

## Doel
Persoonlijk gym-logboek (Basic-Fit) voor Sander, op iPhone en Android, zonder app store.

## Besluiten (13-12-2026)
- Web-app (PWA) op GitHub Pages vanaf `main` (root). Repo is openbaar: alleen code, nooit persoonlijke data.
- Data alleen lokaal op de telefoon (localStorage). Geen backend, account, sync, analytics. Backup = export/import JSON.
- Stopwatch (V2): onderin een handmatige stopwatch (↻ = opnieuw starten na een set, pauze/start); totale trainingstijd loopt klein bovenin mee vanaf "Nu starten". Scherm blijft aan (Wake Lock, instelbaar).
- Kg en reps: intypen via numpad (inputmode decimal/numeric) én − / + knoppen; kg met komma (42,5).
- Stijl gelijk aan de 5x5-app: donker, oranje accent #FF9D4D, Nederlands, grote touch-targets.
- Geen merknamen/logo's van anderen (dus geen "Basic-Fit" in de app).

## Besluiten V2 (13-12-2026)
- Tabs: Vandaag (trainingsscore, 5x5-kaart, top-3 soorten deze maand, grafiek maanden/score, knop Nieuwe training) · Geschiedenis · Inzichten · Oefeningen. Instellingen via tandwiel.
- Eén flow "Nieuwe training": soort kiezen (eigen soorten, beheerbaar) → oefeningen (opgeslagen trainingen, zelf kiezen, of workout-tekst plakken met herkenning + "ken ik nog niet") → Nu starten of Achteraf invullen. Sets staan klaar uit de vorige keer; afvinken of aanpassen.
- 5x5 Ultra (programma uit repo stronglift5x5, `program5x5.js`, 1-op-1) als aparte kaart met A/B/C/D-keuze; telt overal mee. Gewichten mogen hier wél aangepast. Startpunt: week 1-3 + 4B/C/D klaar.
- Spiergroepen: Borst, Rug, Schouders, Benen, Biceps, Triceps, Core, Cardio, Overig. PPL afgeleid van spiergroep. Cardio logt minuten, km en notitie. Dumbbells tellen dubbel in volume.
- Afsluiten: datum/tijd/duur aanpasbaar, totalen, nieuwe records, gevoel 1-5, notitie, optioneel bewaren als vaste training.
- Records: geschat 1RM (Epley), 1/3/5/8/10/12RM, meeste reps, cardio langste afstand/duur. Grafiek per oefening uitklapbaar.
- Trainingsscore 0-100: glijdend gemiddelde van trainingsminuten (tau 21 dagen), zakt als je niet traint.
- Backup: JSON export (delen of downloaden, werkt op iOS en Android) en import; maandelijkse herinnering aan/uit.

## Besluiten V3 (17-12-2026)
- Programma's: steeds één actief (Instellingen › Programma). Nieuwe gebruiker: geen programma. 5x5 Ultra alleen in de lijst bij wie het al had (`settings.has5x5`); verdwijnt bij wisselen als er nooit een 5x5-training is gedaan.
- Kant-en-klaar: "7 Movement Patterns" (4 dagen, herhalend) uit `programs.js`; bij kiezen een bewerkbare kopie in `db.programs`. Eigen programma's via dezelfde editor.
- Oefeningen: meerdere spiergroepen (`groups`, eerste = hoofd/PPL), bewegingspatroon (wisselen binnen patroon, alleen vandaag of altijd), eenheid reps/meters/seconden, per kant (1× in volume). Bibliotheek hergebruikt bestaande oefeningen (namen/aliassen), nooit dubbel.
- Training uit programma: sets klaar uit vorige keer, range zichtbaar, zwaarder/lichter-tip (dubbele progressie, alleen suggestie, aan/uit).
- Stopwatch herstart vanzelf bij afvinken; ↻ en pauze blijven. Inzichten: sets per bewegingspatroon.

## Techniek
- Geen bouwstap: `index.html`, `style.css`, `program5x5.js`, `programs.js`, `data.js` (model, migratie, berekeningen), `app.js` (schermen), `sw.js`, `manifest.webmanifest`, `icons/`.
- Bij elke wijziging aan bestanden: `CACHE` versie in `sw.js` ophogen.
- Opslag: `localStorage['sportfatoe.v1']` (sleutel nooit wijzigen). Datamodel v3: zie `emptyDb()`/`migrate()` in `data.js`. Wijzig het model alleen via een nieuw blok in `migrate()`; vóór migratie wordt een kopie bewaard (`sportfatoe.v1.voor-vN`). Data van de gebruiker mag nooit verloren gaan.

## Werkwijze met Sander
- Typt zelf geen code; Nederlands, zonder jargon, kleine stappen. Vraag toestemming vóór installeren of repo's aanmaken.
