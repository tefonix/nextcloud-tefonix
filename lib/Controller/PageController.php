<?php

declare(strict_types=1);

namespace OCA\Tefonix\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\TemplateResponse;
use OCA\Tefonix\Service\SettingsService;
use OCP\IRequest;
use OCP\Util;

class PageController extends Controller {
    public function __construct(
        string $appName,
        IRequest $request,
        private SettingsService $settings,
    ) {
        parent::__construct($appName, $request);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function index(): TemplateResponse {
        Util::addScript($this->appName, 'tefonix-main');
        Util::addStyle($this->appName, 'main');

        // ?popup=1: eigenes kleines Telefon-Fenster ohne Nextcloud-Kopfzeile
        $popup = $this->request->getParam('popup') === '1';
        $response = new TemplateResponse(
            $this->appName,
            'main',
            ['popup' => $popup],
            $popup ? TemplateResponse::RENDER_AS_BASE : TemplateResponse::RENDER_AS_USER,
        );

        // WebSocket-Verbindung zum SIP-Server (WSS) erlauben
        $csp = new ContentSecurityPolicy();
        $wssUrl = $this->settings->getWssUrl();
        $host = parse_url($wssUrl, PHP_URL_HOST);
        if (is_string($host) && $host !== '') {
            $port = parse_url($wssUrl, PHP_URL_PORT);
            $csp->addAllowedConnectDomain('wss://' . $host . ($port ? ':' . $port : ''));
        }
        $csp->addAllowedMediaDomain('blob:');
        $response->setContentSecurityPolicy($csp);

        return $response;
    }
}
