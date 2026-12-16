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

// Meshy administration is server-to-server only; player sessions are not accepted here.
if (str_starts_with($route, '/meshy/')) {
    if (!MeshyAdminAuth::fromServer()) respond(['error' => 'unauthorized'], 401);

    $apiKey = getenv('MESHY_API_KEY');
    if (!is_string($apiKey) || $apiKey === '') respond(['error' => 'meshy_not_configured'], 503);

    try {
        $transport = new MeshyCurlTransport();
        $client = MeshyClient::fromEnvironment($transport);

        $motionRoutes = [
            '/meshy/tasks/text-to-motion' => ['endpoint' => 'text-to-motion', 'max_bytes' => 65536],
            '/meshy/tasks/video-to-motion' => ['endpoint' => 'video-to-motion', 'max_bytes' => 280000000],
        ];
        if ($method === 'POST' && isset($motionRoutes[$route])) {
            $motionRoute = $motionRoutes[$route];
            $endpoint = $motionRoute['endpoint'];
            $maxBytes = $motionRoute['max_bytes'];
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > $maxBytes) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > $maxBytes) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            // Motion input schemas are stable across v1/v2. Force the EU-compatible swift mode.
            $payload = $endpoint === 'text-to-motion'
                ? TextToMotionRequestValidator::validate($payload)
                : VideoToMotionRequestValidator::validate($payload);

            // Prepare private storage before the billable create request when configured.
            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $version = $client->configuredVersion();
            $upstream = $client->createTask($endpoint, $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], $endpoint, $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/text-to-image') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = TextToImageRequestValidator::validate($payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('text-to-image', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'text-to-image', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        $transformRoutes = [
            '/meshy/tasks/remesh' => 'remesh',
            '/meshy/tasks/resize' => 'resize',
            '/meshy/tasks/convert' => 'convert',
        ];
        if ($method === 'POST' && isset($transformRoutes[$route])) {
            $endpoint = $transformRoutes[$route];
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 16 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 16 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = ModelTransformRequestValidator::validate($endpoint, $payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask($endpoint, $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], $endpoint, $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/animations') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 28 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 28 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = AnimationRequestValidator::validate($payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('animations', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'animations', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/rigging') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 140 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 140 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = RiggingRequestValidator::validate($payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('rigging', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'rigging', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/retexture') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 140 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 140 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = RetextureRequestValidator::validate($payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('retexture', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'retexture', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/multi-image-to-3d') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 112 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 112 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = MultiImageTo3DRequestValidator::validate($payload);

            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('multi-image-to-3d', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }
            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'multi-image-to-3d', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method === 'POST' && $route === '/meshy/tasks/image-to-3d') {
            $length = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($length > 28 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $raw = file_get_contents('php://input');
            if ($raw === false || strlen($raw) > 28 * 1024 * 1024) respond(['error' => 'payload_too_large'], 413);
            $payload = json_decode($raw, true);
            if (!is_array($payload) || array_is_list($payload)) respond(['error' => 'invalid_json_object'], 400);

            $version = $client->configuredVersion();
            if ($version === 'v2') $payload = ImageTo3DRequestValidator::validate($payload);

            // Prepare private storage before the billable create request when configured.
            $store = null;
            $storageDir = getenv('MESHY_STORAGE_DIR');
            if (is_string($storageDir) && $storageDir !== '') $store = new JsonTaskStore($storageDir);

            $upstream = $client->createTask('image-to-3d', $payload);
            $upstreamStatus = (int)($upstream['status'] ?? 502);
            if ($upstreamStatus < 200 || $upstreamStatus >= 300 || !is_array($upstream['body'] ?? null)) {
                respond(['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null], $upstreamStatus >= 400 && $upstreamStatus < 600 ? $upstreamStatus : 502);
            }

            $taskId = MeshyClient::taskIdFromCreateResponse($upstream['body'], 'image-to-3d', $version);
            $response = $version === 'v2'
                ? MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2')
                : ['task_id' => $taskId, 'source_version' => 'v1', 'raw' => $upstream['body']];

            $stored = false;
            if ($store !== null) {
                try {
                    $store->putTask($taskId, $version, $upstream['body']);
                    $stored = true;
                } catch (Throwable $storageError) {
                    // The task already exists upstream. Return its ID to prevent blind client retries.
                    respond(['task' => $response, 'storage_persisted' => false, 'warning' => 'task_created_but_storage_failed'], 202);
                }
            }
            respond(['task' => $response, 'storage_persisted' => $stored], 202);
        }

        if ($method !== 'GET') respond(['error' => 'method_not_allowed'], 405);
        // Task reads always use the unified v2 endpoint, even while creates default to v1.
        $client = new MeshyClient($apiKey, 'v2', $transport);
        if ($route === '/meshy/animations/library') {
            $query = [];
            foreach (['search', 'category', 'sub_category'] as $key) {
                if (isset($_GET[$key])) {
                    if (!is_string($_GET[$key])) respond(['error' => 'invalid_' . $key], 400);
                    $query[$key] = $_GET[$key];
                }
            }
            if (isset($_GET['action_ids'])) {
                $ids = $_GET['action_ids'];
                if (!is_string($ids) || !preg_match('/^\\d+(,\\d+){0,199}$/', $ids)) {
                    respond(['error' => 'invalid_action_ids'], 400);
                }
                $query['action_ids'] = $ids;
            }
            $upstream = $client->listAnimationLibrary($query);
            if (($upstream['status'] ?? 0) >= 200 && ($upstream['status'] ?? 0) < 300) {
                $body = is_array($upstream['body'] ?? null) ? $upstream['body'] : [];
            } else {
                $body = ['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null];
            }
        } elseif ($route === '/meshy/tasks') {
            $query = [];
            if (isset($_GET['type'])) {
                $type = (string)$_GET['type'];
                if (!preg_match('/^[a-z0-9-]{1,64}$/', $type)) respond(['error' => 'invalid_type'], 400);
                $query['type'] = $type;
            }
            foreach (['page_num' => [1, 255], 'page_size' => [1, 255]] as $key => [$min, $max]) {
                if (isset($_GET[$key])) {
                    $value = filter_var($_GET[$key], FILTER_VALIDATE_INT);
                    if ($value === false || $value < $min || $value > $max) respond(['error' => 'invalid_' . $key], 400);
                    $query[$key] = $value;
                }
            }
            if (isset($_GET['sort_by'])) {
                $sort = (string)$_GET['sort_by'];
                if (!in_array($sort, ['-created_at', '+created_at'], true)) respond(['error' => 'invalid_sort_by'], 400);
                $query['sort_by'] = $sort;
            }
            $upstream = $client->listTasks('tasks', $query);
            if (($upstream['status'] ?? 0) >= 200 && ($upstream['status'] ?? 0) < 300) {
                $body = is_array($upstream['body'] ?? null) ? MeshyTaskNormalizer::normalizeList($upstream['body'], 'v2') : ['data' => [], 'has_more' => false];
            } else {
                $body = ['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null];
            }
        } elseif (preg_match('#^/meshy/tasks/([A-Za-z0-9_-]{1,128})$#D', $route, $match)) {
            $upstream = $client->getTask('tasks', $match[1]);
            if (($upstream['status'] ?? 0) >= 200 && ($upstream['status'] ?? 0) < 300) {
                if (!is_array($upstream['body'] ?? null)) respond(['error' => 'invalid_meshy_response'], 502);
                $body = MeshyTaskNormalizer::normalizeTask($upstream['body'], 'v2');
            } else {
                $body = ['error' => 'meshy_upstream_error', 'details' => $upstream['body'] ?? null];
            }
        } else {
            respond(['error' => 'not_found'], 404);
        }
        $status = (int)($upstream['status'] ?? 502);
        if (isset($upstream['headers']['retry-after'])) header('Retry-After: ' . $upstream['headers']['retry-after']);
        respond($body, $status);
    } catch (InvalidArgumentException $e) {
        respond(['error' => 'invalid_meshy_request', 'message' => $e->getMessage()], 400);
    } catch (Throwable $e) {
        respond(['error' => 'meshy_unavailable'], 502);
    }
}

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
