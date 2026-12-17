<?php

declare(strict_types=1);

namespace OCA\Tefonix\Listener;

use OCA\Tefonix\AppInfo\Application;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\IConfig;
use OCP\IUserSession;
use OCP\Util;

/**
 * Lädt auf jeder Nextcloud-Seite das kleine Telefon-Symbol in der Kopfzeile –
 * aber nur für Benutzer, die ein SIP-Konto eingerichtet haben.
 *
 * @template-implements IEventListener<BeforeTemplateRenderedEvent>
 */
class BeforeTemplateRenderedListener implements IEventListener {
    public function __construct(
        private IUserSession $userSession,
        private IConfig $config,
    ) {
    }

    public function handle(Event $event): void {
        if (!($event instanceof BeforeTemplateRenderedEvent) || !$event->isLoggedIn()) {
            return;
        }
        if ($event->getResponse()->getRenderAs() !== TemplateResponse::RENDER_AS_USER) {
            return;
        }
        $uid = $this->userSession->getUser()?->getUID();
        if ($uid === null || $this->config->getUserValue($uid, Application::APP_ID, 'sip_user', '') === '') {
            return;
        }
        Util::addScript(Application::APP_ID, 'tefonix-header');
        Util::addStyle(Application::APP_ID, 'header');
    }
}
