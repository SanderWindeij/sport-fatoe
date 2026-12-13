# Sport Fatoe – projectregels

## Doel
Persoonlijk gym-logboek (Basic-Fit) voor Sander, op iPhone en Android, zonder app store.

## Besluiten (13-12-2026)
- Web-app (PWA) op GitHub Pages vanaf `main` (root). Repo is openbaar: alleen code, nooit persoonlijke data.
- Data alleen lokaal op de telefoon (localStorage). Geen backend, account, sync, analytics. Backup = export/import JSON.
- Eén stopwatch voor de hele training (pauze/doorlopen), geen rusttimer. Scherm blijft aan tijdens training (Wake Lock).
- Kg en reps: intypen via numpad (inputmode decimal/numeric) én − / + knoppen; kg met komma (42,5).
- Stijl gelijk aan de 5x5-app: donker, oranje accent #FF9D4D, Nederlands, grote touch-targets.
- Geen merknamen/logo's van anderen (dus geen "Basic-Fit" in de app).

## Techniek
- Geen bouwstap: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icons/`.
- Bij elke wijziging aan bestanden: `CACHE` versie in `sw.js` ophogen.
- Datamodel (`localStorage['sportfatoe.v1']`): `{v, exercises[{id,name,group,note,step,archived}], workouts[{id,date,finished,durationMs,timer{acc,since},items[{exId,sets[{kg|null,reps}]}]}], activeId}`. Wijzig het model alleen met migratie; data van de gebruiker mag nooit verloren gaan.

## Werkwijze met Sander
- Typt zelf geen code; Nederlands, zonder jargon, kleine stappen. Vraag toestemming vóór installeren of repo's aanmaken.
