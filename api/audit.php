<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    json_response(['error' => 'Method not allowed.'], 405);
}

require_roles(['owner']);
$query = lanay_db()->query(
    'SELECT a.audit_id, a.action_key, a.entity_type, a.entity_id, a.details,
            a.created_at, s.display_name AS staff_name
     FROM audit_events a
     LEFT JOIN staff s ON s.staff_id = a.staff_id
     ORDER BY a.audit_id DESC LIMIT 100'
);

json_response(['events' => array_map(static function (array $event): array {
    return [
        'id' => (int) $event['audit_id'],
        'action' => $event['action_key'],
        'entityType' => $event['entity_type'],
        'entityId' => $event['entity_id'] === null ? null : (int) $event['entity_id'],
        'details' => json_decode($event['details'], true) ?: [],
        'createdAt' => $event['created_at'],
        'staffName' => $event['staff_name'] ?? 'System',
    ];
}, $query->fetchAll())]);
