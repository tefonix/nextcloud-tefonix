<?php
/** @var array $_ */
$isTefonix = $_['provider'] !== 'custom';
?>
<div class="section" id="tefonix-personal-settings">
    <h2>Tefonix Phone</h2>

    <p class="settings-hint">
        SIP-Server: <strong><?php p($_['serverLabel'] !== '' ? $_['serverLabel'] : 'nicht eingerichtet'); ?></strong>
        <?php if ($_['isAdmin']): ?>
            · <a href="<?php p($_['adminUrl']); ?>" style="text-decoration: underline">Server und Benutzer verwalten (Administration → Tefonix Phone)</a>
        <?php endif; ?>
    </p>

    <?php if ($_['managed']): ?>
        <p>
            Ihr Telefonkonto wurde vom Administrator eingerichtet.<br>
            Nebenstelle / SIP-Benutzer: <strong><?php p($_['sipUser']); ?></strong>
        </p>
        <p class="settings-hint">Änderungen nimmt Ihr Administrator vor.</p>
    <?php else: ?>
        <?php if ($isTefonix): ?>
            <p class="settings-hint">
                Tragen Sie die Zugangsdaten Ihres Tefonix-WebRTC-Kontos ein. Das Passwort wird verschlüsselt gespeichert.
            </p>
            <p class="settings-hint">
                Noch kein Konto? <a href="<?php p($_['orderUrl']); ?>" target="_blank" rel="noopener noreferrer" style="text-decoration: underline">Jetzt bei Tefonix bestellen</a>
            </p>
        <?php else: ?>
            <p class="settings-hint">
                Tragen Sie die SIP-Zugangsdaten ein, die Sie von Ihrem Administrator erhalten haben. Das Passwort wird verschlüsselt gespeichert.
            </p>
        <?php endif; ?>

        <p>
            <label for="tefonix-sip-user">SIP-Benutzer</label><br>
            <input id="tefonix-sip-user" type="text" style="width: 300px" autocomplete="off"
                   value="<?php p($_['sipUser']); ?>">
        </p>
        <p>
            <label for="tefonix-sip-password">SIP-Passwort</label><br>
            <input id="tefonix-sip-password" type="password" style="width: 300px" autocomplete="new-password"
                   placeholder="<?php p($_['hasPassword'] ? '•••••••• (gespeichert)' : ''); ?>">
        </p>
        <button id="tefonix-personal-save" class="primary">Speichern</button>
        <span id="tefonix-personal-msg" class="msg"></span>
    <?php endif; ?>
</div>
