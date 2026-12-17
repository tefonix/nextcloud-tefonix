<?php

declare(strict_types=1);

namespace OCA\Tefonix\Db;

use OCP\AppFramework\Db\QBMapper;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * @extends QBMapper<Call>
 */
class CallMapper extends QBMapper {
    public function __construct(IDBConnection $db) {
        parent::__construct($db, 'tefonix_calls', Call::class);
    }

    /** @return Call[] */
    public function findRecent(string $userId, int $limit = 100): array {
        $qb = $this->db->getQueryBuilder();
        $qb->select('*')
            ->from($this->getTableName())
            ->where($qb->expr()->eq('user_id', $qb->createNamedParameter($userId)))
            ->orderBy('started', 'DESC')
            ->setMaxResults($limit);
        return $this->findEntities($qb);
    }

    public function deleteForUser(string $userId): void {
        $qb = $this->db->getQueryBuilder();
        $qb->delete($this->getTableName())
            ->where($qb->expr()->eq('user_id', $qb->createNamedParameter($userId)));
        $qb->executeStatement();
    }

    /** Nur die letzten $keep Einträge eines Nutzers behalten. */
    public function prune(string $userId, int $keep = 500): void {
        $qb = $this->db->getQueryBuilder();
        $qb->select('started')
            ->from($this->getTableName())
            ->where($qb->expr()->eq('user_id', $qb->createNamedParameter($userId)))
            ->orderBy('started', 'DESC')
            ->setFirstResult($keep)
            ->setMaxResults(1);
        $result = $qb->executeQuery();
        $cutoff = $result->fetchOne();
        $result->closeCursor();
        if ($cutoff === false) {
            return;
        }
        $del = $this->db->getQueryBuilder();
        $del->delete($this->getTableName())
            ->where($del->expr()->eq('user_id', $del->createNamedParameter($userId)))
            ->andWhere($del->expr()->lte('started', $del->createNamedParameter((int)$cutoff, IQueryBuilder::PARAM_INT)));
        $del->executeStatement();
    }
}
