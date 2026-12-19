# Tefonix Phone für Nextcloud

WebRTC-Softphone als Nextcloud-App (App-ID `tefonix`). Es meldet sich per WebSocket (WSS)
an einem SIP-Server an – voreingestellt ist der WebRTC-Zugang von Tefonix
([Konto bestellen](https://tefonix.de/nextcloud/)), alternativ ein eigener SIP-Server mit WebRTC.
Es nutzt SIP.js und ist unabhängig von Nextcloud Talk.

![Tefonix Phone](screenshots/phone.png)

## Funktionen (v0.4)

- Softphone im Browser (WebRTC, SIP über WSS) – Tefonix-Konto oder eigener SIP-Server
- Telefon-Symbol in der Kopfzeile auf allen Nextcloud-Seiten, Anrufannahme per Hinweisfenster
- Eigenes kleines Telefon-Fenster; es meldet sich immer nur ein Telefon pro Browser an
- Klingelton, Auswahl von Mikrofon, Lautsprecher/Headset und Klingelgerät
- Halten, Rückfrage, Anklopfen und Konferenz mit mehreren Teilnehmern (Mischung im Browser)
- Nextcloud-Status „Im Gespräch“ automatisch; bei „Nicht stören“ werden Anrufe abgewiesen
- Administrator kann SIP-Zugangsdaten pro Benutzer hinterlegen (für Benutzer gesperrt)
- Kontakte-Anbindung (Suche, Namensanzeige, „Anrufen“ im Kontaktmenü), Anrufliste

## Struktur
```
appinfo/        info.xml, routes.php
lib/            PHP: Application, Controller (Page, Config), Settings (Admin, Personal, Section)
templates/      Telefon-Oberfläche + Einstellungsseiten
src/main.js     Softphone-Logik (wird mit Vite nach js/tefonix-main.js gebaut)
js/settings.js  Einstellungsseiten (ohne Build)
css/, img/      Styles und Icons
docker/         lokale Test-Instanz
```

## Entwickeln
```bash
npm install
npm run build   # baut js/tefonix-main.js und js/tefonix-header.js          # oder: npm run watch
cd docker && docker compose up -d
docker compose exec -u www-data app php occ app:enable tefonix
```
Danach in Nextcloud:
1. Administration → Tefonix Phone: „Tefonix“ lassen oder eigenen SIP-Server eintragen
2. Persönliche Einstellungen → Tefonix Phone: SIP-Benutzer und Passwort eintragen
3. App „Telefon“ in der oberen Leiste öffnen

Voraussetzungen bei eigenem SIP-Server: WSS-Transport, DTLS-SRTP und
ICE/STUN (bzw. TURN). Mikrofonzugriff im Browser gibt es nur über HTTPS oder localhost.

## Veröffentlichen im Nextcloud App Store
1. **Zertifikat beantragen** (einmalig)
   ```bash
   mkdir -p ~/.nextcloud/certificates && cd ~/.nextcloud/certificates
   openssl req -nodes -newkey rsa:4096 -keyout tefonix.key -out tefonix.csr -subj "/CN=tefonix"
   ```
   Den Inhalt von `tefonix.csr` als Pull Request bei
   https://github.com/nextcloud/app-certificate-requests einreichen. Im GitHub-Profil muss die
   E-Mail-Adresse sichtbar sein. Den privaten Schlüssel nie weitergeben oder einchecken.
2. **App registrieren**: Mit dem erhaltenen Zertifikat `tefonix.crt` auf apps.nextcloud.com →
   „Register app“ die App-ID `tefonix` anmelden.
3. **Release**: Version in `appinfo/info.xml` und `package.json` erhöhen und ein GitHub-Release
   veröffentlichen. Der Workflow `.github/workflows/appstore.yml` baut, signiert und lädt hoch
   (Secrets `APP_PRIVATE_KEY` und `APPSTORE_TOKEN` setzen).
   Manuell geht es so: `make appstore && make sign-archive`, das Archiv öffentlich ablegen und auf
   apps.nextcloud.com → „Upload app release“ die URL und die Signatur eintragen.

## Nächste Schritte (Ideen)
- **Konferenz-Bridge für Nextcloud Talk:** Telefon-Teilnehmer wählen sich per Rufnummer und PIN in
  eine Telefonkonferenz ein; ein Bridge-Dienst verbindet diese Konferenz mit einem Talk-Anruf.
  Gesteuert über einen Talk-Bot, der pro Unterhaltung aktiviert wird (`/telefon`, `/telefon aus`).
- Weiterleiten und Verbinden (Übergabe ohne Rückfrage bzw. nach Rückfrage) mit Telefonanlagen,
  die SIP REFER unterstützen
- Anrufliste, Voicemail und eFax als Dateien in Nextcloud
- Tefonix-SSO statt manueller SIP-Zugangsdaten
- Übersetzungen (l10n), Vue-Oberfläche mit @nextcloud/vue

## Lizenz
AGPL-3.0-or-later
