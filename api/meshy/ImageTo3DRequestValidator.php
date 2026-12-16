<?php
declare(strict_types=1);

/**
 * Strict v2 validator for Image-to-3D create requests.
 * The v1 payload path remains untouched for backward compatibility.
 */
final class ImageTo3DRequestValidator
{
    private const ALLOWED = [
        'image_url', 'input_task_id', 'ai_model', 'geometry_resolution',
        'should_remesh', 'decimation_mode', 'save_pre_remeshed_model',
        'topology', 'target_polycount', 'auto_polycount', 'should_texture',
        'texture_model', 'texture_prompt', 'texture_image_url',
        'texture_resolution', 'enable_pbr', 'target_formats', 'pose_mode',
        'image_enhancement', 'remove_lighting', 'moderation',
        'auto_size', 'origin_at', 'multi_view_thumbnails',
        'thumbnail_resolution', 'add_low_poly', 'low_poly_detail',
        'low_poly_target_formats',
    ];

    public static function validate(array $payload): array
    {
        $unknown = array_values(array_diff(array_keys($payload), self::ALLOWED));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Image-to-3D parameter(s): ' . implode(', ', $unknown));
        }
        if ((!isset($payload['image_url']) || !is_string($payload['image_url']) || $payload['image_url'] === '')
            && (!isset($payload['input_task_id']) || !is_string($payload['input_task_id']) || $payload['input_task_id'] === '')) {
            throw new InvalidArgumentException('Either image_url or input_task_id is required.');
        }

