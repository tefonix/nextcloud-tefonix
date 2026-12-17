# Tefonix Phone für Nextcloud

WebRTC-Softphone als Nextcloud-App (App-ID `tefonix`). Es meldet sich per WebSocket (WSS)
an einem SIP-Server an – voreingestellt ist der WebRTC-Zugang von Tefonix
([Konto bestellen](https://tefonix.de/nextcloud/)), alternativ ein eigener SIP-Server mit WebRTC.
Es nutzt SIP.js und ist unabhängig von Nextcloud Talk.

## Funktionen (v0.1)
- Wählen, Annehmen, Ablehnen, Auflegen, Stummschalten, DTMF
- Browser-Benachrichtigung bei eingehenden Anrufen
- Klick-zum-Anrufen: tel:-Links öffnen die App (`/apps/tefonix/?number=…`)
- Admin-Einstellung: Tefonix (voreingestellt) oder eigener SIP-Server (WSS-URL, SIP-Domain)
- Persönliche Einstellung: SIP-Benutzer und Passwort (verschlüsselt mit `ICrypto`)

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
npm run build          # oder: npm run watch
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
- Integration in Nextcloud Kontakte (Anrufer-Namen, Anrufbutton)
- Anrufliste, Voicemail und eFax als Dateien in Nextcloud
- Tefonix-SSO statt manueller SIP-Zugangsdaten
- Übersetzungen (l10n), Vue-Oberfläche mit @nextcloud/vue

## Lizenz
AGPL-3.0-or-later
