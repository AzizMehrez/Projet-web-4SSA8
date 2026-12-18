<?php

use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__).'/vendor/autoload.php';

if (method_exists(Dotenv::class, 'bootEnv')) {
    (new Dotenv())->bootEnv(dirname(__DIR__).'/.env');
}

if ($_SERVER['APP_DEBUG']) {
    umask(0000);
}

// Rebuild the isolated test database (var/jobboard_test.db) and load the demo fixtures,
// so the functional tests run against a known state.
$console = escapeshellarg(PHP_BINARY).' '.escapeshellarg(dirname(__DIR__).'/bin/console');
foreach ([
    'doctrine:schema:drop --force --full-database',
    'doctrine:schema:create',
    'doctrine:fixtures:load --no-interaction',
] as $command) {
    passthru(sprintf('%s %s --env=test --quiet', $console, $command), $exitCode);
    if (0 !== $exitCode) {
        throw new RuntimeException(sprintf('Test database setup failed on "%s".', $command));
    }
}
