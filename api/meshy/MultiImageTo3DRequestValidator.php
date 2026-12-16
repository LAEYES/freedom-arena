<?php
declare(strict_types=1);

/** Strict allowlist and compatibility checks for Meshy v2 Multi-Image-to-3D. */
final class MultiImageTo3DRequestValidator
{
    private const ALLOWED = [
        'image_urls', 'input_task_id', 'ai_model', 'geometry_resolution',
        'should_texture', 'texture_model', 'enable_pbr', 'texture_resolution',
        'texture_prompt', 'texture_image_url', 'texture_image_urls',
        'target_formats', 'should_remesh', 'topology', 'target_polycount',
        'decimation_mode', 'save_pre_remeshed_model', 'pose_mode',
        'image_enhancement', 'remove_lighting', 'moderation', 'auto_size',
        'origin_at', 'multi_view_thumbnails', 'thumbnail_resolution',
        'add_low_poly', 'low_poly_detail', 'low_poly_target_formats',
    ];

    public static function validate(array $payload): array
    {
        $unknown = array_values(array_diff(array_keys($payload), self::ALLOWED));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Multi-Image-to-3D parameter(s): ' . implode(', ', $unknown));
        }
        $texturing = ($payload['should_texture'] ?? true) === true;

        $hasImages = isset($payload['image_urls']);
        $hasTask = isset($payload['input_task_id']) && is_string($payload['input_task_id']) && $payload['input_task_id'] !== '';
        if (!$hasImages && !$hasTask) {
            throw new InvalidArgumentException('Either image_urls or input_task_id is required.');
        }
        if ($hasImages) {
            if (!is_array($payload['image_urls']) || !array_is_list($payload['image_urls'])
                || count($payload['image_urls']) < 1 || count($payload['image_urls']) > 4) {
                throw new InvalidArgumentException('image_urls must contain one to four images.');
            }
            foreach ($payload['image_urls'] as $url) {
                if (!is_string($url) || $url === '') {
                    throw new InvalidArgumentException('Every image_urls item must be a non-empty string.');
                }
            }
        }

