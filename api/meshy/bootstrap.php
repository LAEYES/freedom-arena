<?php
declare(strict_types=1);

/**
 * Loads the isolated Meshy integration primitives.
 * This file performs no network, filesystem, or database operation.
 */
require_once __DIR__ . '/AdminAuth.php';
require_once __DIR__ . '/ImageTo3DRequestValidator.php';
require_once __DIR__ . '/JsonTaskStore.php';
require_once __DIR__ . '/MeshyClient.php';
require_once __DIR__ . '/MultiImageTo3DRequestValidator.php';
require_once __DIR__ . '/RetextureRequestValidator.php';
require_once __DIR__ . '/RiggingRequestValidator.php';
require_once __DIR__ . '/AnimationRequestValidator.php';
require_once __DIR__ . '/ModelTransformRequestValidator.php';
require_once __DIR__ . '/TextToImageRequestValidator.php';
require_once __DIR__ . '/TextToMotionRequestValidator.php';
require_once __DIR__ . '/VideoToMotionRequestValidator.php';
require_once __DIR__ . '/MeshyCurlTransport.php';
require_once __DIR__ . '/MeshyTaskNormalizer.php';
