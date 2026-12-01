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

if ($method === 'POST') {
    require_csrf();
    $input = request_json();
    $openingFloat = payment_amount_cents($input['openingFloat'] ?? null);
    $countedCash = payment_amount_cents($input['countedCash'] ?? null);
    if ($openingFloat === null || $countedCash === null) {
        json_response(['error' => 'Enter valid opening-float and counted-cash amounts.'], 422);
    }
    if (!acquire_cash_day_lock($db)) {
        json_response(['error' => 'Cash activity is busy. Wait a moment and retry the closeout.'], 503);
    }

    try {
        $db->beginTransaction();
        $cashSales = $db->query(
            'SELECT COALESCE(SUM(amount), 0)
             FROM payments WHERE method = \'cash\' AND DATE(created_at) = CURRENT_DATE()'
        )->fetchColumn();
        $cashSalesCents = payment_amount_cents((string) $cashSales);
        if ($cashSalesCents === null) {
            $db->rollBack();
            json_response(['error' => 'Cash sales exceed the supported reconciliation limit. Review the daily totals before closing.'], 409);
        }
        $cashTotals = cash_reconciliation(
            $openingFloat,
            $cashSalesCents,
            $countedCash
        );
        $expectedCents = $cashTotals['expectedCash'];
        $insert = $db->prepare(
            'INSERT INTO cash_closeouts
                (close_date, opening_float, expected_cash, counted_cash, variance, staff_id)
             VALUES (CURRENT_DATE(), ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            payment_decimal($openingFloat),
            payment_decimal($expectedCents),
            payment_decimal($countedCash),
            payment_decimal($cashTotals['variance']),
            $staff['id'],
        ]);
        $closeoutId = (int) $db->lastInsertId();
        record_audit_event($db, $staff['id'], 'cash.close', 'cash_closeout', $closeoutId, [
            'openingFloat' => payment_decimal($openingFloat),
            'expectedCash' => payment_decimal($expectedCents),
            'countedCash' => payment_decimal($countedCash),
            'variance' => payment_decimal($cashTotals['variance']),
        ]);
        $db->commit();
        release_cash_day_lock($db);
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        release_cash_day_lock($db);
        if ($error->getCode() === '23000') {
            json_response(['error' => 'Today has already been closed. Refresh the dashboard to see the saved reconciliation.'], 409);
        }
        error_log('Lanay cash closeout failed: ' . $error->getMessage());
        json_response(['error' => 'Cash closeout could not be saved. Please try again.'], 500);
    }
    json_response([
        'id' => $closeoutId,
        'expectedCash' => payment_decimal($expectedCents),
        'countedCash' => payment_decimal($countedCash),
        'variance' => payment_decimal($cashTotals['variance']),
    ], 201);
}

