<?php
declare(strict_types=1);

/** Strict allowlist and compatibility checks for Meshy v2 Retexture. */
final class RetextureRequestValidator
{
    private const ALLOWED = [
        'input_task_id', 'model_url', 'multiview_image_urls',
        'texture_model', 'uv_mode', 'enable_pbr', 'texture_resolution',
        'texture_prompt', 'texture_image_url', 'remove_lighting',
        'target_formats', 'alpha_thumbnail', 'thumbnail_resolution',
    ];

    public static function validate(array $payload): array
    {
        $unknown = array_values(array_diff(array_keys($payload), self::ALLOWED));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Retexture parameter(s): ' . implode(', ', $unknown));
        }

        $hasTask = isset($payload['input_task_id']) && is_string($payload['input_task_id']) && $payload['input_task_id'] !== '';
        $hasModel = isset($payload['model_url']) && is_string($payload['model_url']) && $payload['model_url'] !== '';
        if ($hasTask === $hasModel) {
            throw new InvalidArgumentException('Send exactly one of input_task_id or model_url.');
        }
        if ((array_key_exists('input_task_id', $payload) && (!$hasTask || $hasModel))
            || (array_key_exists('model_url', $payload) && (!$hasModel || $hasTask))) {
            throw new InvalidArgumentException('input_task_id and model_url must be non-empty, and only one may be sent.');
        }

        foreach (['input_task_id', 'model_url', 'texture_model', 'uv_mode', 'texture_prompt', 'texture_image_url'] as $key) {
            if (array_key_exists($key, $payload) && !is_string($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a string.');
            }
        }
        foreach (['enable_pbr', 'remove_lighting', 'alpha_thumbnail'] as $key) {
            if (array_key_exists($key, $payload) && !is_bool($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a boolean.');
            }
        }

        if (!isset($payload['texture_model']) || !in_array($payload['texture_model'], ['meshy-7', 'meshy-n1', 'meshy-6-lite'], true)) {
            throw new InvalidArgumentException('texture_model is required and must be meshy-7, meshy-n1, or meshy-6-lite.');
        }
        if (array_key_exists('uv_mode', $payload) && !in_array($payload['uv_mode'], ['auto', 'preserve', 'regenerate'], true)) {
            throw new InvalidArgumentException('uv_mode must be auto, preserve, or regenerate.');
        }
        if (array_key_exists('texture_resolution', $payload) && !in_array($payload['texture_resolution'], ['2k', '4k', '8k'], true)) {
            throw new InvalidArgumentException('texture_resolution must be 2k, 4k, or 8k.');
        }
        if (isset($payload['texture_prompt']) && $payload['texture_prompt'] === '') {
            throw new InvalidArgumentException('texture_prompt must not be empty.');
        }
        if (isset($payload['texture_image_url']) && $payload['texture_image_url'] === '') {
            throw new InvalidArgumentException('texture_image_url must not be empty.');
        }
        if (isset($payload['texture_prompt']) && strlen($payload['texture_prompt']) > 800) {
            throw new InvalidArgumentException('texture_prompt must not exceed 800 characters.');
        }

        $styleInputs = array_filter(
            ['texture_prompt', 'texture_image_url', 'multiview_image_urls'],
            static fn(string $key): bool => array_key_exists($key, $payload)
        );
        if (count($styleInputs) !== 1) {
            throw new InvalidArgumentException('Send exactly one of texture_prompt, texture_image_url, or multiview_image_urls.');
        }
        if (array_key_exists('multiview_image_urls', $payload)) {
            $images = $payload['multiview_image_urls'];
            if (!is_array($images) || !array_is_list($images) || count($images) < 1 || count($images) > 4) {
                throw new InvalidArgumentException('multiview_image_urls must contain one to four images.');
            }
            foreach ($images as $url) {
                if (!is_string($url) || $url === '') {
                    throw new InvalidArgumentException('Every multiview_image_urls item must be a non-empty string.');
                }
            }
            if (!in_array($payload['texture_model'], ['meshy-7', 'meshy-n1'], true)) {
                throw new InvalidArgumentException('multiview_image_urls requires texture_model meshy-7 or meshy-n1.');
            }
        }

        $model = $payload['texture_model'];
        $resolution = $payload['texture_resolution'] ?? '2k';
        if (in_array($resolution, ['4k', '8k'], true) && $model !== 'meshy-7') {
            throw new InvalidArgumentException('4k and 8k textures require texture_model meshy-7.');
        }
        if ($model === 'meshy-n1') {
            if (($payload['enable_pbr'] ?? false) === true || isset($payload['texture_prompt'])) {
                throw new InvalidArgumentException('meshy-n1 supports reference images only and does not support enable_pbr.');
            }
            if (isset($payload['remove_lighting'])) {
                throw new InvalidArgumentException('remove_lighting is not supported with meshy-n1.');
            }
        }
        if ($model === 'meshy-6-lite' && isset($payload['remove_lighting'])) {
            throw new InvalidArgumentException('remove_lighting is not supported with meshy-6-lite.');
        }
        if (array_key_exists('target_formats', $payload)) {
            if (!is_array($payload['target_formats']) || !array_is_list($payload['target_formats']) || $payload['target_formats'] === []) {
                throw new InvalidArgumentException('target_formats must be a non-empty array.');
            }
            foreach ($payload['target_formats'] as $format) {
                if (!is_string($format) || !in_array($format, ['glb', 'obj', 'fbx', 'stl', 'usdz', '3mf'], true)) {
                    throw new InvalidArgumentException('Invalid target_formats entry.');
                }
            }
        }
        if (isset($payload['thumbnail_resolution']) && !in_array($payload['thumbnail_resolution'], [512, 1024], true)) {
            throw new InvalidArgumentException('thumbnail_resolution must be 512 or 1024.');
        }
        if (array_key_exists('thumbnail_resolution', $payload) && !is_int($payload['thumbnail_resolution'])) {
            throw new InvalidArgumentException('thumbnail_resolution must be an integer.');
        }

        return $payload;
    }
}
