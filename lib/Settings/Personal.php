<?php

declare(strict_types=1);

namespace OCA\Tefonix\Settings;

use OCA\Tefonix\AppInfo\Application;
use OCA\Tefonix\Service\SettingsService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IURLGenerator;
use OCP\IUserSession;
use OCP\Settings\ISettings;
use OCP\Util;

class Personal implements ISettings {
    public function __construct(
        private IConfig $config,
        private IUserSession $userSession,
        private SettingsService $settings,
        private IGroupManager $groupManager,
        private IURLGenerator $urlGenerator,
    ) {
    }

    public function getForm(): TemplateResponse {
        Util::addScript('tefonix', 'settings');
        $uid = $this->userSession->getUser()?->getUID() ?? '';
        return new TemplateResponse('tefonix', 'settings-personal', [
            'sipUser' => $this->config->getUserValue($uid, 'tefonix', 'sip_user', ''),
            'hasPassword' => $this->config->getUserValue($uid, 'tefonix', 'sip_password', '') !== '',
            'provider' => $this->settings->getProvider(),
            'orderUrl' => Application::TEFONIX_ORDER_URL,
            'managed' => $this->config->getUserValue($uid, 'tefonix', 'sip_managed', '') === '1',
            'isAdmin' => $uid !== '' && $this->groupManager->isAdmin($uid),
            'adminUrl' => $this->urlGenerator->linkToRoute('settings.AdminSettings.index', ['section' => 'tefonix']),
            'serverLabel' => $this->settings->getProvider() === SettingsService::PROVIDER_CUSTOM
                ? $this->settings->getCustomSipDomain()
                : 'Tefonix',
        ]);
    }

    public function getSection(): string {
        return 'tefonix';
    }

    public function getPriority(): int {
        return 50;
    }
}
