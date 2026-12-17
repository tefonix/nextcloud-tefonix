<?php

declare(strict_types=1);

namespace OCA\Tefonix\Controller;

use OCA\Tefonix\Db\Call;
use OCA\Tefonix\Db\CallMapper;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;
use OCP\IUserSession;

class CallController extends Controller {
    private const DIRECTIONS = ['in', 'out'];
    private const STATUSES = ['answered', 'missed', 'rejected', 'failed', 'cancelled'];

    public function __construct(
        string $appName,
        IRequest $request,
        private CallMapper $mapper,
        private IUserSession $userSession,
    ) {
        parent::__construct($appName, $request);
    }

    private function uid(): string {
        return $this->userSession->getUser()?->getUID() ?? '';
    }

    #[NoAdminRequired]
    public function index(): JSONResponse {
        return new JSONResponse($this->mapper->findRecent($this->uid()));
    }

    #[NoAdminRequired]
    public function create(
        string $direction = 'out',
        string $number = '',
        string $name = '',
        int $started = 0,
        int $duration = 0,
        string $status = 'answered',
    ): JSONResponse {
        $number = mb_substr(trim($number), 0, 64);
        if (!in_array($direction, self::DIRECTIONS, true)
            || !in_array($status, self::STATUSES, true)
            || $number === '') {
            return new JSONResponse(['message' => 'Ungültige Daten'], Http::STATUS_BAD_REQUEST);
        }

        $call = new Call();
        $call->setUserId($this->uid());
        $call->setDirection($direction);
        $call->setNumber($number);
        $call->setName($name !== '' ? mb_substr(trim($name), 0, 255) : null);
        $call->setStarted($started > 0 ? $started : time());
        $call->setDuration(max(0, min($duration, 86400)));
        $call->setStatus($status);
        $call = $this->mapper->insert($call);

        $this->mapper->prune($this->uid());

        return new JSONResponse($call);
    }

    #[NoAdminRequired]
    public function clear(): JSONResponse {
        $this->mapper->deleteForUser($this->uid());
        return new JSONResponse(['status' => 'ok']);
    }
}
