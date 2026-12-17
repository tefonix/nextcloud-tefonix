<?php

declare(strict_types=1);

namespace OCA\Tefonix\Service;

use OCA\Tefonix\AppInfo\Application;
use OCP\IAppConfig;

/**
 * Liefert die wirksame Server-Konfiguration: Tefonix-Voreinstellung oder eigener SIP-Server.
 */
class SettingsService {
    public const PROVIDER_TEFONIX = 'tefonix';
    public const PROVIDER_CUSTOM = 'custom';

    public function __construct(
        private IAppConfig $appConfig,
    ) {
    }

    public function getProvider(): string {
        $provider = $this->appConfig->getValueString(Application::APP_ID, 'provider', self::PROVIDER_TEFONIX);
        return $provider === self::PROVIDER_CUSTOM ? self::PROVIDER_CUSTOM : self::PROVIDER_TEFONIX;
    }

    public function getCustomWssUrl(): string {
        return $this->appConfig->getValueString(Application::APP_ID, 'wss_url', '');
    }

    public function getCustomSipDomain(): string {
        return $this->appConfig->getValueString(Application::APP_ID, 'sip_domain', '');
    }

    public function getWssUrl(): string {
        return $this->getProvider() === self::PROVIDER_TEFONIX
            ? Application::TEFONIX_WSS_URL
            : $this->getCustomWssUrl();
    }

    public function getSipDomain(): string {
        return $this->getProvider() === self::PROVIDER_TEFONIX
            ? Application::TEFONIX_SIP_DOMAIN
            : $this->getCustomSipDomain();
    }

    public function save(string $provider, string $wssUrl, string $sipDomain): void {
        $provider = $provider === self::PROVIDER_CUSTOM ? self::PROVIDER_CUSTOM : self::PROVIDER_TEFONIX;
        $this->appConfig->setValueString(Application::APP_ID, 'provider', $provider);
        $this->appConfig->setValueString(Application::APP_ID, 'wss_url', trim($wssUrl));
        $this->appConfig->setValueString(Application::APP_ID, 'sip_domain', trim($sipDomain));
    }
}
