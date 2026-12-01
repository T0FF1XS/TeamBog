<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    json_response(['error' => 'Method not allowed.'], 405);
}

$db = lanay_db();
if ($method === 'GET') {
    require_roles(['owner']);
    $query = $db->query(
        'SELECT feedback_id, rating, comment, created_at
         FROM customer_feedback ORDER BY feedback_id DESC LIMIT 100'
    );
    json_response(['feedback' => array_map(static fn (array $item): array => [
        'id' => (int) $item['feedback_id'],
        'rating' => (int) $item['rating'],
        'comment' => $item['comment'],
        'createdAt' => $item['created_at'],
    ], $query->fetchAll())]);
}

$input = request_json();
$token = $input['tableToken'] ?? null;
$rating = filter_var($input['rating'] ?? null, FILTER_VALIDATE_INT);
$comment = $input['comment'] ?? '';
if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)
    || !$rating || $rating < 1 || $rating > 5
    || !is_string($comment) || !preg_match('/^.{0,500}$/us', $comment)) {
    json_response(['error' => 'Choose a rating from 1 to 5 and enter a comment under 500 characters.'], 422);
}

$table = $db->prepare('SELECT 1 FROM dining_tables WHERE qr_token = ?');
$table->execute([$token]);
if (!$table->fetchColumn()) {
    json_response(['error' => 'This table QR code is no longer valid.'], 404);
}

$insert = $db->prepare('INSERT INTO customer_feedback (rating, comment) VALUES (?, ?)');
$insert->execute([$rating, trim($comment)]);
json_response(['id' => (int) $db->lastInsertId()], 201);
