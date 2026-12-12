# Gemini TTS Cast

Homey-Pro-App, die Text mit den Stimmen von Google Gemini TTS auf Chromecast-Geräten ausgibt.

## Funktionen

- Findet Chromecast-Geräte im lokalen Netzwerk (Scan des /24-Subnetzes von Homey, Port 8009)
- 30 Gemini-Stimmen, optionale Stil-Anweisung und Temperature pro Gerät
- Auswahl des Modells pro Gerät: Gemini 3.8 Flash-Lite TTS (schnell) oder Gemini 3.8 Flash TTS (Qualität)
- Durchsagen werden pro Gerät in eine Warteschlange gestellt und nacheinander abgespielt
- Ändert sich die IP-Adresse eines Chromecasts, sucht die App ihn automatisch neu

## Voraussetzungen

- Homey Pro (ab Firmware 12.2.0)
- Ein Gemini-API-Schlüssel ([Google AI Studio](https://aistudio.google.com/apikey))
- Chromecast-Geräte im selben Netzwerk wie Homey

## Einrichtung

1. App installieren und in den App-Einstellungen den Gemini-API-Schlüssel eintragen.
2. Gerät hinzufügen → *Gemini TTS Cast* → *Chromecast* und die gefundenen Geräte auswählen.
3. In den Geräteeinstellungen Stimme, Stil, Modell und Temperature festlegen.

## Flow-Karten

| Karte | Beschreibung |
| --- | --- |
| **Text sprechen** | Spricht den Text mit Stimme und Stil des Geräts bei der aktuellen Lautstärke des Chromecasts. |
| **Text sprechen (eigene Stimme & Lautstärke)** | Überschreibt Stimme, Lautstärke (0–100 %) und optional den Stil für diese Durchsage. |

Die Flow-Karte ist abgeschlossen, sobald die Wiedergabe beginnt.

## Funktionsweise

1. Der Text wird an die Gemini-API (`generateContent` mit Audio-Ausgabe) gesendet. Wenn keine Audiodaten zurückkommen, versucht die App es bis zu dreimal.
2. Die PCM-Antwort wird in eine WAV-Datei umgewandelt und von einem lokalen HTTP-Server auf Port **8765** bereitgestellt (10 Minuten lang).
3. Der Chromecast startet den Default Media Receiver und spielt die URL ab.

Der Chromecast muss Homey über Port 8765 erreichen können.

## Entwicklung

```bash
npm install
homey app run       # auf Homey ausführen
homey app install   # auf Homey installieren
```

## Einschränkungen

- Der Netzwerkscan deckt nur das /24-Subnetz von Homey ab, also keine anderen VLANs oder größeren Subnetze.
- Eine laufende Wiedergabe auf dem Chromecast wird durch die Durchsage beendet und nicht fortgesetzt.
- Durchsagen werden nach 120 Sekunden abgebrochen.
