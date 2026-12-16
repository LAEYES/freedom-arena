<?php
declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';

function check(bool $condition, string $message): void
{
    if (!$condition) throw new RuntimeException('FAIL: ' . $message);
}

$transportGuard = new MeshyCurlTransport();
$transportRejected = false;
try { $transportGuard('GET', 'http://api.meshy.ai/openapi/v2/tasks', [], null); }
catch (InvalidArgumentException) { $transportRejected = true; }
check($transportRejected, 'transport rejects non-HTTPS URLs before network access');
$hostRejected = false;
try { $transportGuard('GET', 'https://example.test/openapi/v2/tasks', [], null); }
catch (InvalidArgumentException) { $hostRejected = true; }
check($hostRejected, 'transport rejects non-Meshy hosts before network access');

$validImageRequest = ImageTo3DRequestValidator::validate([
    'image_url' => 'https://cdn.example.test/asset.png',
    'ai_model' => 'meshy-7.5',
    'should_texture' => true,
    'texture_model' => 'meshy-7',
    'target_formats' => ['glb', 'fbx'],
    'image_enhancement' => true,
    'remove_lighting' => true,
    'moderation' => false,
]);
check($validImageRequest['ai_model'] === 'meshy-7.5', 'valid v2 Image-to-3D request accepted');

