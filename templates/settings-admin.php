<?php
/** @var array $_ */
$isCustom = $_['provider'] === 'custom';
?>
<div class="section" id="tefonix-admin-settings">
    <h2>Tefonix Phone</h2>
    <p class="settings-hint">Telefonieren direkt in Nextcloud. Wählen Sie, über welchen SIP-Server telefoniert wird.</p>

    <p>
        <input type="radio" class="radio" name="tefonix-provider" id="tefonix-provider-tefonix" value="tefonix" <?php if (!$isCustom) p('checked'); ?>>
        <label for="tefonix-provider-tefonix"><strong>Tefonix</strong> (empfohlen) – keine weitere Einrichtung nötig</label>
    </p>
    <p class="settings-hint" style="margin-left: 28px">
        Ihre Nutzer benötigen ein WebRTC-Telefonkonto von Tefonix.
        <a href="<?php p($_['orderUrl']); ?>" target="_blank" rel="noopener noreferrer" style="text-decoration: underline">Konto bei Tefonix bestellen</a>
    </p>

    <p>
        <input type="radio" class="radio" name="tefonix-provider" id="tefonix-provider-custom" value="custom" <?php if ($isCustom) p('checked'); ?>>
        <label for="tefonix-provider-custom"><strong>Eigener SIP-Server</strong> (WebRTC über WSS erforderlich)</label>
    </p>

    <div id="tefonix-custom-fields" style="margin-left: 28px" <?php if (!$isCustom) p('hidden'); ?>>
        <p>
            <label for="tefonix-wss-url">WebSocket-URL (WSS)</label><br>
            <input id="tefonix-wss-url" type="url" style="width: 400px"
                   placeholder="wss://sip.example.com" value="<?php p($_['wssUrl']); ?>">
        </p>
        <p>
            <label for="tefonix-sip-domain">SIP-Domain</label><br>
            <input id="tefonix-sip-domain" type="text" style="width: 400px"
                   placeholder="sip.example.com" value="<?php p($_['sipDomain']); ?>">
        </p>
        <p class="settings-hint">Der Server muss WebRTC unterstützen: WSS, DTLS-SRTP und ICE.</p>
    </div>

    <button id="tefonix-admin-save" class="primary">Speichern</button>
    <span id="tefonix-admin-msg" class="msg"></span>

    <h3 style="margin-top: 32px">Benutzer</h3>
    <p class="settings-hint">
        Tragen Sie hier für jeden Benutzer die SIP-Zugangsdaten (Nebenstelle) ein. So eingerichtete Benutzer
        sehen nur ihre Nebenstelle und können die Daten nicht selbst ändern. Leeres Passwortfeld = bisheriges Passwort behalten.
    </p>
    <p>
        <input id="tefonix-user-search" type="search" style="width: 300px" placeholder="Benutzer suchen …" autocomplete="off">
    </p>
    <table id="tefonix-users" class="tefonix-users">
        <thead>
            <tr><th>Benutzer</th><th>SIP-Benutzer</th><th>SIP-Passwort</th><th></th></tr>
        </thead>
        <tbody></tbody>
    </table>
</div>
