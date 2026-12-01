<?php
declare(strict_types=1);

function payment_amount_cents(mixed $value): ?int
{
    if (!is_string($value) && !is_int($value) && !is_float($value)) {
        return null;
    }
    $value = (string) $value;
    if (!preg_match('/^(?:0|[1-9][0-9]{0,7})(?:\.[0-9]{1,2})?$/D', $value)) {
        return null;
    }
    [$whole, $fraction] = array_pad(explode('.', $value, 2), 2, '0');
    return (int) $whole * 100 + (int) str_pad($fraction, 2, '0');
}

function payment_decimal(int $cents): string
{
    $negative = $cents < 0;
    $absolute = abs($cents);
    return ($negative ? '-' : '')
        . intdiv($absolute, 100)
        . '.'
        . str_pad((string) ($absolute % 100), 2, '0', STR_PAD_LEFT);
}

function payment_net_due(int $orderTotal, int $discount): ?int
{
    if ($orderTotal <= 0 || $discount < 0 || $discount >= $orderTotal) {
        return null;
    }

    return $orderTotal - $discount;
}

function cash_reconciliation(int $openingFloat, int $cashSales, int $countedCash): array
{
    $expectedCash = $openingFloat + $cashSales;
    return [
        'expectedCash' => $expectedCash,
        'variance' => $countedCash - $expectedCash,
    ];
}

function acquire_cash_day_lock(PDO $db): bool
{
    return (int) $db->query(
        "SELECT GET_LOCK(CONCAT('lanay_cash_', CURRENT_DATE()), 5)"
    )->fetchColumn() === 1;
}

function release_cash_day_lock(PDO $db): void
{
    $db->query("SELECT RELEASE_LOCK(CONCAT('lanay_cash_', CURRENT_DATE()))");
}
