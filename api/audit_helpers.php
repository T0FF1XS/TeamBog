<?php
declare(strict_types=1);

function record_audit_event(
    PDO $db,
    ?int $staffId,
    string $action,
    string $entityType,
    ?int $entityId,
    array $details
): void {
    $query = $db->prepare(
        'INSERT INTO audit_events (staff_id, action_key, entity_type, entity_id, details)
         VALUES (?, ?, ?, ?, ?)'
    );
    $query->execute([
        $staffId,
        $action,
        $entityType,
        $entityId,
        json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    ]);
}
