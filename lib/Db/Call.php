<?php

declare(strict_types=1);

namespace OCA\Tefonix\Db;

use JsonSerializable;
use OCP\AppFramework\Db\Entity;

/**
 * @method string getUserId()
 * @method void setUserId(string $userId)
 * @method string getDirection()
 * @method void setDirection(string $direction)
 * @method string getNumber()
 * @method void setNumber(string $number)
 * @method string|null getName()
 * @method void setName(?string $name)
 * @method int getStarted()
 * @method void setStarted(int $started)
 * @method int getDuration()
 * @method void setDuration(int $duration)
 * @method string getStatus()
 * @method void setStatus(string $status)
 */
class Call extends Entity implements JsonSerializable {
    protected $userId;
    protected $direction;
    protected $number;
    protected $name;
    protected $started;
    protected $duration;
    protected $status;

    public function __construct() {
        $this->addType('started', 'integer');
        $this->addType('duration', 'integer');
    }

    public function jsonSerialize(): array {
        return [
            'id' => $this->id,
            'direction' => $this->direction,
            'number' => $this->number,
            'name' => $this->name,
            'started' => $this->started,
            'duration' => $this->duration,
            'status' => $this->status,
        ];
    }
}
