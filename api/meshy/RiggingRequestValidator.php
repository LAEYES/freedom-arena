<?php
declare(strict_types=1);

/** Strict allowlist and compatibility checks for Meshy v2 Rigging. */
final class RiggingRequestValidator
{
    private const SKELETONS = [
        'meshyrig', 'mixamo', 'ue5_mannequin', 'max_biped',
        'unity_humanoid', 'maya_human_ik', 'blender_rigify_basic_human',
        'cc5_hd_neutral_base', 'daz_genesis9',
    ];

    public static function validate(array $payload): array
    {
        $allowed = ['input_task_id', 'model_url', 'animation_type', 'height_meters', 'skeleton_template', 'include_fingers'];
        $unknown = array_values(array_diff(array_keys($payload), $allowed));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Rigging parameter(s): ' . implode(', ', $unknown));
        }

        $hasTask = isset($payload['input_task_id']) && is_string($payload['input_task_id']) && $payload['input_task_id'] !== '';
        $hasModel = isset($payload['model_url']) && is_string($payload['model_url']) && $payload['model_url'] !== '';
        if ($hasTask === $hasModel) {
            throw new InvalidArgumentException('Send exactly one of input_task_id or model_url.');
        }
        foreach (['input_task_id', 'model_url', 'animation_type', 'skeleton_template'] as $key) {
            if (array_key_exists($key, $payload) && !is_string($payload[$key])) {
                throw new InvalidArgumentException($key . ' must be a string.');
            }
        }
        if (array_key_exists('include_fingers', $payload) && !is_bool($payload['include_fingers'])) {
            throw new InvalidArgumentException('include_fingers must be a boolean.');
        }
        if (array_key_exists('height_meters', $payload)) {
            if ((!is_int($payload['height_meters']) && !is_float($payload['height_meters']))
                || !is_finite((float)$payload['height_meters']) || $payload['height_meters'] < 0) {
                throw new InvalidArgumentException('height_meters must be a finite number greater than or equal to zero.');
            }
        }

        $animationType = $payload['animation_type'] ?? 'biped';
        if (!in_array($animationType, ['biped', 'quadruped'], true)) {
            throw new InvalidArgumentException('animation_type must be biped or quadruped.');
        }
        if ($animationType === 'quadruped') {
            if (array_key_exists('skeleton_template', $payload)) {
                throw new InvalidArgumentException('skeleton_template is not supported for quadruped rigs.');
            }
            if (($payload['include_fingers'] ?? false) === true) {
                throw new InvalidArgumentException('include_fingers is not supported for quadruped rigs.');
            }
        } else {
            if (isset($payload['skeleton_template']) && !in_array($payload['skeleton_template'], self::SKELETONS, true)) {
                throw new InvalidArgumentException('Unsupported skeleton_template.');
            }
        }

        if ($hasModel && !str_starts_with($payload['model_url'], 'data:')) {
            $path = parse_url($payload['model_url'], PHP_URL_PATH);
            if (!is_string($path) || strtolower(pathinfo($path, PATHINFO_EXTENSION)) !== 'glb') {
                throw new InvalidArgumentException('model_url must point to a GLB file.');
            }
        }
        return $payload;
    }
}