        foreach ([
            'should_texture', 'enable_pbr', 'should_remesh', 'save_pre_remeshed_model',
            'image_enhancement', 'remove_lighting', 'moderation', 'auto_size',
            'multi_view_thumbnails', 'add_low_poly',
        ] as $key) {
            if (array_key_exists($key, $payload) && !is_bool($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a boolean.');
            }
        }
        foreach ([
            'input_task_id', 'ai_model', 'geometry_resolution',
            'topology', 'pose_mode',
            'origin_at', 'low_poly_detail',
        ] as $key) {
            if (array_key_exists($key, $payload) && !is_string($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a string.');
            }
        }
        if (isset($payload['input_task_id']) && $payload['input_task_id'] === '') {
            throw new InvalidArgumentException('input_task_id must not be empty.');
        }

        if (($payload['should_texture'] ?? true) === true) {
        foreach (['texture_image_urls'] as $key) {
            if (array_key_exists($key, $payload)) {
                if (!is_array($payload[$key]) || !array_is_list($payload[$key])
                    || count($payload[$key]) < 1 || count($payload[$key]) > 4) {
                    throw new InvalidArgumentException($key . ' must contain one to four images.');
                }
                foreach ($payload[$key] as $url) {
                    if (!is_string($url) || $url === '') {
                        throw new InvalidArgumentException('Every ' . $key . ' item must be a non-empty string.');
                    }
                }
            }
        }
        }
        if ($texturing) {
            foreach (['texture_model', 'texture_prompt', 'texture_image_url'] as $key) {
                if (array_key_exists($key, $payload) && !is_string($payload[$key])) {
                    throw new InvalidArgumentException($key . ' must be a string.');
                }
            }
        }
        if (($payload['should_texture'] ?? true) === true && isset($payload['texture_prompt']) && strlen($payload['texture_prompt']) > 800) {
            throw new InvalidArgumentException('texture_prompt must not exceed 800 characters.');
        }

        $aiModel = $payload['ai_model'] ?? 'latest';
        if (!in_array($aiModel, ['latest', 'meshy-standard-latest', 'meshy-7.5', 'meshy-7.1', 'meshy-7', 'meshy-6', 'meshy-6-lite'], true)) {
            throw new InvalidArgumentException('Unsupported ai_model for Multi-Image-to-3D; Smart Topology models are not supported.');
        }
        if (isset($payload['geometry_resolution'])) {
            if (!in_array($payload['geometry_resolution'], ['standard', '2k', '4k'], true)) {
                throw new InvalidArgumentException('geometry_resolution must be standard, 2k, or 4k.');
            }
            $allowedModels = match ($payload['geometry_resolution']) {
                '2k' => ['latest', 'meshy-standard-latest', 'meshy-7.5', 'meshy-7.1'],
                '4k' => ['latest', 'meshy-standard-latest', 'meshy-7.5'],
                default => [$aiModel],
            };
            if (!in_array($aiModel, $allowedModels, true)) {
                throw new InvalidArgumentException('geometry_resolution is not supported by the selected ai_model.');
            }
        }
        if (($payload['should_texture'] ?? true) === true && isset($payload['texture_model']) && !in_array($payload['texture_model'], ['meshy-7', 'meshy-n1'], true)) {
            throw new InvalidArgumentException('Multi-Image-to-3D texture_model must be meshy-7 or meshy-n1.');
        }
        if (($payload['should_texture'] ?? true) === true && isset($payload['texture_resolution']) && !in_array($payload['texture_resolution'], ['2k', '4k', '8k'], true)) {
            throw new InvalidArgumentException('texture_resolution must be 2k, 4k, or 8k.');
        }
        if (isset($payload['topology']) && !in_array($payload['topology'], ['triangle', 'quad'], true)) {
            throw new InvalidArgumentException('topology must be triangle or quad.');
        }
        if (isset($payload['pose_mode']) && !in_array($payload['pose_mode'], ['a-pose', 't-pose'], true)) {
            throw new InvalidArgumentException('pose_mode must be a-pose or t-pose.');
        }
        if (isset($payload['origin_at']) && !in_array($payload['origin_at'], ['bottom', 'center'], true)) {
            throw new InvalidArgumentException('origin_at must be bottom or center.');
        }
        if (isset($payload['low_poly_detail']) && !in_array($payload['low_poly_detail'], ['low', 'high'], true)) {
            throw new InvalidArgumentException('low_poly_detail must be low or high.');
        }
        foreach ([
            'target_polycount' => [100, 300000],
            'decimation_mode' => [1, 4],
            'thumbnail_resolution' => [512, 1024],
        ] as $key => [$min, $max]) {
            if (array_key_exists($key, $payload)) {
                if (!is_int($payload[$key]) || $payload[$key] < $min || $payload[$key] > $max) {
                    throw new InvalidArgumentException('Invalid ' . $key . '.');
                }
                if ($key === 'thumbnail_resolution' && !in_array($payload[$key], [512, 1024], true)) {
                    throw new InvalidArgumentException('thumbnail_resolution must be 512 or 1024.');
                }
            }
        }
        foreach (['target_formats', 'low_poly_target_formats'] as $key) {
            if (array_key_exists($key, $payload)) {
                if (!is_array($payload[$key]) || !array_is_list($payload[$key])
                    || ($key === 'target_formats' && $payload[$key] === [])) {
                    throw new InvalidArgumentException($key . ' must be a non-empty array.');
                }
                $formats = $key === 'target_formats'
                    ? ['glb', 'obj', 'fbx', 'stl', 'usdz', '3mf']
                    : ['glb', 'fbx', 'usdz'];
                foreach ($payload[$key] as $format) {
                    if (!is_string($format) || !in_array($format, $formats, true)) {
                        throw new InvalidArgumentException('Invalid format in ' . $key . '.');
                    }
                }
            }
        }

        $textureModel = $payload['texture_model'] ?? null;
        if ($texturing && $textureModel === null) {
            throw new InvalidArgumentException('texture_model is required when should_texture is true.');
        }
        if ($texturing) {
            $textureInputs = array_filter(
                ['texture_prompt', 'texture_image_url', 'texture_image_urls'],
                static fn(string $key): bool => array_key_exists($key, $payload)
            );
            if (count($textureInputs) > 1) {
                throw new InvalidArgumentException('Send at most one of texture_prompt, texture_image_url, or texture_image_urls.');
            }
            if ($textureModel === 'meshy-n1') {
                if (($payload['enable_pbr'] ?? false) === true || isset($payload['texture_prompt'])) {
                    throw new InvalidArgumentException('meshy-n1 supports reference images only and does not support enable_pbr.');
                }
                if (isset($payload['texture_resolution']) && $payload['texture_resolution'] !== '2k') {
                    throw new InvalidArgumentException('meshy-n1 supports 2k texture resolution only.');
                }
                if (($payload['topology'] ?? 'triangle') === 'quad') {
                    throw new InvalidArgumentException('meshy-n1 does not support quad topology.');
                }
            }
            if ($textureModel === 'meshy-7' && isset($payload['texture_resolution'])
                && in_array($payload['texture_resolution'], ['4k', '8k'], true) === false
                && $payload['texture_resolution'] !== '2k') {
                throw new InvalidArgumentException('Unsupported texture_resolution for meshy-7.');
            }
            if ($textureModel !== 'meshy-7' && isset($payload['texture_resolution'])
                && in_array($payload['texture_resolution'], ['4k', '8k'], true)) {
                throw new InvalidArgumentException('4k and 8k textures require texture_model meshy-7.');
            }
        }

        if (($payload['add_low_poly'] ?? false) === true) {
            if (!in_array($aiModel, ['latest', 'meshy-standard-latest', 'meshy-7.5'], true)) {
                throw new InvalidArgumentException('add_low_poly requires ai_model meshy-7.5, latest, or meshy-standard-latest.');
            }
            if ($texturing && $textureModel !== 'meshy-7') {
                throw new InvalidArgumentException('add_low_poly with texturing requires texture_model meshy-7.');
            }
        } elseif (isset($payload['low_poly_detail'])
            || (isset($payload['low_poly_target_formats']) && $payload['low_poly_target_formats'] !== [])) {
            throw new InvalidArgumentException('low_poly_detail and low_poly_target_formats require add_low_poly=true.');
        }

        return $payload;
    }
}
