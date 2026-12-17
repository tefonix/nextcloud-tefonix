<?php
/** @var \OCP\IL10N $l */
?>
<div id="tefonix-app">
    <div class="tefonix-phone">
        <div id="tefonix-status" class="tefonix-status">Verbinde …</div>
        <div id="tefonix-call-info" class="tefonix-call-info"></div>

        <div class="tefonix-number-wrap">
            <input id="tefonix-number" class="tefonix-number" type="text" inputmode="tel"
                   autocomplete="off" placeholder="Nummer oder Name" />
            <ul id="tefonix-search" class="tefonix-search" hidden></ul>
        </div>

        <div class="tefonix-keypad">
            <?php foreach (['1','2','3','4','5','6','7','8','9','*','0','#'] as $key): ?>
                <button type="button" class="tefonix-key" data-key="<?php p($key); ?>"><?php p($key); ?></button>
            <?php endforeach; ?>
        </div>

        <div class="tefonix-actions">
            <button type="button" id="tefonix-call" class="tefonix-btn tefonix-btn-call">Anrufen</button>
            <button type="button" id="tefonix-answer" class="tefonix-btn tefonix-btn-call" hidden>Annehmen</button>
            <button type="button" id="tefonix-hangup" class="tefonix-btn tefonix-btn-hangup" hidden>Auflegen</button>
            <button type="button" id="tefonix-mute" class="tefonix-btn" hidden>Stumm</button>
        </div>

        <button type="button" id="tefonix-tel-handler" class="tefonix-link">
            Tefonix Phone für tel:-Links verwenden
        </button>

        <audio id="tefonix-remote-audio" autoplay></audio>
    </div>

    <div class="tefonix-history">
        <div class="tefonix-history-head">
            <h2>Anrufliste</h2>
            <button type="button" id="tefonix-history-clear" class="tefonix-link">Liste leeren</button>
        </div>
        <ul id="tefonix-history-list" class="tefonix-history-list"></ul>
    </div>
</div>
