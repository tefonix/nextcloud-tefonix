<?php

declare(strict_types=1);

namespace OCA\Tefonix\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Tabelle für die Anrufliste.
 */
class Version000200Date20261216000000 extends SimpleMigrationStep {
    public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
        /** @var ISchemaWrapper $schema */
        $schema = $schemaClosure();

        if ($schema->hasTable('tefonix_calls')) {
            return null;
        }

        $table = $schema->createTable('tefonix_calls');
        $table->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
        $table->addColumn('user_id', Types::STRING, ['notnull' => true, 'length' => 64]);
        $table->addColumn('direction', Types::STRING, ['notnull' => true, 'length' => 8]);
        $table->addColumn('number', Types::STRING, ['notnull' => true, 'length' => 64]);
        $table->addColumn('name', Types::STRING, ['notnull' => false, 'length' => 255]);
        $table->addColumn('started', Types::BIGINT, ['notnull' => true, 'default' => 0]);
        $table->addColumn('duration', Types::INTEGER, ['notnull' => true, 'default' => 0]);
        $table->addColumn('status', Types::STRING, ['notnull' => true, 'length' => 16]);
        $table->setPrimaryKey(['id']);
        $table->addIndex(['user_id', 'started'], 'tefonix_calls_user');

        return $schema;
    }
}
