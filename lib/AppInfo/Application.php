<?php

declare(strict_types=1);

namespace OCA\Tefonix\AppInfo;

use OCA\Tefonix\Listener\BeforeTemplateRenderedListener;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;

class Application extends App implements IBootstrap {
    public const APP_ID = 'tefonix';

    /** Voreinstellung „Tefonix“: öffentlicher WebRTC-Zugang von Tefonix */
    public const TEFONIX_WSS_URL = 'wss://webrtc.tefonix.de';
    public const TEFONIX_SIP_DOMAIN = 'webrtc.tefonix.de';
    public const TEFONIX_ORDER_URL = 'https://tefonix.de/nextcloud/';

    public function __construct(array $urlParams = []) {
        parent::__construct(self::APP_ID, $urlParams);
    }

    public function register(IRegistrationContext $context): void {
        // Telefon-Symbol in der Kopfzeile auf allen Seiten
        $context->registerEventListener(BeforeTemplateRenderedEvent::class, BeforeTemplateRenderedListener::class);
        // Der Kontaktmenü-Provider („Anrufen“) wird in appinfo/info.xml registriert.
    }

    public function boot(IBootContext $context): void {
    }
}
