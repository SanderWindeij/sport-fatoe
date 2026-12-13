# Sport Fatoe

Persoonlijk gym-logboek als web-app (PWA). Werkt op iPhone en Android, ook zonder internet.
Alle trainingsdata blijft op je eigen telefoon; deze repo bevat alleen de code.

## Installeren op je telefoon
1. Open **https://sanderwindeij.github.io/sport-fatoe/**
2. iPhone (Safari): tik op Delen › **Zet op beginscherm**.
   Android (Chrome): tik op ⋮ › **App installeren** (of "Toevoegen aan startscherm").
3. Open de app voortaan via het icoon.

## Wat kan het
- Eigen oefeningen toevoegen (naam, spiergroep, notitie zoals "stoel op stand 4")
- Training samenstellen door oefeningen aan te tikken, met per oefening wat je de vorige keer deed
- "Herhaal vorige training" in één tik
- Sets invoeren: kg en reps intypen (numpad) of met − en +, vooraf ingevuld met je vorige set
- Stopwatch voor de hele training, pauzeren/doorlopen, loopt door met scherm uit
- Geschiedenis per training en per oefening, sets achteraf wijzigen
- Backup maken en terugzetten (JSON-bestand)

## Techniek
Losse HTML/CSS/JavaScript zonder bouwstap, gehost via GitHub Pages vanaf `main`.
Data in `localStorage` op het toestel. `sw.js` zorgt dat de app offline werkt.