        foreach ([
            'should_remesh', 'save_pre_remeshed_model', 'auto_polycount',
            'should_texture', 'enable_pbr', 'auto_size',
            'multi_view_thumbnails', 'add_low_poly', 'image_enhancement',
            'remove_lighting', 'moderation',
        ] as $key) {
            if (array_key_exists($key, $payload) && !is_bool($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a boolean.');
            }
        }
        foreach (['image_url', 'input_task_id', 'ai_model', 'texture_model', 'texture_prompt', 'texture_image_url', 'pose_mode', 'origin_at', 'geometry_resolution', 'topology', 'low_poly_detail'] as $key) {
            if (array_key_exists($key, $payload) && !is_string($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a string.');
            }
        }
        if (isset($payload['texture_prompt']) && strlen($payload['texture_prompt']) > 800) {
            throw new InvalidArgumentException('texture_prompt must not exceed 800 characters.');
        }
        if (isset($payload['ai_model']) && !in_array($payload['ai_model'], ['latest', 'meshy-standard-latest', 'meshy-7.5', 'meshy-7.1', 'meshy-7', 'meshy-6', 'meshy-6-lite', 'meshy-t2', 'meshy-t2.5', 'meshy-t3-preview', 'meshy-smart-topology-latest'], true)) {
            throw new InvalidArgumentException('Unsupported ai_model for Image-to-3D.');
        }
        if (isset($payload['texture_model']) && !in_array($payload['texture_model'], ['meshy-7', 'meshy-n1', 'meshy-6-lite'], true)) {
            throw new InvalidArgumentException('Unsupported texture_model for Image-to-3D.');
        }
        if (isset($payload['pose_mode']) && !in_array($payload['pose_mode'], ['a-pose', 't-pose'], true)) {
            throw new InvalidArgumentException('pose_mode must be a-pose or t-pose.');
        }
        if (isset($payload['geometry_resolution']) && !in_array($payload['geometry_resolution'], ['standard', '2k', '4k'], true)) {
            throw new InvalidArgumentException('geometry_resolution must be standard, 2k, or 4k.');
        }
        if (isset($payload['topology']) && !in_array($payload['topology'], ['triangle', 'quad'], true)) {
            throw new InvalidArgumentException('topology must be triangle or quad.');
        }
        if (isset($payload['origin_at']) && !in_array($payload['origin_at'], ['bottom', 'center'], true)) {
            throw new InvalidArgumentException('origin_at must be bottom or center.');
        }
        if (isset($payload['low_poly_detail']) && !in_array($payload['low_poly_detail'], ['low', 'high'], true)) {
            throw new InvalidArgumentException('low_poly_detail must be low or high.');
        }
        if (isset($payload['texture_resolution']) && !in_array($payload['texture_resolution'], ['2k', '4k', '8k'], true)) {
            throw new InvalidArgumentException('Unsupported texture_resolution.');
        }
        foreach (['decimation_mode' => [1, 4], 'target_polycount' => [100, 300000], 'thumbnail_resolution' => [512, 1024]] as $key => [$min, $max]) {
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
                if (!is_array($payload[$key]) || !array_is_list($payload[$key]) || ($key === 'target_formats' && $payload[$key] === [])) {
                    throw new InvalidArgumentException($key . ' must be an array.');
                }
                $allowedFormats = $key === 'target_formats'
                    ? ['glb', 'obj', 'fbx', 'stl', 'usdz', '3mf']
                    : ['glb', 'fbx', 'usdz'];
                foreach ($payload[$key] as $format) {
                    if (!is_string($format) || !in_array($format, $allowedFormats, true)) {
                        throw new InvalidArgumentException('Invalid format in ' . $key . '.');
                    }
                }
            }
        }
        if (($payload['should_texture'] ?? true) === true && empty($payload['texture_model'])) {
            throw new InvalidArgumentException('texture_model is required when should_texture is true.');
        }
        $aiModel = $payload['ai_model'] ?? 'latest';
        $textureModel = $payload['texture_model'] ?? null;
        $texturingEnabled = ($payload['should_texture'] ?? true) === true;
        if ($texturingEnabled) {
            if (isset($payload['texture_resolution']) && $textureModel !== 'meshy-7' && $payload['texture_resolution'] !== '2k') {
                throw new InvalidArgumentException('Only meshy-7 supports texture resolutions above 2k.');
            }
            if ($textureModel === 'meshy-n1' && (isset($payload['texture_prompt']) || ($payload['enable_pbr'] ?? false) === true)) {
                throw new InvalidArgumentException('meshy-n1 does not support texture_prompt or enable_pbr.');
            }
            if (isset($payload['texture_prompt'], $payload['texture_image_url'])) {
                throw new InvalidArgumentException('Send texture_prompt or texture_image_url, not both.');
            }
        }
        if (isset($payload['geometry_resolution']) && $payload['geometry_resolution'] !== 'standard'
            && !in_array($aiModel, ['latest', 'meshy-standard-latest', 'meshy-7.5', 'meshy-7.1'], true)) {
            throw new InvalidArgumentException('geometry_resolution 2k/4k requires a supported Meshy 7 standard model.');
        }
        if (($payload['topology'] ?? 'triangle') === 'quad'
            && in_array($aiModel, ['meshy-t2', 'meshy-t2.5', 'meshy-smart-topology-latest'], true)) {
            throw new InvalidArgumentException('The selected Smart Topology model only produces triangles.');
        }
        $effectiveTopology = $payload['topology'] ?? ($aiModel === 'meshy-t3-preview' ? 'quad' : 'triangle');
        if ($effectiveTopology === 'quad' && $textureModel === 'meshy-n1'
            && (($aiModel === 'meshy-t3-preview') || ($payload['should_remesh'] ?? false) === true)) {
            throw new InvalidArgumentException('meshy-n1 does not support quad topology in this configuration.');
        }
        if (($payload['auto_polycount'] ?? false) === true
            && !in_array($aiModel, ['meshy-t2.5', 'meshy-t3-preview', 'meshy-smart-topology-latest'], true)) {
            throw new InvalidArgumentException('auto_polycount requires a supported Smart Topology model.');
        }
        if (($payload['add_low_poly'] ?? false) === true) {
            if ($aiModel !== 'meshy-7.5') {
                throw new InvalidArgumentException('add_low_poly requires ai_model meshy-7.5.');
            }
            if ($texturingEnabled && $textureModel !== 'meshy-7') {
                throw new InvalidArgumentException('add_low_poly with texturing requires texture_model meshy-7.');
            }
        }
        if (($payload['auto_polycount'] ?? false) === true && array_key_exists('target_polycount', $payload)) {
            throw new InvalidArgumentException('auto_polycount conflicts with target_polycount.');
        }
        if (($payload['add_low_poly'] ?? false) !== true) {
            if (isset($payload['low_poly_detail']) || (isset($payload['low_poly_target_formats']) && $payload['low_poly_target_formats'] !== [])) {
                throw new InvalidArgumentException('low_poly_detail and low_poly_target_formats require add_low_poly=true.');
            }
        }
        return $payload;
    }
}
