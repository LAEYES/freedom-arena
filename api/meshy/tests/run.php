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

$validMultiImage = MultiImageTo3DRequestValidator::validate([
    'image_urls' => ['https://cdn.example.test/front.png', 'https://cdn.example.test/side.png'],
    'ai_model' => 'meshy-7.5',
    'geometry_resolution' => '2k',
    'should_texture' => true,
    'texture_model' => 'meshy-7',
    'texture_image_urls' => ['https://cdn.example.test/texture-front.png', 'https://cdn.example.test/texture-side.png'],
    'target_formats' => ['glb', 'fbx', '3mf'],
    'multi_view_thumbnails' => true,
]);
check(count($validMultiImage['image_urls']) === 2, 'valid v2 Multi-Image-to-3D request accepted');

$invalidMultiCases = [
    [],
    ['image_urls' => []],
    ['image_urls' => ['1', '2', '3', '4', '5']],
    ['image_urls' => ['front'], 'ai_model' => 'meshy-smart-topology-latest'],
    ['image_urls' => ['front'], 'should_texture' => true],
    ['image_urls' => ['front'], 'should_texture' => true, 'texture_model' => 'meshy-6-lite'],
    ['image_urls' => ['front'], 'should_texture' => true, 'texture_model' => 'meshy-7', 'texture_prompt' => 'stone', 'texture_image_url' => 'style.png'],
    ['image_urls' => ['front'], 'should_texture' => true, 'texture_model' => 'meshy-n1', 'texture_prompt' => 'stone'],
    ['image_urls' => ['front'], 'ai_model' => 'meshy-7.1', 'geometry_resolution' => '4k'],
    ['image_urls' => ['front'], 'ai_model' => 'meshy-7.1', 'add_low_poly' => true],
    ['image_urls' => ['front'], 'should_texture' => true, 'texture_model' => 'meshy-n1', 'enable_pbr' => true],
    ['image_urls' => ['front'], 'texture_image_urls' => []],
    ['image_urls' => ['front'], 'image_urls_removed' => true],
];
foreach ($invalidMultiCases as $index => $candidate) {
    $rejected = false;
    try { MultiImageTo3DRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Multi-Image-to-3D request rejected #' . $index);
}
check(
    MultiImageTo3DRequestValidator::validate([
        'image_urls' => ['front'],
        'should_texture' => false,
        'texture_model' => ['ignored'],
        'texture_resolution' => 'unsupported',
        'texture_image_urls' => [],
    ])['should_texture'] === false,
    'v2 ignores texture options when Multi-Image task is untextured'
);

$validRetexture = RetextureRequestValidator::validate([
    'input_task_id' => 'source_task',
    'texture_prompt' => 'weathered bronze with turquoise patina',
    'texture_model' => 'meshy-7',
    'uv_mode' => 'preserve',
    'texture_resolution' => '4k',
    'enable_pbr' => true,
    'target_formats' => ['glb', 'fbx'],
]);
check($validRetexture['texture_model'] === 'meshy-7', 'valid v2 Retexture request accepted');

$invalidRetextureCases = [
    ['texture_prompt' => 'bronze', 'texture_model' => 'meshy-7'],
    ['input_task_id' => 'source', 'model_url' => 'https://cdn.example.test/model.glb', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7'],
    ['input_task_id' => 'source', 'texture_model' => 'meshy-7'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_image_url' => 'style.png', 'texture_model' => 'meshy-7'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-n1'],
    ['input_task_id' => 'source', 'texture_image_url' => 'style.png', 'texture_model' => 'meshy-n1', 'enable_pbr' => true],
    ['input_task_id' => 'source', 'texture_image_url' => 'style.png', 'texture_model' => 'meshy-n1', 'texture_resolution' => '4k'],
    ['input_task_id' => 'source', 'multiview_image_urls' => ['front'], 'texture_model' => 'meshy-6-lite'],
    ['input_task_id' => 'source', 'multiview_image_urls' => ['1', '2', '3', '4', '5'], 'texture_model' => 'meshy-7'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7', 'text_style_prompt' => 'legacy'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7', 'enable_original_uv' => true],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7', 'hd_texture' => true],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7', 'uv_mode' => 'keep'],
    ['input_task_id' => 'source', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-n1', 'remove_lighting' => false],
];
foreach ($invalidRetextureCases as $index => $candidate) {
    $rejected = false;
    try { RetextureRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Retexture request rejected #' . $index);
}
check(
    RetextureRequestValidator::validate([
        'model_url' => 'https://cdn.example.test/model.glb',
        'multiview_image_urls' => ['front.png', 'side.png'],
        'texture_model' => 'meshy-n1',
    ])['texture_model'] === 'meshy-n1',
    'Retexture N1 multi-view image input accepted'
);

$validRigging = RiggingRequestValidator::validate([
    'input_task_id' => 'succeeded_character_task',
    'animation_type' => 'biped',
    'height_meters' => 1.8,
    'skeleton_template' => 'mixamo',
    'include_fingers' => true,
]);
check($validRigging['skeleton_template'] === 'mixamo', 'valid v2 biped Rigging request accepted');
check(
    RiggingRequestValidator::validate([
        'model_url' => 'https://cdn.example.test/creature.glb',
        'animation_type' => 'quadruped',
        'height_meters' => 0,
    ])['animation_type'] === 'quadruped',
    'valid v2 quadruped Rigging request accepted'
);
$invalidRiggingCases = [
    [],
    ['input_task_id' => 'task', 'model_url' => 'https://cdn.example.test/model.glb'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'height_meters' => -1],
    ['model_url' => 'https://cdn.example.test/model.glb', 'height_meters' => '1.7'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'animation_type' => 'bird'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'animation_type' => 'quadruped', 'skeleton_template' => 'mixamo'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'animation_type' => 'quadruped', 'include_fingers' => true],
    ['model_url' => 'https://cdn.example.test/model.glb', 'skeleton_template' => 'unknown'],
    ['model_url' => 'https://cdn.example.test/model.obj'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'texture_image_url' => 'legacy.png'],
    ['model_url' => 'https://cdn.example.test/model.glb', 'include_fingers' => 'true'],
];
foreach ($invalidRiggingCases as $index => $candidate) {
    $rejected = false;
    try { RiggingRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Rigging request rejected #' . $index);
}
$validAnimation = AnimationRequestValidator::validate([
    'rig_task_id' => 'succeeded_rig_task',
    'action_ids' => [0, 28, 92],
    'post_process' => ['operation_type' => 'change_fps', 'fps' => 60],
]);
check(count($validAnimation['action_ids']) === 3, 'valid v2 Animation action_ids request accepted');
check(
    AnimationRequestValidator::validate([
        'rig_task_id' => 'succeeded_rig_task',
        'action_id' => 0,
    ])['action_id'] === 0,
    'animation action_id zero accepted'
);
$invalidAnimationCases = [
    [],
    ['rig_task_id' => 'rig'],
    ['rig_task_id' => 'rig', 'action_id' => 1, 'motion_task_id' => 'motion'],
    ['rig_task_id' => 'rig', 'action_ids' => []],
    ['rig_task_id' => 'rig', 'action_ids' => [1, 2, 1]],
    ['rig_task_id' => 'rig', 'action_ids' => [1, -2]],
    ['rig_task_id' => 'rig', 'action_ids' => array_fill(0, 11, 1)],
    ['rig_task_id' => 'rig', 'action_id' => '92'],
    ['rig_task_id' => 'rig', 'motion_task_id' => ''],
    ['rig_task_id' => 'rig', 'action_id' => 92, 'post_process' => ['operation_type' => 'unknown']],
    ['rig_task_id' => 'rig', 'action_id' => 92, 'post_process' => ['operation_type' => 'change_fps', 'fps' => 48]],
    ['rig_task_id' => 'rig', 'action_id' => 92, 'post_process' => ['operation_type' => 'fbx2usdz', 'fps' => 30]],
    ['rig_task_id' => 'rig', 'action_id' => 92, 'old_param' => true],
];
foreach ($invalidAnimationCases as $index => $candidate) {
    $rejected = false;
    try { AnimationRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Animation request rejected #' . $index);
}
$validRemesh = ModelTransformRequestValidator::validate('remesh', [
    'input_task_id' => 'source_task',
    'topology' => 'triangle',
    'target_polycount' => 10000,
    'decimation_mode' => 'standard',
    'target_formats' => ['glb', 'fbx'],
]);
check($validRemesh['target_polycount'] === 10000, 'documented v2 Remesh fields accepted');
$validResize = ModelTransformRequestValidator::validate('resize', [
    'input_task_id' => 'remesh_task',
    'resize_height' => 1.8,
    'origin_at' => 'bottom',
]);
check($validResize['resize_height'] === 1.8, 'v2 Resize accepts size and origin fields');
check(
    ModelTransformRequestValidator::validate('resize', [
        'model_url' => 'https://cdn.example.test/model.glb',
        'origin_at' => 'bottom',
    ])['origin_at'] === 'bottom',
    'v2 Resize accepts origin-only operation'
);
$validConvert = ModelTransformRequestValidator::validate('convert', [
    'input_task_id' => 'resize_task',
    'target_formats' => ['glb', 'fbx', 'stl'],
]);
check(count($validConvert['target_formats']) === 3, 'v2 Convert requires and accepts target_formats');
$invalidTransformCases = [
    ['remesh', ['input_task_id' => 'source', 'resize_height' => 1.8]],
    ['remesh', ['input_task_id' => 'source', 'origin_at' => null]],
    ['remesh', ['input_task_id' => 'source', 'convert_format_only' => true]],
    ['remesh', ['input_task_id' => 'source', 'alpha_thumbnail' => true]],
    ['remesh', ['input_task_id' => 'source', 'unknown_parameter' => true]],
    ['resize', ['input_task_id' => 'source']],
    ['resize', ['input_task_id' => 'source', 'unknown_parameter' => true]],
    ['convert', ['input_task_id' => 'source']],
    ['convert', ['input_task_id' => 'source', 'target_formats' => []]],
    ['convert', ['input_task_id' => 'source', 'target_formats' => ['glb', 42]]],
    ['convert', ['input_task_id' => 'source', 'model_url' => 'https://cdn.example.test/model.glb', 'target_formats' => ['glb']]],
];
foreach ($invalidTransformCases as $index => [$endpoint, $candidate]) {
    $rejected = false;
    try { ModelTransformRequestValidator::validate($endpoint, $candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 model transformation request rejected #' . $index);
}

$validTextToImage = TextToImageRequestValidator::validate([
    'ai_model' => 'nano-banana-2-1',
    'prompt' => 'A full-body stylized fantasy hero, neutral pose',
    'background' => 'transparent',
]);
check($validTextToImage['ai_model'] === 'nano-banana-2-1', 'valid v2 Text-to-Image request accepted');
check(
    TextToImageRequestValidator::validate([
        'ai_model' => 'gpt-image-2',
        'prompt' => 'A fantasy landscape',
        'aspect_ratio' => '3:2',
    ])['aspect_ratio'] === '3:2',
    'GPT Image model accepts 3:2 aspect ratio'
);
check(
    TextToImageRequestValidator::validate([
        'ai_model' => 'nano-banana-2',
        'prompt' => 'A standing character',
        'pose_mode' => 'a-pose',
    ])['pose_mode'] === 'a-pose',
    'documented character pose accepted'
);
$invalidTextToImageCases = [
    [],
    ['ai_model' => 'nano-banana', 'prompt' => ''],
    ['ai_model' => 'unsupported-model', 'prompt' => 'A character'],
    ['ai_model' => 'nano-banana-2', 'prompt' => 'A character', 'aspect_ratio' => '2:3'],
    ['ai_model' => 'gpt-image-2', 'prompt' => 'A scene', 'aspect_ratio' => '5:4'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'generate_multi_view' => true, 'aspect_ratio' => '1:1'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'generate_multi_view' => true, 'background' => 'opaque'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'background' => 'remove'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'remove_background' => true],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'generate_multi_view' => 'true'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'pose_mode' => 'upright'],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'background' => null],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'aspect_ratio' => null],
    ['ai_model' => 'nano-banana', 'prompt' => 'A character', 'pose_mode' => null],
];
foreach ($invalidTextToImageCases as $index => $candidate) {
    $rejected = false;
    try { TextToImageRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid v2 Text-to-Image request rejected #' . $index);
}

$validTextMotion = TextToMotionRequestValidator::validate([
    'prompt' => 'A fantasy warrior performs a controlled sword slash and returns to guard',
    'duration' => 3.5,
]);
check($validTextMotion['mode'] === 'swift', 'Text-to-Motion defaults to EU-compatible swift mode');
check($validTextMotion['duration'] === 3.5, 'Text-to-Motion accepts half-second duration increments');
$invalidTextMotionCases = [
    [],
    ['prompt' => '', 'duration' => 3],
    ['prompt' => str_repeat('x', 401), 'duration' => 3],
    ['prompt' => 'Walk', 'duration' => 1.5],
    ['prompt' => 'Walk', 'duration' => 3.2],
    ['prompt' => 'Walk', 'duration' => 10.5],
    ['prompt' => 'Walk', 'duration' => 3, 'mode' => 'prime'],
    ['prompt' => 'Walk', 'duration' => 3, 'mode' => null],
    ['prompt' => 'Walk', 'duration' => 3, 'unknown' => true],
];
foreach ($invalidTextMotionCases as $index => $candidate) {
    $rejected = false;
    try { TextToMotionRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid Text-to-Motion request rejected #' . $index);
}

$validVideoMotion = VideoToMotionRequestValidator::validate([
    'video_url' => 'https://cdn.example.test/motion.mp4',
]);
check($validVideoMotion['video_url'] === 'https://cdn.example.test/motion.mp4', 'public HTTPS Video-to-Motion URL accepted');
$validVideoDataUri = VideoToMotionRequestValidator::validate([
    'video_url' => 'data:video/mp4;base64,AAAA',
]);
check(str_starts_with($validVideoDataUri['video_url'], 'data:video/mp4;'), 'small base64 video data URI accepted');
$invalidVideoMotionCases = [
    [],
    ['video_url' => ''],
    ['video_url' => 'file:///etc/passwd'],
    ['video_url' => 'http://127.0.0.1/private.mp4'],
    ['video_url' => 'https://user:pass@example.test/video.mp4'],
    ['video_url' => 'data:application/pdf;base64,AAAA'],
    ['video_url' => 'data:video/mp4;base64,not base64!'],
    ['video_url' => 'https://cdn.example.test/video.mp4', 'prompt' => 'unknown'],
];
foreach ($invalidVideoMotionCases as $index => $candidate) {
    $rejected = false;
    try { VideoToMotionRequestValidator::validate($candidate); }
    catch (InvalidArgumentException) { $rejected = true; }
    check($rejected, 'invalid Video-to-Motion request rejected #' . $index);
}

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
$v1->createTask('multi-image-to-3d', ['image_urls' => ['https://example.test/front.png']]);
check(str_contains($requests[5]['url'], '/openapi/v1/multi-image-to-3d'), 'v1 Multi-Image-to-3D create route');
$v2->createTask('multi-image-to-3d', ['image_urls' => ['https://example.test/front.png']]);
check(str_contains($requests[6]['url'], '/openapi/v2/multi-image-to-3d'), 'v2 Multi-Image-to-3D create route');
$v1->createTask('retexture', ['model_url' => 'https://example.test/model.glb', 'text_style_prompt' => 'legacy']);
check(str_contains($requests[7]['url'], '/openapi/v1/retexture'), 'v1 Retexture create route');
$v2->createTask('retexture', ['model_url' => 'https://example.test/model.glb', 'texture_prompt' => 'bronze', 'texture_model' => 'meshy-7']);
check(str_contains($requests[8]['url'], '/openapi/v2/retexture'), 'v2 Retexture create route');
$v1->createTask('rigging', ['model_url' => 'https://example.test/model.glb']);
check(str_contains($requests[9]['url'], '/openapi/v1/rigging'), 'v1 Rigging create route');
$v2->createTask('rigging', ['model_url' => 'https://example.test/model.glb']);
check(str_contains($requests[10]['url'], '/openapi/v2/rigging'), 'v2 Rigging create route');
$v1->createTask('animations', ['rig_task_id' => 'rig', 'action_id' => 1]);
check(str_contains($requests[11]['url'], '/openapi/v1/animations'), 'v1 Animation create route');
$v2->createTask('animations', ['rig_task_id' => 'rig', 'action_id' => 1]);
check(str_contains($requests[12]['url'], '/openapi/v2/animations'), 'v2 Animation create route');
$v2->listAnimationLibrary(['search' => 'walk', 'action_ids' => '1,2']);
check(str_contains($requests[13]['url'], '/openapi/v2/animations/library'), 'v2 animation library read route');
parse_str((string)parse_url($requests[13]['url'], PHP_URL_QUERY), $libraryQuery);
check(($libraryQuery['search'] ?? null) === 'walk' && ($libraryQuery['action_ids'] ?? null) === '1,2', 'animation library filters encoded correctly');
$v1->createTask('remesh', ['input_task_id' => 'source']);
check(str_contains($requests[14]['url'], '/openapi/v1/remesh'), 'v1 Remesh create route');
$v2->createTask('remesh', ['input_task_id' => 'source', 'topology' => 'triangle']);
check(str_contains($requests[15]['url'], '/openapi/v2/remesh'), 'v2 Remesh create route');
$v1->createTask('resize', ['input_task_id' => 'source', 'resize_height' => 1.8]);
check(str_contains($requests[16]['url'], '/openapi/v1/resize'), 'v1 Resize create route');
$v2->createTask('resize', ['input_task_id' => 'source', 'origin_at' => 'bottom']);
check(str_contains($requests[17]['url'], '/openapi/v2/resize'), 'v2 Resize create route');
$v1->createTask('convert', ['input_task_id' => 'source', 'target_formats' => ['glb']]);
check(str_contains($requests[18]['url'], '/openapi/v1/convert'), 'v1 Convert create route');
$v2->createTask('convert', ['input_task_id' => 'source', 'target_formats' => ['glb']]);
check(str_contains($requests[19]['url'], '/openapi/v2/convert'), 'v2 Convert create route');
$v1->createTask('text-to-image', ['ai_model' => 'nano-banana', 'prompt' => 'legacy image', 'remove_background' => true]);
check(str_contains($requests[20]['url'], '/openapi/v1/text-to-image'), 'v1 Text-to-Image create route');
$v2->createTask('text-to-image', ['ai_model' => 'nano-banana-2-1', 'prompt' => 'transparent image']);
check(str_contains($requests[21]['url'], '/openapi/v2/text-to-image'), 'v2 Text-to-Image create route');
$v1->createTask('text-to-motion', TextToMotionRequestValidator::validate(['prompt' => 'A character walks forward', 'duration' => 4]));
check(str_contains($requests[22]['url'], '/openapi/v1/text-to-motion'), 'v1 Text-to-Motion create route');
$v2->createTask('text-to-motion', TextToMotionRequestValidator::validate(['prompt' => 'A character walks forward', 'duration' => 4]));
check(str_contains($requests[23]['url'], '/openapi/v2/text-to-motion'), 'v2 Text-to-Motion create route');
$v1->createTask('video-to-motion', VideoToMotionRequestValidator::validate(['video_url' => 'https://cdn.example.test/clip.mp4']));
check(str_contains($requests[24]['url'], '/openapi/v1/video-to-motion'), 'v1 Video-to-Motion create route');
$v2->createTask('video-to-motion', VideoToMotionRequestValidator::validate(['video_url' => 'https://cdn.example.test/clip.mp4']));
check(str_contains($requests[25]['url'], '/openapi/v2/video-to-motion'), 'v2 Video-to-Motion create route');








check(MeshyClient::taskIdFromCreateResponse(['result' => 'legacy-id'], 'image-to-3d', 'v1') === 'legacy-id', 'v1 create ID extraction');
check(MeshyClient::taskIdFromCreateResponse(['id' => 'new-id'], 'image-to-3d', 'v2') === 'new-id', 'v2 create ID extraction');
check(MeshyClient::taskIdFromCreateResponse(['result' => 'text-motion-v1'], 'text-to-motion', 'v1') === 'text-motion-v1', 'v1 Text-to-Motion create ID extraction');
check(MeshyClient::taskIdFromCreateResponse(['id' => 'video-motion-v2'], 'video-to-motion', 'v2') === 'video-motion-v2', 'v2 Video-to-Motion create ID extraction');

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

echo "PASS: Meshy bootstrap, HTTPS transport guard, admin auth gate, Image-to-3D, Multi-Image-to-3D, Text-to-Image, Text-to-Motion, Video-to-Motion, Retexture, Rigging, Animation and model transformation validation, v1/v2 routes and animation library query, normalization, webhook versioning, JSON persistence\n";
