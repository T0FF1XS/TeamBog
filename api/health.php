<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    json_response(['error' => 'Method not allowed.'], 405);
}

try {
    lanay_db()->query('SELECT 1')->fetchColumn();
} catch (PDOException $error) {
    error_log('Lanay health check failed: ' . $error->getMessage());
    json_response(['api' => 'available', 'database' => 'unavailable'], 503);
}

json_response([
    'api' => 'available',
    'database' => 'connected',
    'checkedAt' => gmdate('c'),
]);
