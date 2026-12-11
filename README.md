# Musikquiz 🎺

Papier-Quiz für große Gruppen, etwa auf Bläserfreizeiten, beim Posaunenchor oder im Gemeindehaus. Jede
Gruppe bekommt einen gedruckten Antwortbogen. Die Spielleitung wertet die Bögen in der App aus und deckt
am Ende die Rangliste auf dem Beamer auf.

## Ablauf

1. **Fragenkatalog** pflegen: Die Fragen sind nach Kategorien gegliedert (Kirchentonarten, Tonarten & Notenlehre,
   Musiktheorie, Posaunenchorgeschichte, Blechblasinstrumente, Choräle & Kirchenlieder, Musik-Trivia,
   Schätzfragen, Aktionsaufgaben). Eigene Kategorien und Fragen lassen sich anlegen, bearbeiten und löschen.
   Es gibt vier Fragetypen:
   - **Multiple Choice** mit 2 bis 8 Antworten, genau eine ist richtig.
   - **Freitext** mit Lösung, weiteren gültigen Antworten und der Zahl der Schreiblinien.
   - **Schätzfrage** mit Zahl und Einheit. Die Gruppe mit der besten Schätzung bekommt die vollen Punkte,
     die übrigen abgestuft nach ihrem Platz.
   - **Aktionsaufgabe**: eine praktische Aufgabe vor allen (spielen, klatschen, singen, schrauben). Ablauf
     und Material stehen im Lösungsbogen. Gewertet wird entweder von einer Jury (0 bis volle Punkte) oder
     über einen Messwert wie Zeit oder Anzahl; dann zählt der Platz wie bei der Schätzfrage.

   Jede Frage hat eine Schwierigkeit (leicht/mittel/schwer), Punkte und optional eine Erklärung für den
   Lösungsbogen. Der Katalog lässt sich als JSON exportieren und importieren, z. B. um ihn mit anderen zu teilen.
2. **Quiz zusammenstellen**: Titel, Datum und Anzahl der Gruppen festlegen, dann Fragen zufällig je Kategorie
   ziehen (nach Schwierigkeit gefiltert, Fragen aus früheren Quizzen werden möglichst vermieden) oder einzeln
   hinzufügen und sortieren. Optional:
   - **Joker**: Jede Gruppe kreuzt auf dem Bogen eine Kategorie an, deren Punkte doppelt zählen.
   - **Stichfrage**: Eine Schätzfrage entscheidet bei Punktgleichheit; die kleinere Abweichung liegt vorn.
3. **Drucken**: Eine PDF-Datei enthält die Antwortbögen aller Gruppen, jeder mit großer Gruppennummer und
   Feld für den Gruppennamen. Dazu kommt ein Lösungsbogen. Auf Wunsch sind die Multiple-Choice-Antworten
   für jede Gruppe anders gemischt (gegen Abschreiben). Der Lösungsbogen enthält dann eine Tabelle mit dem
   richtigen Buchstaben je Gruppe. Bei Aktionsaufgaben beginnt er mit einer Materialliste.
4. **Auswerten**, wahlweise
   - **nach Gruppe**: Bogen für Bogen. Die Multiple-Choice-Kreuze lassen sich per Schnelleingabe
     (z. B. `ABDC-A`) in einem Rutsch eintragen. Freitext wird mit ✓ / ½ / ✗ bewertet.
   - **nach Frage**: eine Frage für alle Gruppen, praktisch für Freitextantworten.
5. **Rangliste** mit Punkten je Kategorie (Joker mit ★, Abstand bei der Stichfrage), Druck und CSV-Export. Die **Siegerehrung** deckt die Plätze im
   Vollbild vom letzten zum ersten auf (Klick, Leertaste oder →).

Alle Daten liegen im Local Storage des Browsers. Eine Sicherung ist der Katalog-Export.

## Entwicklung

```bash
npm install
npm start          # http://localhost:4200
npm test           # Vitest
npm run build
```

## Deployment auf GitHub Pages

Der Workflow `.github/workflows/deploy.yml` testet und baut die App bei jedem Push auf `master` und
veröffentlicht sie auf GitHub Pages. Manuell starten geht unter Actions → „Deploy auf GitHub Pages“ →
„Run workflow“.

Einmalig im Repository einstellen: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
Danach ist die App unter `https://<benutzer>.github.io/<repository>/` erreichbar. Weil `<base href="./">`
relativ ist und die App Hash-Routing nutzt (`#/katalog`), funktioniert das unter jedem Repository-Namen und
auch beim Neuladen einer Unterseite.

Die Daten liegen im Local Storage und gelten je Adresse: Was lokal unter `localhost` angelegt wurde, ist auf
GitHub Pages nicht vorhanden. Eigene Fragen deshalb vorher als Katalog exportieren und dort importieren.

## Aufbau

- `src/app/quiz/` – Modell, Standardkatalog (`default-catalog.ts`), Speicher (`*.store.ts`), Auslosen,
  Bewertung (`scoring.ts`) und PDF-Erzeugung mit jsPDF (`sheet-pdf.ts`)
- `src/app/pages/` – Startseite, Fragenkatalog, Zusammenstellung, Auswertung, Rangliste
