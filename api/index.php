<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/meshy/bootstrap.php';

function respond(array $data, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$c = app_config();
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !hash_equals($c['APP_ORIGIN'], $origin)) {
    respond(['error' => 'origin_not_allowed'], 403);
}
if ($origin !== '') {
    header('Access-Control-Allow-Origin: ' . $c['APP_ORIGIN']);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$base = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'), '/');
$route = '/' . ltrim(substr($path, strlen($base)), '/');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($route === '/health' && $method === 'GET') {
    try {
        db()->query('SELECT 1');
        respond(['ok' => true, 'service' => 'freedom-arena-hostinger-api', 'database' => 'connected']);
    } catch (Throwable $e) {
        respond(['ok' => false, 'error' => 'database_unavailable'], 503);
    }
}

if ($route === '/auth/guest' && $method === 'POST') {
    try {
        $pdo = db();
        $playerId = bin2hex(random_bytes(16));
        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $tokenHash = hash('sha256', $token);
        $stmt = $pdo->prepare('INSERT INTO player_sessions (player_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))');
        $stmt->execute([$playerId, $tokenHash]);
        respond(['playerId' => $playerId, 'accessToken' => $token, 'tokenType' => 'Bearer', 'expiresIn' => 2592000], 201);
    } catch (Throwable $e) {
        respond(['error' => 'guest_session_creation_failed'], 500);
    }
}

$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
$token = preg_match('/^Bearer\s+([A-Za-z0-9_-]+)$/i', $auth, $m) ? $m[1] : '';
if ($token === '') respond(['error' => 'unauthorized'], 401);

try {
    $stmt = db()->prepare('SELECT player_id FROM player_sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP() LIMIT 1');
    $stmt->execute([hash('sha256', $token)]);
    $session = $stmt->fetch();
} catch (Throwable $e) {
    respond(['error' => 'database_unavailable'], 503);
}
if (!$session) respond(['error' => 'unauthorized'], 401);
$playerId = $session['player_id'];

if ($route === '/player' && $method === 'GET') {
    $stmt = db()->prepare('SELECT payload FROM player_states WHERE player_id = ? LIMIT 1');
    $stmt->execute([$playerId]);
    $row = $stmt->fetch();
    $player = $row ? json_decode($row['payload'], true) : null;
    respond(['player' => is_array($player) ? $player : null]);
}

if ($route === '/player' && $method === 'POST') {
    $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($length > 262144) respond(['error' => 'payload_too_large'], 413);
    $raw = file_get_contents('php://input');
    if (strlen($raw ?: '') > 262144) respond(['error' => 'payload_too_large'], 413);
    $body = json_decode($raw ?: '', true);
    if (!is_array($body) || !isset($body['player']) || !is_array($body['player'])) {
        respond(['error' => 'invalid_payload'], 400);
    }
    $payload = json_encode($body['player'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($payload === false) respond(['error' => 'invalid_payload'], 400);
    $stmt = db()->prepare('INSERT INTO player_states (player_id, payload) VALUES (?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = UTC_TIMESTAMP()');
    $stmt->execute([$playerId, $payload]);
    respond(['player' => $body['player']]);
}

respond(['error' => 'not_found'], 404);
