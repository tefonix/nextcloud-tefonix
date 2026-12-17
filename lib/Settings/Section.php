<?php

declare(strict_types=1);

namespace OCA\Tefonix\Settings;

use OCP\IURLGenerator;
use OCP\Settings\IIconSection;

class Section implements IIconSection {
    public function __construct(private IURLGenerator $urlGenerator) {
    }

    public function getID(): string {
        return 'tefonix';
    }

    public function getName(): string {
        return 'Tefonix Phone';
    }

    public function getPriority(): int {
        return 80;
    }

    public function getIcon(): string {
        return $this->urlGenerator->imagePath('tefonix', 'app-dark.svg');
    }
}
