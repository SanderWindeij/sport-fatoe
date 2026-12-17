# Sport Fatoe

Persoonlijk gym-logboek als web-app (PWA). Werkt op iPhone en Android, ook zonder internet.
Alle trainingsdata blijft op je eigen telefoon; deze repo bevat alleen de code.

## Installeren op je telefoon
1. Open **https://sanderwindeij.github.io/sport-fatoe/**
2. iPhone (Safari): tik op Delen › **Zet op beginscherm**.
   Android (Chrome): tik op ⋮ › **App installeren** (of "Toevoegen aan startscherm").
3. Open de app voortaan via het icoon.

## Wat kan het
- Beginscherm met trainingsscore, programma-voortgang, deze maand en een grafiek
- Nieuwe training: soort kiezen (Gym, Crossfit, Hardlopen of eigen soort), opgeslagen trainingen, oefeningen kiezen of workout-tekst plakken
- Nu starten (stopwatch + afvinken) of achteraf invullen
- Programma kiezen in Instellingen (bv. 7 Movement Patterns) of zelf een programma maken; oefeningen wisselen binnen hetzelfde bewegingspatroon; zwaarder/lichter-tip
- Meerdere spiergroepen per oefening, meters of seconden, per kant
- Afsluiten met totalen, nieuwe records, gevoel (1-5) en notitie
- Geschiedenis, Inzichten per maand (muscle split, push/pull/legs), records en grafiek per oefening
- Backup maken en terugzetten, met maandelijkse herinnering

## Techniek
Losse HTML/CSS/JavaScript zonder bouwstap (`data.js` = data en berekeningen, `app.js` = schermen), gehost via GitHub Pages vanaf `main`.
Data in `localStorage` op het toestel. `sw.js` zorgt dat de app offline werkt.
