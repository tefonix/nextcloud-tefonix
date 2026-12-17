<?php

declare(strict_types=1);

namespace OCA\Tefonix\Controller;

use OCA\Tefonix\Service\ContactService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;

class ContactController extends Controller {
    public function __construct(
        string $appName,
        IRequest $request,
        private ContactService $service,
    ) {
        parent::__construct($appName, $request);
    }

    #[NoAdminRequired]
    public function search(string $term = ''): JSONResponse {
        $term = trim($term);
        if (mb_strlen($term) < 2) {
            return new JSONResponse([]);
        }
        return new JSONResponse($this->service->search($term));
    }

    #[NoAdminRequired]
    public function lookup(string $number = ''): JSONResponse {
        return new JSONResponse(['name' => $this->service->lookup($number)]);
    }
}
