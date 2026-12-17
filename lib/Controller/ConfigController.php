<?php

declare(strict_types=1);

namespace OCA\Tefonix\Controller;

use OCA\Tefonix\AppInfo\Application;
use OCA\Tefonix\Service\SettingsService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IUserSession;
use OCP\Security\ICrypto;

class ConfigController extends Controller {
    public function __construct(
        string $appName,
        IRequest $request,
        private SettingsService $settings,
        private IConfig $config,
        private ICrypto $crypto,
        private IUserSession $userSession,
    ) {
        parent::__construct($appName, $request);
    }

    private function uid(): string {
        return $this->userSession->getUser()?->getUID() ?? '';
    }

    /** Liefert die SIP-Zugangsdaten des angemeldeten Nutzers für das Softphone. */
    #[NoAdminRequired]
    public function get(): JSONResponse {
        $uid = $this->uid();
        $encrypted = $this->config->getUserValue($uid, $this->appName, 'sip_password', '');
        $password = '';
        if ($encrypted !== '') {
            try {
                $password = $this->crypto->decrypt($encrypted);
            } catch (\Exception $e) {
                $password = '';
            }
        }

        return new JSONResponse([
            'provider' => $this->settings->getProvider(),
            'orderUrl' => Application::TEFONIX_ORDER_URL,
            'wssUrl' => $this->settings->getWssUrl(),
            'sipDomain' => $this->settings->getSipDomain(),
            'sipUser' => $this->config->getUserValue($uid, $this->appName, 'sip_user', ''),
            'sipPassword' => $password,
            'displayName' => $this->userSession->getUser()?->getDisplayName() ?? '',
        ]);
    }

    #[NoAdminRequired]
    public function savePersonal(string $sipUser = '', string $sipPassword = ''): JSONResponse {
        $uid = $this->uid();
        if ($this->config->getUserValue($uid, $this->appName, 'sip_managed', '') === '1') {
            return new JSONResponse(['status' => 'error', 'message' => 'Ihr Telefonkonto wird vom Administrator verwaltet.'], Http::STATUS_FORBIDDEN);
        }
        $this->config->setUserValue($uid, $this->appName, 'sip_user', trim($sipUser));
        if ($sipPassword !== '') {
            $this->config->setUserValue($uid, $this->appName, 'sip_password', $this->crypto->encrypt($sipPassword));
        }
        return new JSONResponse(['status' => 'ok']);
    }

    /** Nur für Admins (kein #[NoAdminRequired]). */
    public function saveAdmin(string $provider = SettingsService::PROVIDER_TEFONIX, string $wssUrl = '', string $sipDomain = ''): JSONResponse {
        $wssUrl = trim($wssUrl);
        if ($provider === SettingsService::PROVIDER_CUSTOM) {
            if (!str_starts_with($wssUrl, 'wss://')) {
                return new JSONResponse(['status' => 'error', 'message' => 'Die URL muss mit wss:// beginnen.'], Http::STATUS_BAD_REQUEST);
            }
            if (trim($sipDomain) === '') {
                return new JSONResponse(['status' => 'error', 'message' => 'Bitte eine SIP-Domain angeben.'], Http::STATUS_BAD_REQUEST);
            }
        }
        $this->settings->save($provider, $wssUrl, $sipDomain);
        return new JSONResponse(['status' => 'ok']);
    }
}
