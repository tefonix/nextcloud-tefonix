<?php

declare(strict_types=1);

namespace OCA\Tefonix\Settings;

use OCA\Tefonix\AppInfo\Application;
use OCA\Tefonix\Service\SettingsService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Settings\ISettings;
use OCP\Util;

class Admin implements ISettings {
    public function __construct(private SettingsService $settings) {
    }

    public function getForm(): TemplateResponse {
        Util::addScript('tefonix', 'settings');
        Util::addStyle('tefonix', 'settings');
        return new TemplateResponse('tefonix', 'settings-admin', [
            'provider' => $this->settings->getProvider(),
            'wssUrl' => $this->settings->getCustomWssUrl(),
            'sipDomain' => $this->settings->getCustomSipDomain(),
            'tefonixWss' => Application::TEFONIX_WSS_URL,
            'orderUrl' => Application::TEFONIX_ORDER_URL,
        ]);
    }

    public function getSection(): string {
        return 'tefonix';
    }

    public function getPriority(): int {
        return 50;
    }
}
