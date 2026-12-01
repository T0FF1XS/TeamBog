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
        'SELECT booking_id, customer_name, contact_phone, event_at, event_address,
                guest_count, details, status, created_at, updated_at
         FROM catering_bookings
         ORDER BY (status IN (\'completed\', \'cancelled\')), event_at ASC
         LIMIT 200'
    );
    json_response(['bookings' => array_map(static fn (array $booking): array => [
        'id' => (int) $booking['booking_id'],
        'customerName' => $booking['customer_name'],
        'contactPhone' => $booking['contact_phone'],
        'eventAt' => $booking['event_at'],
        'eventAddress' => $booking['event_address'],
        'guestCount' => (int) $booking['guest_count'],
        'details' => $booking['details'],
        'status' => $booking['status'],
        'createdAt' => $booking['created_at'],
        'updatedAt' => $booking['updated_at'],
    ], $query->fetchAll())]);
}

require_csrf();
$input = request_json();
$action = $input['action'] ?? null;

if ($action === 'status') {
    $bookingId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
    $status = $input['status'] ?? null;
    $transitions = [
        'pending' => ['confirmed', 'cancelled'],
        'confirmed' => ['completed', 'cancelled'],
    ];
    if (!$bookingId || !is_string($status)
        || !in_array($status, ['confirmed', 'completed', 'cancelled'], true)) {
        json_response(['error' => 'Choose a valid catering booking and status.'], 422);
    }

    try {
        $db->beginTransaction();
        $query = $db->prepare(
            'SELECT status FROM catering_bookings WHERE booking_id = ? FOR UPDATE'
        );
        $query->execute([$bookingId]);
        $currentStatus = $query->fetchColumn();
        if ($currentStatus === false) {
            $db->rollBack();
            json_response(['error' => 'Catering booking was not found.'], 404);
        }
        if (!in_array($status, $transitions[$currentStatus] ?? [], true)) {
            $db->rollBack();
            json_response(['error' => 'That catering booking status transition is not allowed.'], 409);
        }
        $db->prepare(
            'UPDATE catering_bookings SET status = ?, updated_by = ? WHERE booking_id = ?'
        )->execute([$status, $staff['id'], $bookingId]);
        record_audit_event($db, $staff['id'], 'catering.status', 'catering_booking', $bookingId, [
            'from' => $currentStatus,
            'to' => $status,
        ]);
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        error_log('Lanay catering status update failed: ' . $error->getMessage());
        json_response(['error' => 'Catering booking could not be updated. Please try again.'], 500);
    }

    json_response(['id' => (int) $bookingId, 'status' => $status]);
}

if (!in_array($action, ['create', 'update'], true)) {
    json_response(['error' => 'Choose whether to create or update a booking.'], 422);
}

$bookingId = $action === 'update'
    ? filter_var($input['id'] ?? null, FILTER_VALIDATE_INT)
    : null;
$customerName = $input['customerName'] ?? null;
$contactPhone = $input['contactPhone'] ?? null;
$eventAt = $input['eventAt'] ?? null;
$eventAddress = $input['eventAddress'] ?? null;
$guestCount = filter_var($input['guestCount'] ?? null, FILTER_VALIDATE_INT);
$details = $input['details'] ?? '';
$date = is_string($eventAt)
    ? DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $eventAt)
    : false;
$dateErrors = DateTimeImmutable::getLastErrors();

if (($action === 'update' && !$bookingId)
    || !is_string($customerName) || trim($customerName) === ''
    || !preg_match('/^.{1,100}$/us', trim($customerName))
    || !is_string($contactPhone) || !preg_match('/^[0-9+(). -]{7,40}$/D', trim($contactPhone))
    || !is_string($eventAt) || $date === false
    || ($dateErrors !== false && ($dateErrors['warning_count'] || $dateErrors['error_count']))
    || !is_string($eventAddress) || trim($eventAddress) === ''
    || !preg_match('/^.{1,255}$/us', trim($eventAddress))
    || !$guestCount || $guestCount > 999
    || !is_string($details) || !preg_match('/^.{0,2000}$/us', $details)) {
    json_response([
        'error' => 'Enter a customer, valid phone, event date and time, address, guest count from 1 to 999, and details up to 2,000 characters.',
    ], 422);
}

$values = [
    trim($customerName),
    trim($contactPhone),
    $date->format('Y-m-d H:i:s'),
    trim($eventAddress),
    $guestCount,
    trim($details),
];

try {
    $db->beginTransaction();
    if ($action === 'create') {
        $insert = $db->prepare(
            'INSERT INTO catering_bookings
                (customer_name, contact_phone, event_at, event_address, guest_count,
                 details, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([...$values, $staff['id'], $staff['id']]);
        $bookingId = (int) $db->lastInsertId();
        record_audit_event($db, $staff['id'], 'catering.create', 'catering_booking', $bookingId, [
            'eventAt' => $values[2],
            'guestCount' => $guestCount,
        ]);
        $db->commit();
    } else {
        $statusQuery = $db->prepare(
            'SELECT status FROM catering_bookings WHERE booking_id = ? FOR UPDATE'
        );
        $statusQuery->execute([$bookingId]);
        $status = $statusQuery->fetchColumn();
        if ($status === false || in_array($status, ['completed', 'cancelled'], true)) {
            $db->rollBack();
            json_response(['error' => 'Only active catering bookings can be edited.'], 409);
        }
        $update = $db->prepare(
            'UPDATE catering_bookings SET customer_name = ?, contact_phone = ?, event_at = ?,
                event_address = ?, guest_count = ?, details = ?, updated_by = ?
             WHERE booking_id = ?'
        );
        $update->execute([...$values, $staff['id'], $bookingId]);
        record_audit_event($db, $staff['id'], 'catering.update', 'catering_booking', $bookingId, [
            'eventAt' => $values[2],
            'guestCount' => $guestCount,
        ]);
        $db->commit();
    }
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Lanay catering booking save failed: ' . $error->getMessage());
    json_response(['error' => 'Catering booking could not be saved. Please try again.'], 500);
}

json_response(['id' => (int) $bookingId, 'status' => $action === 'create' ? 'pending' : 'updated'], $action === 'create' ? 201 : 200);
