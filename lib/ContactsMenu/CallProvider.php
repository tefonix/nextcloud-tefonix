<?php

declare(strict_types=1);

namespace OCA\Tefonix\ContactsMenu;

use OCP\Contacts\ContactsMenu\IActionFactory;
use OCP\Contacts\ContactsMenu\IEntry;
use OCP\Contacts\ContactsMenu\IProvider;
use OCP\IURLGenerator;

/**
 * Fügt im Kontaktmenü von Nextcloud für jede Rufnummer den Eintrag „Anrufen“ hinzu.
 */
class CallProvider implements IProvider {
    public function __construct(
        private IActionFactory $actionFactory,
        private IURLGenerator $urlGenerator,
    ) {
    }

    public function process(IEntry $entry): void {
        $tels = $entry->getProperty('TEL');
        if (empty($tels)) {
            return;
        }
        if (!is_array($tels) || isset($tels['value'])) {
            $tels = [$tels];
        }
        $icon = $this->urlGenerator->getAbsoluteURL($this->urlGenerator->imagePath('tefonix', 'app-dark.svg'));
        foreach ($tels as $tel) {
            if (is_array($tel)) {
                $tel = $tel['value'] ?? '';
            }
            $tel = trim((string)$tel);
            if ($tel === '') {
                continue;
            }
            $href = $this->urlGenerator->linkToRouteAbsolute('tefonix.page.index', ['number' => $tel, 'call' => 1]);
            $entry->addAction($this->actionFactory->newLinkAction($icon, 'Anrufen: ' . $tel, $href, 'tefonix'));
        }
    }
}
