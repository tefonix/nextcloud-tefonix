<?php

declare(strict_types=1);

namespace OCA\Tefonix\Service;

use OCP\Contacts\IManager;

/**
 * Sucht Kontakte in den Adressbüchern des angemeldeten Nutzers.
 */
class ContactService {
    public function __construct(
        private IManager $contacts,
    ) {
    }

    /** Rufnummer vergleichbar machen: nur Ziffern, international ohne +/00, deutsche 0 → 49. */
    public static function normalize(string $number): string {
        $n = preg_replace('/[^0-9+]/', '', $number) ?? '';
        if (str_starts_with($n, '+')) {
            return substr($n, 1);
        }
        if (str_starts_with($n, '00')) {
            return substr($n, 2);
        }
        if (str_starts_with($n, '0')) {
            return '49' . substr($n, 1);
        }
        return $n;
    }

    /** @return string[] */
    private function phones(mixed $tel): array {
        if ($tel === null || $tel === '') {
            return [];
        }
        if (!is_array($tel) || isset($tel['value'])) {
            $tel = [$tel];
        }
        $out = [];
        foreach ($tel as $t) {
            if (is_array($t)) {
                $t = $t['value'] ?? '';
            }
            if (is_string($t) && trim($t) !== '') {
                $out[] = trim($t);
            }
        }
        return $out;
    }

    private function name(array $contact): string {
        $name = $contact['FN'] ?? '';
        if (is_array($name)) {
            $name = (string)reset($name);
        }
        return (string)$name;
    }

    /**
     * Suche nach Name, Firma oder Nummer.
     * @return array<int, array{name: string, number: string}>
     */
    public function search(string $term, int $limit = 20): array {
        if (!$this->contacts->isEnabled()) {
            return [];
        }
        $out = [];
        foreach ($this->contacts->search($term, ['FN', 'ORG', 'TEL'], ['limit' => 50]) as $contact) {
            foreach ($this->phones($contact['TEL'] ?? null) as $phone) {
                $out[] = ['name' => $this->name($contact), 'number' => $phone];
                if (count($out) >= $limit) {
                    return $out;
                }
            }
        }
        return $out;
    }

    /** Name zu einer Rufnummer oder null. */
    public function lookup(string $number): ?string {
        $needle = self::normalize($number);
        if (strlen($needle) < 5 || !$this->contacts->isEnabled()) {
            return null;
        }
        $suffix = substr($needle, -9);
        $fallback = null;
        foreach ($this->contacts->search('', ['TEL'], ['limit' => 5000]) as $contact) {
            foreach ($this->phones($contact['TEL'] ?? null) as $phone) {
                $candidate = self::normalize($phone);
                if ($candidate === $needle) {
                    return $this->name($contact);
                }
                if ($fallback === null && strlen($candidate) >= 9 && str_ends_with($candidate, $suffix)) {
                    $fallback = $this->name($contact);
                }
            }
        }
        return $fallback;
    }
}
