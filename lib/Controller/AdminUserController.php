<?php

declare(strict_types=1);

namespace OCA\Tefonix\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IUser;
use OCP\IUserManager;
use OCP\Security\ICrypto;

/**
 * Nur für Admins (kein #[NoAdminRequired]): SIP-Zugangsdaten je Benutzer verwalten.
 */
class AdminUserController extends Controller {
    public function __construct(
        string $appName,
        IRequest $request,
        private IUserManager $userManager,
        private IConfig $config,
        private ICrypto $crypto,
    ) {
        parent::__construct($appName, $request);
    }

    private function row(IUser $user): array {
        $uid = $user->getUID();
        return [
            'uid' => $uid,
            'displayName' => $user->getDisplayName(),
            'sipUser' => $this->config->getUserValue($uid, $this->appName, 'sip_user', ''),
            'hasPassword' => $this->config->getUserValue($uid, $this->appName, 'sip_password', '') !== '',
            'managed' => $this->config->getUserValue($uid, $this->appName, 'sip_managed', '') === '1',
        ];
    }

    public function index(string $search = ''): JSONResponse {
        $users = $this->userManager->search(trim($search), 50, 0);
        $rows = [];
        foreach ($users as $user) {
            $rows[] = $this->row($user);
        }
        usort($rows, fn ($a, $b) => strcasecmp($a['displayName'], $b['displayName']));
        return new JSONResponse($rows);
    }

    public function save(string $uid = '', string $sipUser = '', string $sipPassword = '', bool $remove = false): JSONResponse {
        $user = $this->userManager->get($uid);
        if ($user === null) {
            return new JSONResponse(['message' => 'Benutzer nicht gefunden'], Http::STATUS_NOT_FOUND);
        }

        if ($remove) {
            foreach (['sip_user', 'sip_password', 'sip_managed'] as $key) {
                $this->config->deleteUserValue($uid, $this->appName, $key);
            }
            return new JSONResponse($this->row($user));
        }

        $sipUser = trim($sipUser);
        if ($sipUser === '') {
            return new JSONResponse(['message' => 'Bitte einen SIP-Benutzer angeben'], Http::STATUS_BAD_REQUEST);
        }
        $hasPassword = $this->config->getUserValue($uid, $this->appName, 'sip_password', '') !== '';
        if ($sipPassword === '' && !$hasPassword) {
            return new JSONResponse(['message' => 'Bitte ein SIP-Passwort angeben'], Http::STATUS_BAD_REQUEST);
        }

        $this->config->setUserValue($uid, $this->appName, 'sip_user', $sipUser);
        if ($sipPassword !== '') {
            $this->config->setUserValue($uid, $this->appName, 'sip_password', $this->crypto->encrypt($sipPassword));
        }
        $this->config->setUserValue($uid, $this->appName, 'sip_managed', '1');

        return new JSONResponse($this->row($user));
    }
}
