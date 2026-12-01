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

$staff = require_roles(['cashier', 'owner']);
$db = lanay_db();

if ($method === 'GET') {
    if ($staff['role'] === 'owner') {
        $query = $db->query(
            'SELECT c.shift_id, c.staff_id, s.display_name, c.opened_at, c.opening_float,
                    c.closed_at, c.expected_cash, c.counted_cash, c.variance
             FROM cashier_shifts c JOIN staff s ON s.staff_id = c.staff_id
             ORDER BY c.shift_id DESC LIMIT 100'
        );
    } else {
        $query = $db->prepare(
            'SELECT c.shift_id, c.staff_id, s.display_name, c.opened_at, c.opening_float,
                    c.closed_at, c.expected_cash, c.counted_cash, c.variance
             FROM cashier_shifts c JOIN staff s ON s.staff_id = c.staff_id
             WHERE c.staff_id = ? ORDER BY c.shift_id DESC LIMIT 50'
        );
        $query->execute([$staff['id']]);
    }
    $shifts = $query->fetchAll();
    $current = null;
    foreach ($shifts as $shift) {
        if ((int) $shift['staff_id'] === (int) $staff['id'] && $shift['closed_at'] === null) {
            $current = $shift;
            break;
        }
    }
    json_response([
        'current' => $current ? [
            'id' => (int) $current['shift_id'],
            'openedAt' => $current['opened_at'],
            'openingFloat' => $current['opening_float'],
        ] : null,
        'shifts' => array_map(static fn (array $shift): array => [
            'id' => (int) $shift['shift_id'],
            'staffName' => $shift['display_name'],
            'openedAt' => $shift['opened_at'],
            'openingFloat' => $shift['opening_float'],
            'closedAt' => $shift['closed_at'],
            'expectedCash' => $shift['expected_cash'],
            'countedCash' => $shift['counted_cash'],
            'variance' => $shift['variance'],
        ], $shifts),
    ]);
}

require_csrf();
$input = request_json();
$action = $input['action'] ?? null;
if (!is_string($action) || !in_array($action, ['open', 'close'], true)) {
    json_response(['error' => 'Choose whether to open or close a shift.'], 422);
}
if ($action === 'open') {
    $openingFloat = payment_amount_cents($input['openingFloat'] ?? null);
    if ($openingFloat === null) {
        json_response(['error' => 'Enter a valid opening cash float.'], 422);
    }
} else {
    $countedCash = payment_amount_cents($input['countedCash'] ?? null);
    if ($countedCash === null) {
        json_response(['error' => 'Enter a valid counted cash amount.'], 422);
    }
}

if (!acquire_cash_day_lock($db)) {
    json_response(['error' => 'Cash activity is busy. Wait a moment and retry.'], 503);
}

try {
    $db->beginTransaction();
    $openQuery = $db->prepare(
        'SELECT shift_id, opened_at, opening_float FROM cashier_shifts
         WHERE staff_id = ? AND closed_at IS NULL ORDER BY shift_id DESC LIMIT 1 FOR UPDATE'
    );
    $openQuery->execute([$staff['id']]);
    $openShift = $openQuery->fetch();
    if ($action === 'open') {
        if ($openShift) {
            $db->rollBack();
            release_cash_day_lock($db);
            json_response(['error' => 'You already have an open shift.'], 409);
        }
        $insert = $db->prepare(
            'INSERT INTO cashier_shifts (staff_id, opening_float) VALUES (?, ?)'
        );
        $insert->execute([$staff['id'], payment_decimal($openingFloat)]);
        $shiftId = (int) $db->lastInsertId();
        record_audit_event($db, $staff['id'], 'cashier_shift.open', 'cashier_shift', $shiftId, [
            'openingFloat' => payment_decimal($openingFloat),
        ]);
        $db->commit();
        release_cash_day_lock($db);
        json_response(['id' => $shiftId, 'status' => 'open'], 201);
    }

    if (!$openShift) {
        $db->rollBack();
        release_cash_day_lock($db);
        json_response(['error' => 'There is no open shift to close.'], 409);
    }
    $sales = $db->prepare(
        "SELECT COALESCE(SUM(amount), 0) FROM payments
         WHERE received_by = ? AND method = 'cash' AND created_at >= ?"
    );
    $sales->execute([$staff['id'], $openShift['opened_at']]);
    $cashSales = payment_amount_cents((string) $sales->fetchColumn());
    if ($cashSales === null || $cashSales + (int) payment_amount_cents((string) $openShift['opening_float']) > 9999999999) {
        $db->rollBack();
        release_cash_day_lock($db);
        json_response(['error' => 'Shift cash exceeds the supported reconciliation limit.'], 409);
    }
    $totals = cash_reconciliation(
        (int) payment_amount_cents((string) $openShift['opening_float']),
        $cashSales,
        $countedCash
    );
    $db->prepare(
        'UPDATE cashier_shifts SET closed_at = CURRENT_TIMESTAMP, expected_cash = ?,
             counted_cash = ?, variance = ? WHERE shift_id = ? AND closed_at IS NULL'
    )->execute([
        payment_decimal($totals['expectedCash']),
        payment_decimal($countedCash),
        payment_decimal($totals['variance']),
        $openShift['shift_id'],
    ]);
    record_audit_event($db, $staff['id'], 'cashier_shift.close', 'cashier_shift', (int) $openShift['shift_id'], [
        'expectedCash' => payment_decimal($totals['expectedCash']),
        'countedCash' => payment_decimal($countedCash),
        'variance' => payment_decimal($totals['variance']),
    ]);
    $db->commit();
    release_cash_day_lock($db);
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    release_cash_day_lock($db);
    error_log('Lanay cashier shift update failed: ' . $error->getMessage());
    json_response(['error' => 'Cashier shift could not be updated. Please try again.'], 500);
}

json_response([
    'id' => (int) $openShift['shift_id'],
    'status' => 'closed',
    'expectedCash' => payment_decimal($totals['expectedCash']),
    'countedCash' => payment_decimal($countedCash),
    'variance' => payment_decimal($totals['variance']),
]);
