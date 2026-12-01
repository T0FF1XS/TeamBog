<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/audit_helpers.php';
require_once __DIR__ . '/payment_helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    json_response(['error' => 'Method not allowed.'], 405);
}

$staff = require_roles(['owner']);
$db = lanay_db();

if ($method === 'GET') {
    $query = $db->query(
        "SELECT o.order_id, o.status, o.total, t.table_number,
                COALESCE(f.fulfillment_type, 'dine_in') AS fulfillment_type,
                d.amount AS discount_amount, d.reason AS discount_reason
         FROM orders o
         LEFT JOIN dining_tables t ON t.table_id = o.table_id
         LEFT JOIN order_fulfillment f ON f.order_id = o.order_id
         LEFT JOIN order_discounts d ON d.order_id = o.order_id
         LEFT JOIN payments p ON p.order_id = o.order_id
         WHERE o.status = 'served' AND p.payment_id IS NULL
         ORDER BY o.created_at DESC LIMIT 100"
    );
    $historyQuery = $db->query(
        'SELECT d.order_id, d.amount, d.reason, d.created_at, o.total, o.status,
                s.display_name AS authorized_by
         FROM order_discounts d
         JOIN orders o ON o.order_id = d.order_id
         LEFT JOIN staff s ON s.staff_id = d.authorized_by
         ORDER BY d.created_at DESC LIMIT 200'
    );
    json_response([
        'orders' => array_map(static fn (array $order): array => [
            'orderId' => (int) $order['order_id'],
            'status' => $order['status'],
            'total' => $order['total'],
            'tableNumber' => $order['table_number'] === null ? null : (int) $order['table_number'],
            'fulfillmentType' => $order['fulfillment_type'],
            'discountAmount' => $order['discount_amount'],
            'discountReason' => $order['discount_reason'],
        ], $query->fetchAll()),
        'history' => array_map(static fn (array $discount): array => [
            'orderId' => (int) $discount['order_id'],
            'orderStatus' => $discount['status'],
            'total' => $discount['total'],
            'amount' => $discount['amount'],
            'reason' => $discount['reason'],
            'authorizedBy' => $discount['authorized_by'] ?? 'Former staff member',
            'createdAt' => $discount['created_at'],
        ], $historyQuery->fetchAll()),
    ]);
}

require_csrf();
$input = request_json();
$orderId = filter_var($input['orderId'] ?? null, FILTER_VALIDATE_INT);
$amountCents = payment_amount_cents($input['amount'] ?? null);
$reason = $input['reason'] ?? null;
if (!$orderId || $amountCents === null || $amountCents <= 0
    || !is_string($reason) || !preg_match('/^.{3,255}$/us', trim($reason))) {
    json_response(['error' => 'Enter a positive discount amount and a reason of 3 to 255 characters.'], 422);
}
$reason = trim($reason);

try {
    $db->beginTransaction();
    $orderQuery = $db->prepare(
        "SELECT o.total FROM orders o
         LEFT JOIN payments p ON p.order_id = o.order_id
         WHERE o.order_id = ? AND o.status = 'served' AND p.payment_id IS NULL
         FOR UPDATE"
    );
    $orderQuery->execute([$orderId]);
    $total = $orderQuery->fetchColumn();
    if ($total === false) {
        $db->rollBack();
        json_response(['error' => 'Only served, unpaid orders can be discounted.'], 409);
    }
    $totalCents = payment_amount_cents((string) $total);
    if ($totalCents === null || $amountCents >= $totalCents) {
        $db->rollBack();
        json_response(['error' => 'Discount must be less than the order total.'], 422);
    }
    $save = $db->prepare(
        'INSERT INTO order_discounts (order_id, amount, reason, authorized_by)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE amount = VALUES(amount), reason = VALUES(reason),
                                 authorized_by = VALUES(authorized_by), created_at = CURRENT_TIMESTAMP'
    );
    $save->execute([$orderId, payment_decimal($amountCents), $reason, $staff['id']]);
    record_audit_event($db, $staff['id'], 'discount.authorize', 'order', $orderId, [
        'amount' => payment_decimal($amountCents),
        'reason' => $reason,
    ]);
    $db->commit();
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Lanay discount authorization failed: ' . $error->getMessage());
    json_response(['error' => 'Discount could not be saved. Please try again.'], 500);
}

json_response(['orderId' => (int) $orderId, 'amount' => payment_decimal($amountCents), 'reason' => $reason], 201);
