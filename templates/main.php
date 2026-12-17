<?php
/** @var array $_ */
$popup = !empty($_['popup']);
?>
<div id="tefonix-app" class="<?php p($popup ? 'tefonix-popup tab-dial' : ''); ?>">
    <div class="tefonix-phone">
        <div id="tefonix-status" class="tefonix-status">Verbinde …</div>
        <div id="tefonix-remote" class="tefonix-remote" hidden>
            Das Telefon läuft in einem eigenen Fenster. Anrufe können Sie hier trotzdem steuern.
        </div>
        <div id="tefonix-call-info" class="tefonix-call-info"></div>

        <ul id="tefonix-calls" class="tefonix-calls"></ul>

        <?php if ($popup): ?>
            <div class="tefonix-tabs" role="tablist">
                <button type="button" class="tefonix-tab active" data-tab="dial" role="tab">Tastenfeld</button>
                <button type="button" class="tefonix-tab" data-tab="history" role="tab">Anrufliste</button>
            </div>
        <?php endif; ?>

        <div class="tefonix-actions tefonix-incall" id="tefonix-incall" hidden>
            <button type="button" id="tefonix-mute" class="tefonix-btn">Stumm</button>
            <button type="button" id="tefonix-consult" class="tefonix-btn">Rückfrage …</button>
            <button type="button" id="tefonix-conf" class="tefonix-btn tefonix-btn-conf" hidden>Konferenz</button>
        </div>

        <div id="tefonix-consult-title" class="tefonix-consult-title tefonix-dialpart" hidden>
            <strong>Rückfrage</strong>
            <span>Nummer eingeben und „Rückfrage starten“ – das laufende Gespräch wird dabei gehalten.</span>
        </div>

        <div class="tefonix-number-wrap tefonix-dialpart" id="tefonix-number-wrap">
            <input id="tefonix-number" class="tefonix-number" type="text" inputmode="tel"
                   autocomplete="off" placeholder="Nummer oder Name" />
            <ul id="tefonix-search" class="tefonix-search" hidden></ul>
        </div>

        <p id="tefonix-keypad-hint" class="tefonix-keypad-hint tefonix-dialpart" hidden>Die Tasten senden Töne ins Gespräch (z. B. für Sprachmenüs).</p>
        <div class="tefonix-keypad tefonix-dialpart">
            <?php foreach (['1','2','3','4','5','6','7','8','9','*','0','#'] as $key): ?>
                <button type="button" class="tefonix-key" data-key="<?php p($key); ?>"><?php p($key); ?></button>
            <?php endforeach; ?>
        </div>

        <div class="tefonix-actions tefonix-dialpart" id="tefonix-dial-actions">
            <button type="button" id="tefonix-call" class="tefonix-btn tefonix-btn-call">Anrufen</button>
            <button type="button" id="tefonix-consult-cancel" class="tefonix-btn" hidden>Abbrechen</button>
        </div>

        <div class="tefonix-links tefonix-dialpart">
            <?php if (!$popup): ?>
                <button type="button" id="tefonix-open-window" class="tefonix-link">Telefon in eigenem Fenster öffnen</button>
            <?php endif; ?>
            <button type="button" id="tefonix-devices-toggle" class="tefonix-link">Audiogeräte</button>
            <button type="button" id="tefonix-tel-handler" class="tefonix-link">Für tel:-Links verwenden</button>
        </div>

        <div id="tefonix-devices" class="tefonix-devices tefonix-dialpart" hidden>
            <p id="tefonix-dev-hint" class="tefonix-dev-hint" hidden></p>
            <label>Mikrofon<select id="tefonix-dev-mic"></select></label>
            <label>Lautsprecher / Headset<select id="tefonix-dev-speaker"></select></label>
            <label>Klingelton<select id="tefonix-dev-ringer"></select></label>
            <button type="button" id="tefonix-ring-test" class="tefonix-link">Klingelton testen</button>
        </div>

        <div id="tefonix-audio" hidden></div>
    </div>

    <div class="tefonix-history">
        <div class="tefonix-history-head">
            <h2>Anrufliste</h2>
            <button type="button" id="tefonix-history-clear" class="tefonix-link">Liste leeren</button>
        </div>
        <ul id="tefonix-history-list" class="tefonix-history-list"></ul>
    </div>
</div>
