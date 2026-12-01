<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/audit_helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    json_response(['error' => 'Method not allowed.'], 405);
}

$db = lanay_db();
if ($method === 'GET') {
    if (isset($_GET['token'])) {
        $token = $_GET['token'];
        if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) {
            json_response(['error' => 'A valid table QR code is required.'], 422);
        }
        $tableQuery = $db->prepare('SELECT table_id FROM dining_tables WHERE qr_token = ?');
        $tableQuery->execute([$token]);
        $tableId = $tableQuery->fetchColumn();
        if ($tableId === false) {
            json_response(['error' => 'This table QR code is no longer valid.'], 404);
        }
        $query = $db->prepare(
            'SELECT request_type, status FROM service_requests
             WHERE table_id = ? ORDER BY request_id DESC LIMIT 10'
        );
        $query->execute([$tableId]);
        json_response(['requests' => $query->fetchAll()]);
    }

    require_roles(['waiter', 'owner', 'cashier']);
    $query = $db->query(
        'SELECT r.request_id, t.table_number, r.request_type, r.status, r.created_at
         FROM service_requests r
         JOIN dining_tables t ON t.table_id = r.table_id
         WHERE r.status = \'pending\'
         ORDER BY r.created_at ASC LIMIT 100'
    );
    json_response(['requests' => array_map(static fn (array $request): array => [
        'id' => (int) $request['request_id'],
        'tableNumber' => (int) $request['table_number'],
        'type' => $request['request_type'],
        'status' => $request['status'],
        'createdAt' => $request['created_at'],
    ], $query->fetchAll())]);
}

$input = request_json();
if (isset($input['tableToken'])) {
    $token = $input['tableToken'];
    $type = $input['type'] ?? null;
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)
        || !is_string($type) || !in_array($type, ['bill', 'waiter'], true)) {
        json_response(['error' => 'Choose a valid table and service request.'], 422);
    }
    try {
        $db->beginTransaction();
        $tableQuery = $db->prepare('SELECT table_id FROM dining_tables WHERE qr_token = ? FOR UPDATE');
        $tableQuery->execute([$token]);
        $tableId = $tableQuery->fetchColumn();
        if ($tableId === false) {
            $db->rollBack();
            json_response(['error' => 'This table QR code is no longer valid.'], 404);
        }
        $existing = $db->prepare(
            'SELECT request_id FROM service_requests
             WHERE table_id = ? AND request_type = ? AND status = \'pending\' LIMIT 1'
        );
        $existing->execute([$tableId, $type]);
        $requestId = $existing->fetchColumn();
        if ($requestId === false) {
            $insert = $db->prepare(
                'INSERT INTO service_requests (table_id, request_type) VALUES (?, ?)'
            );
            $insert->execute([$tableId, $type]);
            $requestId = $db->lastInsertId();
        }
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        error_log('Lanay customer service request failed: ' . $error->getMessage());
        json_response(['error' => 'Your request could not be sent. Please try again.'], 500);
    }
    json_response(['id' => (int) $requestId, 'type' => $type, 'status' => 'pending'], 202);
}

$staff = require_roles(['waiter', 'owner', 'cashier']);
require_csrf();
$requestId = filter_var($input['requestId'] ?? null, FILTER_VALIDATE_INT);
$action = $input['action'] ?? null;
if (!$requestId || $action !== 'resolve') {
    json_response(['error' => 'A valid request and action are required.'], 422);
}
$update = $db->prepare(
    'UPDATE service_requests SET status = \'resolved\', resolved_by = ?, resolved_at = CURRENT_TIMESTAMP
     WHERE request_id = ? AND status = \'pending\''
);
try {
    $db->beginTransaction();
    $update->execute([$staff['id'], $requestId]);
    if ($update->rowCount() !== 1) {
        $db->rollBack();
        json_response(['error' => 'This request has already been resolved or was not found.'], 409);
    }
    record_audit_event($db, $staff['id'], 'service_request.resolve', 'service_request', $requestId, []);
    $db->commit();
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Lanay service request resolution failed: ' . $error->getMessage());
    json_response(['error' => 'The service request could not be updated. Please try again.'], 500);
}
json_response(['id' => (int) $requestId, 'status' => 'resolved']);
