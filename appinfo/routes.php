<?php

declare(strict_types=1);

return [
    'routes' => [
        ['name' => 'page#index', 'url' => '/', 'verb' => 'GET'],
        ['name' => 'config#get', 'url' => '/api/config', 'verb' => 'GET'],
        ['name' => 'config#savePersonal', 'url' => '/api/personal', 'verb' => 'POST'],
        ['name' => 'config#saveAdmin', 'url' => '/api/admin', 'verb' => 'POST'],
        ['name' => 'adminUser#index', 'url' => '/api/admin/users', 'verb' => 'GET'],
        ['name' => 'adminUser#save', 'url' => '/api/admin/users', 'verb' => 'POST'],
        ['name' => 'contact#search', 'url' => '/api/contacts/search', 'verb' => 'GET'],
        ['name' => 'contact#lookup', 'url' => '/api/contacts/lookup', 'verb' => 'GET'],
        ['name' => 'call#index', 'url' => '/api/calls', 'verb' => 'GET'],
        ['name' => 'call#create', 'url' => '/api/calls', 'verb' => 'POST'],
        ['name' => 'call#clear', 'url' => '/api/calls', 'verb' => 'DELETE'],
    ],
];
