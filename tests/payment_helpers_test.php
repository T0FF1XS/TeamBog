<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/payment_helpers.php';

$cases = [
    ['10', 1000],
    ['10.5', 1050],
    ['10.05', 1005],
    [0, 0],
    ['100000000', null],
    ['-1.00', null],
    ['1.001', null],
];
foreach ($cases as [$value, $expected]) {
    if (payment_amount_cents($value) !== $expected) {
        throw new RuntimeException('Unexpected cents conversion for ' . var_export($value, true));
    }
}

$result = cash_reconciliation(5000, 1275, 6000);
if ($result !== ['expectedCash' => 6275, 'variance' => -275]) {
    throw new RuntimeException('Cash closeout did not reconcile opening float, sales, and counted cash.');
}

if (payment_decimal(6275) !== '62.75' || payment_decimal(-275) !== '-2.75') {
    throw new RuntimeException('Unexpected formatted cash total.');
}

if (payment_net_due(1000, 250) !== 750
    || payment_net_due(1000, 1000) !== null
    || payment_net_due(1000, -1) !== null
    || payment_net_due(0, 0) !== null) {
    throw new RuntimeException('Discounted payment totals were not validated correctly.');
}

echo "Payment helper tests passed.\n";