$invalidImageCases = [
    ['image_url' => 'https://cdn.example.test/a.png', 'model_type' => 'standard'],
    ['image_url' => 'https://cdn.example.test/a.png', 'hd_texture' => true],
    ['image_url' => 'https://cdn.example.test/a.png', 'alpha_thumbnail' => true],
    ['image_url' => 'https://cdn.example.test/a.png', 'should_texture' => true],
    ['image_url' => 'https://cdn.example.test/a.png', 'should_texture' => true, 'texture_model' => 'meshy-7', 'texture_prompt' => 'stone', 'texture_image_url' => 'https://cdn.example.test/style.png'],
    ['image_url' => 'https://cdn.example.test/a.png', 'auto_polycount' => true, 'target_polycount' => 1000],
    ['image_url' => 'https://cdn.example.test/a.png', 'thumbnail_resolution' => 768],
    ['image_url' => 'https://cdn.example.test/a.png', 'target_formats' => []],
    ['image_url' => 'https://cdn.example.test/a.png', 'ai_model' => 'unknown-model'],
    ['image_url' => 'https://cdn.example.test/a.png', 'pose_mode' => 'upright'],
    ['image_url' => 'https://cdn.example.test/a.png', 'should_texture' => true, 'texture_model' => 'meshy-n1', 'texture_prompt' => 'stone'],
    ['image_url' => 'https://cdn.example.test/a.png', 'should_texture' => true, 'texture_model' => 'meshy-n1', 'texture_resolution' => '4k'],
    ['image_url' => 'https://cdn.example.test/a.png', 'ai_model' => 'meshy-6', 'add_low_poly' => true],
];
foreach ($invalidImageCases as $index => $candidate) {
    $rejected = false;
    try { ImageTo3DRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Image-to-3D request rejected #' . $index);
}
check(
    ImageTo3DRequestValidator::validate(['input_task_id' => 'source_task', 'should_texture' => false])['input_task_id'] === 'source_task',
    'input_task_id with untextured output accepted'
);
check(
    ImageTo3DRequestValidator::validate(['image_url' => 'https://cdn.example.test/a.png', 'should_texture' => false, 'enable_pbr' => true, 'texture_model' => 'meshy-n1', 'texture_prompt' => 'ignored when untextured', 'texture_resolution' => '4k'])['enable_pbr'] === true,
    'v2 ignores texture options when should_texture is false'
);

$validAdminToken = str_repeat('a', 48);
check(!MeshyAdminAuth::isAuthorized(null, $validAdminToken), 'missing admin token rejected');
check(!MeshyAdminAuth::isAuthorized($validAdminToken, null), 'missing server secret rejected');
check(!MeshyAdminAuth::isAuthorized('wrong-token', $validAdminToken), 'incorrect admin token rejected');
check(!MeshyAdminAuth::isAuthorized('short', 'short'), 'weak configured admin secret rejected');
check(MeshyAdminAuth::isAuthorized($validAdminToken, $validAdminToken), 'valid admin token accepted');

$requests = [];
$transport = static function (string $method, string $url, array $headers, ?string $body) use (&$requests): array {
    $requests[] = compact('method', 'url', 'headers', 'body');
    return ['status' => 200, 'headers' => ['content-type' => 'application/json'], 'body' => ['ok' => true]];
};

$v1 = new MeshyClient('test-key', 'v1', $transport, 'https://mesh.test');
$v1->createTask('image-to-3d', ['image_url' => 'https://example.test/a.png']);
check(str_contains($requests[0]['url'], '/openapi/v1/image-to-3d'), 'v1 default create route');
check($v1->configuredVersion() === 'v1', 'v1 remains default');

$v2 = new MeshyClient('test-key', 'v2', $transport, 'https://mesh.test');
$v2->createTask('image-to-3d', ['image_url' => 'https://example.test/a.png', 'should_texture' => false]);
check(str_contains($requests[1]['url'], '/openapi/v2/image-to-3d'), 'v2 Image-to-3D create route');
$v2->getTask('image-to-3d', 'task_123');
check(str_contains($requests[2]['url'], '/openapi/v2/tasks/task_123'), 'v2 unified task read route');

$v1->createTask('text-to-3d', ['prompt' => 'fixture']);
check(str_contains($requests[3]['url'], '/openapi/v2/text-to-3d'), 'text-to-3d create remains v2');
$v2->createTask('task', ['prompt' => 'fixture'], true);
check(str_contains($requests[4]['url'], '/openapi/v1/task'), 'Creative Lab remains v1');

check(MeshyClient::taskIdFromCreateResponse(['result' => 'legacy-id'], 'image-to-3d', 'v1') === 'legacy-id', 'v1 create ID extraction');
check(MeshyClient::taskIdFromCreateResponse(['id' => 'new-id'], 'image-to-3d', 'v2') === 'new-id', 'v2 create ID extraction');

$v1Task = MeshyTaskNormalizer::normalizeTask(['id'=>'old','model_url'=>'https://cdn.test/model.glb'], 'v1');
check($v1Task['output']['model_urls']['glb'] === 'https://cdn.test/model.glb', 'v1 output normalization');
check($v1Task['raw']['id'] === 'old', 'raw v1 payload preserved');
$v2Task = MeshyTaskNormalizer::normalizeTask(['id'=>'new','status'=>'SUCCEEDED','output'=>[]], 'v2');
check($v2Task['source_version'] === 'v2' && $v2Task['raw']['id'] === 'new', 'v2 task normalization');
$list = MeshyTaskNormalizer::normalizeList(['data'=>[['id'=>'one']], 'has_more'=>true], 'v2');
check(count($list['data']) === 1 && $list['has_more'] === true, 'v2 list pagination preserved');
check(MeshyTaskNormalizer::webhookVersion([], false) === 'v1', 'legacy webhook defaults to v1');
check(MeshyTaskNormalizer::webhookVersion(['Meshy-Webhook-Version'=>'v2']) === 'v2', 'webhook version header recognized');

$dir = sys_get_temp_dir() . '/meshy-test-' . bin2hex(random_bytes(5));
try {
    $store = new JsonTaskStore($dir);
    $store->putTask('task_1', 'v2', ['id'=>'task_1']);
    check(($store->getTask('task_1')['api_version'] ?? null) === 'v2', 'task stored with API version');
    $store->appendWebhookEvent('event_1', 'v1', ['id'=>'event_1']);
    check(is_file($dir . '/events/event_1.json'), 'webhook event persisted');
    $duplicateRejected = false;
    try { $store->appendWebhookEvent('event_1', 'v1', ['id'=>'event_1']); }
    catch (RuntimeException) { $duplicateRejected = true; }
    check($duplicateRejected, 'duplicate webhook event rejected');
} finally {
    foreach (glob($dir . '/{tasks,events}/*', GLOB_BRACE) ?: [] as $file) @unlink($file);
    foreach (glob($dir . '/{tasks,events}/*', GLOB_BRACE) ?: [] as $file) @unlink($file);
    foreach (['tasks','events'] as $sub) {
        foreach (glob($dir . '/' . $sub . '/*') ?: [] as $file) @unlink($file);
        @rmdir($dir . '/' . $sub);
    }
    @rmdir($dir);
}

echo "PASS: Meshy bootstrap, HTTPS transport guard, admin auth gate, Image-to-3D v2 validation (including ignored texture flags), v1/v2 routes, normalization, webhook versioning, JSON persistence\n";
