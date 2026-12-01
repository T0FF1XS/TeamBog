<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/audit_helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    json_response(['error' => 'Method not allowed.'], 405);
}

$staff = require_roles(['owner']);
$db = lanay_db();

if ($method === 'GET') {
    $query = $db->query(
        "SELECT f.order_id, f.fulfillment_type, f.delivery_address, f.delivery_fee,
                f.delivery_status, f.updated_at, o.status AS order_status, o.total,
                t.table_number
         FROM order_fulfillment f
         JOIN orders o ON o.order_id = f.order_id
         LEFT JOIN dining_tables t ON t.table_id = o.table_id
         ORDER BY f.updated_at DESC LIMIT 100"
    );
    json_response(['orders' => array_map(static fn (array $order): array => [
        'orderId' => (int) $order['order_id'],
        'type' => $order['fulfillment_type'],
        'address' => $order['delivery_address'],
        'fee' => $order['delivery_fee'],
        'status' => $order['delivery_status'],
        'orderStatus' => $order['order_status'],
        'total' => $order['total'],
        'updatedAt' => $order['updated_at'],
        'tableNumber' => $order['table_number'] === null ? null : (int) $order['table_number'],
    ], $query->fetchAll())]);
}

require_csrf();
$input = request_json();
$orderId = filter_var($input['orderId'] ?? null, FILTER_VALIDATE_INT);
$status = $input['status'] ?? null;
$transitions = [
    'pending' => ['preparing'],
    'preparing' => ['out_for_delivery', 'completed'],
    'out_for_delivery' => ['completed'],
];
if (!$orderId || !is_string($status)) {
    json_response(['error' => 'A valid order and fulfillment status are required.'], 422);
}

try {
    $db->beginTransaction();
    $find = $db->prepare(
        'SELECT f.fulfillment_type, f.delivery_status, o.status AS order_status
         FROM order_fulfillment f JOIN orders o ON o.order_id = f.order_id
         WHERE f.order_id = ? FOR UPDATE'
    );
    $find->execute([$orderId]);
    $order = $find->fetch();
    if (!$order) {
        $db->rollBack();
        json_response(['error' => 'Off-premise order was not found.'], 404);
    }
    if (!in_array($status, $transitions[$order['delivery_status']] ?? [], true)
        || ($status === 'out_for_delivery'
            && ($order['fulfillment_type'] !== 'delivery'
                || !in_array($order['order_status'], ['ready', 'served', 'paid'], true)))
        || ($status === 'completed' && !in_array($order['order_status'], ['served', 'paid'], true))) {
        $db->rollBack();
        json_response(['error' => 'That fulfillment status transition is not allowed.'], 409);
    }
    $db->prepare(
        'UPDATE order_fulfillment SET delivery_status = ? WHERE order_id = ?'
    )->execute([$status, $orderId]);
    record_audit_event($db, $staff['id'], 'delivery.status', 'order', $orderId, [
        'from' => $order['delivery_status'],
        'to' => $status,
    ]);
    $db->commit();
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Lanay delivery status update failed: ' . $error->getMessage());
    json_response(['error' => 'Delivery status could not be updated. Please try again.'], 500);
}

json_response(['orderId' => (int) $orderId, 'status' => $status]);