$sales = $db->query(
    'SELECT COALESCE(SUM(p.amount), 0) AS total_sales,
            COUNT(*) AS paid_orders,
            COALESCE(SUM(p.method = \'cash\'), 0) AS cash_count,
            COALESCE(SUM(p.method = \'gcash\'), 0) AS gcash_count,
            COALESCE(SUM(p.method = \'card\'), 0) AS card_count,
            COALESCE(SUM(CASE WHEN p.method = \'cash\' THEN p.amount ELSE 0 END), 0) AS cash_sales,
            COALESCE(SUM(CASE WHEN p.method = \'gcash\' THEN p.amount ELSE 0 END), 0) AS gcash_sales,
            COALESCE(SUM(CASE WHEN p.method = \'card\' THEN p.amount ELSE 0 END), 0) AS card_sales
     FROM payments p WHERE DATE(p.created_at) = CURRENT_DATE()'
)->fetch();
$orders = $db->query(
    'SELECT COUNT(*) AS order_count,
            COALESCE(SUM(status IN (\'new\', \'preparing\', \'ready\', \'served\')), 0) AS open_count
     FROM orders WHERE DATE(created_at) = CURRENT_DATE()'
)->fetch();
$prepMinutes = $db->query(
    'SELECT AVG(TIMESTAMPDIFF(SECOND, o.created_at, e.ready_at)) / 60
     FROM order_ready_events e
     JOIN orders o ON o.order_id = e.order_id
     WHERE DATE(e.ready_at) = CURRENT_DATE()'
)->fetchColumn();
$lowStock = $db->query(
    'SELECT name, stock_quantity, unit, low_stock_threshold
     FROM ingredients
     WHERE is_active = 1 AND stock_quantity <= low_stock_threshold
     ORDER BY stock_quantity ASC, name'
)->fetchAll();
$closeQuery = $db->query(
    'SELECT closeout_id, opening_float, expected_cash, counted_cash, variance, closed_at
     FROM cash_closeouts WHERE close_date = CURRENT_DATE()'
);
$closeout = $closeQuery->fetch();
$historyRange = $db->query(
    'SELECT DATE_SUB(CURRENT_DATE(), INTERVAL 29 DAY) AS date_from,
            CURRENT_DATE() AS date_to'
)->fetch();
$fromDate = $historyRange['date_from'];
$toDateExclusive = (new DateTimeImmutable($historyRange['date_to']))->modify('+1 day')->format('Y-m-d');
$history = [];
$dailyPayments = $db->prepare(
    'SELECT DATE(created_at) AS report_date, SUM(amount) AS sales,
            COUNT(*) AS paid_orders,
            SUM(method = \'cash\') AS cash_count,
            SUM(method = \'gcash\') AS gcash_count,
            SUM(method = \'card\') AS card_count
     FROM payments
     WHERE created_at >= ? AND created_at < ?
     GROUP BY DATE(created_at) ORDER BY report_date DESC'
);
$dailyPayments->execute([$fromDate, $toDateExclusive]);
foreach ($dailyPayments->fetchAll() as $row) {
    $history[$row['report_date']] = [
        'date' => $row['report_date'],
        'sales' => $row['sales'],
        'paidOrders' => (int) $row['paid_orders'],
        'cashCount' => (int) $row['cash_count'],
        'gcashCount' => (int) $row['gcash_count'],
        'cardCount' => (int) $row['card_count'],
        'orderCount' => 0,
        'averagePrepMinutes' => null,
    ];
}
$dailyOrders = $db->prepare(
    'SELECT DATE(created_at) AS report_date, COUNT(*) AS order_count
     FROM orders WHERE created_at >= ? AND created_at < ?
     GROUP BY DATE(created_at)'
);
$dailyOrders->execute([$fromDate, $toDateExclusive]);
foreach ($dailyOrders->fetchAll() as $row) {
    $history[$row['report_date']]['date'] = $row['report_date'];
    $history[$row['report_date']]['orderCount'] = (int) $row['order_count'];
    $history[$row['report_date']]['sales'] ??= '0.00';
    $history[$row['report_date']]['paidOrders'] ??= 0;
    $history[$row['report_date']]['cashCount'] ??= 0;
    $history[$row['report_date']]['gcashCount'] ??= 0;
    $history[$row['report_date']]['cardCount'] ??= 0;
    $history[$row['report_date']]['averagePrepMinutes'] ??= null;
}
$dailyPrep = $db->prepare(
    'SELECT DATE(e.ready_at) AS report_date,
            AVG(TIMESTAMPDIFF(SECOND, o.created_at, e.ready_at)) / 60 AS average_minutes
     FROM order_ready_events e JOIN orders o ON o.order_id = e.order_id
     WHERE e.ready_at >= ? AND e.ready_at < ?
     GROUP BY DATE(e.ready_at)'
);
$dailyPrep->execute([$fromDate, $toDateExclusive]);
foreach ($dailyPrep->fetchAll() as $row) {
    $history[$row['report_date']]['date'] = $row['report_date'];
    $history[$row['report_date']]['averagePrepMinutes'] = round((float) $row['average_minutes'], 1);
    $history[$row['report_date']]['sales'] ??= '0.00';
    $history[$row['report_date']]['paidOrders'] ??= 0;
    $history[$row['report_date']]['orderCount'] ??= 0;
    $history[$row['report_date']]['cashCount'] ??= 0;
    $history[$row['report_date']]['gcashCount'] ??= 0;
    $history[$row['report_date']]['cardCount'] ??= 0;
}
ksort($history);

json_response([
    'date' => $db->query('SELECT CURRENT_DATE()')->fetchColumn(),
    'sales' => $sales['total_sales'],
    'paidOrders' => (int) $sales['paid_orders'],
    'orderCount' => (int) $orders['order_count'],
    'openOrders' => (int) $orders['open_count'],
    'paymentTotals' => [
        'cash' => $sales['cash_sales'],
        'gcash' => $sales['gcash_sales'],
        'card' => $sales['card_sales'],
    ],
    'paymentCounts' => [
        'cash' => (int) $sales['cash_count'],
        'gcash' => (int) $sales['gcash_count'],
        'card' => (int) $sales['card_count'],
    ],
    'averagePrepMinutes' => $prepMinutes === null ? null : round((float) $prepMinutes, 1),
    'lowStock' => array_map(static fn (array $item): array => [
        'name' => $item['name'],
        'stock' => $item['stock_quantity'],
        'unit' => $item['unit'],
        'threshold' => $item['low_stock_threshold'],
    ], $lowStock),
    'closeout' => $closeout ? [
        'openingFloat' => $closeout['opening_float'],
        'expectedCash' => $closeout['expected_cash'],
        'countedCash' => $closeout['counted_cash'],
        'variance' => $closeout['variance'],
        'closedAt' => $closeout['closed_at'],
    ] : null,
    'historyFrom' => $fromDate,
    'historyTo' => $historyRange['date_to'],
    'dailyHistory' => array_values(array_reverse($history)),
]);
