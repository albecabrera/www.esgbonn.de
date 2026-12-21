# ESG Bonn – Notfall-Spiegel (statische Website)

Statische, vollständige Kopie von **https://esgbonn.de** auf GitHub Pages:
<https://albecabrera.github.io/www.esgbonn.de/>

Der Spiegel ist die **Ausfallsicherung** der Schulwebsite. Fällt die WordPress-Seite aus oder wird sie
kompromittiert, liefert der Schulserver automatisch diesen Spiegel unter der gewohnten Adresse aus –
für Besucherinnen und Besucher bleibt die Adresse esgbonn.de unverändert.

> Der Spiegel ist **schreibgeschützt**: Formulare, Suche, Anmeldung, Kalender-Filter und andere
> dynamische Funktionen stehen nur auf der Live-Seite zur Verfügung. Ein Hinweisbalken am unteren
> Rand weist darauf hin.

## So funktioniert es

```mermaid
flowchart TD
    subgraph Schule["Schulserver (esgbonn.de)"]
        WP["WordPress"]
        HT[".htaccess<br/>prüft Notfall-Marker"]
        GW["Failover-Gateway<br/>(eigenständiges PHP, ohne WordPress)"]
        INT["Integritäts-Test<br/>(geplante Aufgabe)"]
    end

    subgraph GH["GitHub"]
        DEP["deploy.sh (lokal)<br/>erzeugt den Spiegel"]
        PAGES["GitHub Pages<br/>statische Kopie"]
        WD["Watchdog<br/>Actions-Cron alle 10 Min."]
        PRIV[("Privates Repo<br/>Status & Manifest")]
    end

    V(["Besucher"]) --> HT
    HT -- "Marker fehlt: normal" --> WP
    HT -- "Marker vorhanden" --> GW
    GW -- "holt Seite (Proxy, gleiche URL)" --> PAGES

    DEP -- "Crawl: Seiten, Dokumente, Videos, Assets" --> PAGES
    DEP -- "Status + Hash-Manifest" --> PRIV

    WD -- "1. Gesundheitsprüfung (3 Versuche)" --> WP
    WD -- "2a. Ausfall: signiertes Signal (HMAC)" --> GW
    WD -- "2b. wieder gesund: signiertes Signal" --> GW
    GW -- "setzt / löscht Marker" --> HT

    INT -- "Angriff erkannt: Marker lokal setzen" --> HT
    INT -. "prüft Dateien, Uploads, Ausgabe" .-> WP
```

### Ablauf in Kurzform

1. **Spiegel erzeugen** – `./deploy.sh` (im privaten Repo) lädt alle Seiten (Sitemap, alle Sprachen),
   Dokumente, Videos und Assets herunter, macht alle Links relativ und veröffentlicht das Ergebnis hier.
   Eine Statuskopie (Zeitstempel, Seitenzahl, Hash-Manifest) landet im privaten Repo.
2. **Überwachung** – der Watchdog (`.github/workflows/watchdog.yml`) prüft alle 10 Minuten die Live-Seite.
   Erst nach **drei fehlgeschlagenen Versuchen** in Folge gilt sie als ausgefallen.
3. **Umschalten** – bei Ausfall sendet der Watchdog ein **signiertes Signal** an den Schulserver.
   Dieser setzt einen Marker; `.htaccess` leitet dann alle Anfragen an das Gateway, das die Seite aus
   dem Spiegel holt und unter der normalen Adresse ausliefert (transparenter Proxy).
4. **Zurückschalten** – ist die Live-Seite wieder gesund, löscht ein weiteres signiertes Signal den Marker.
   Der Marker läuft außerdem von selbst ab, wenn kein Watchdog ihn erneuert.
5. **Angriffserkennung** – ein Integritäts-Test auf dem Schulserver vergleicht Kerndateien, Uploads und die
   ausgelieferte Startseite mit einer vertrauenswürdigen Baseline. Bei Auffälligkeiten schaltet er den
   Spiegel **lokal** ein (ohne Netzwerk). Ein solcher Marker wird **nicht** automatisch aus der Ferne
   gelöscht – er muss nach Prüfung des Vorfalls manuell entfernt werden.

### Vorschau: `gh.html`

Unter `https://esgbonn.de/gh.html` können Mitarbeitende den Spiegel **ohne Umschaltung** ansehen –
genau so, wie Besucher ihn im Notfall unter der Schuladresse sehen würden.

## Sicherheit

- Das Signal ist ein **HMAC-SHA256** über Zeitstempel, Einmal-Nonce und Aktion. Das gemeinsame Geheimnis
  liegt ausschließlich in den **GitHub-Secrets** und in einer Konfigurationsdatei außerhalb des Repos auf
  dem Schulserver – nie im Code.
- Zeitfenster von 60 Sekunden, Replay-Schutz (jede Nonce nur einmal), Rate-Limit pro IP.
- Jede ungültige Anfrage erhält eine neutrale `404`-Antwort – es gibt kein Indiz, dass ein Endpunkt existiert.
- Die Adresse des Endpunkts ist ebenfalls ein Secret. Wer diesen Workflow oder eine Kopie davon ausführt,
  kann ohne das Geheimnis nichts auslösen.
- Optional kann der Server zusätzlich auf die IP-Bereiche von GitHub Actions einschränken. Diese Bereiche
  teilen sich viele Nutzer; die Signatur bleibt daher die eigentliche Absicherung.

## Grenzen

- Fällt der **gesamte Webserver/Hosting** aus (Apache aus), kann `.htaccess` nichts mehr umleiten. Dafür wäre
  eine DNS-Umschaltung mit kurzer TTL nötig (separater, späterer Schritt).
- GitHub kann geplante Workflows verzögern oder pausieren. Der Watchdog aktiviert seinen Zeitplan bei jedem
  Lauf neu, und jedes Spiegel-Update zählt als Repository-Aktivität.
- GitHub Pages: maximal 1 GB Seitengröße und 100 MB je Datei. Größere Dateien bleiben Links auf die Live-Seite.

## Betrieb

| Aufgabe | Befehl / Ort |
| --- | --- |
| Spiegel neu erzeugen und veröffentlichen | `./deploy.sh` (privates Repo) |
| Nur testen, nichts veröffentlichen | `./deploy.sh --dry-run` |
| Fortschritt live ansehen | öffnet sich automatisch beim Start von `./deploy.sh` (Fortschrittsbalken + Aufgabenliste) |
| Deploy aus dem WordPress-Admin starten | Werkzeuge → *ESG Deploy* (lokales WordPress; benötigt den Agenten `scripts/mirror/agent.sh`) |
| Watchdog manuell starten | Actions → *Watchdog* → *Run workflow* |
| Ausfall simulieren | *Run workflow* mit `simulate_failure = true` |
| Benötigte Secrets | `ESG_FAILOVER_SECRET`, `ESG_FAILOVER_URL` (Repository-Einstellungen) |

*Dieser Spiegel wird automatisch erzeugt. Änderungen bitte nicht direkt hier vornehmen.*
