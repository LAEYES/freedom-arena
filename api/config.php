<?php
declare(strict_types=1);

// Hostinger environment variables. Never commit production credentials.
function app_config(): array {
    $required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'APP_ORIGIN'];
    $local = is_file(__DIR__ . '/config.local.php') ? require __DIR__ . '/config.local.php' : [];
    if (!is_array($local)) $local = [];
    $config = [];
    foreach ($required as $key) {
        $value = getenv($key);
        if (($value === false || $value === '') && isset($local[$key]) && is_string($local[$key])) {
            $value = $local[$key];
        }
        if ($value === false || $value === '') {
            http_response_code(503);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'server_not_configured', 'missing' => $key]);
            exit;
        }
        $config[$key] = $value;
    }
    return $config;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $c = app_config();
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $c['DB_HOST'], $c['DB_NAME']);
    $pdo = new PDO($dsn, $c['DB_USER'], $c['DB_PASSWORD'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}
