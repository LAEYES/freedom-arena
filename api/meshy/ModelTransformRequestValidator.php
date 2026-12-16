<?php
declare(strict_types=1);

/**
 * Conservative v2 allowlists for the documented model transformation endpoints.
 * Meshy remains the authority for endpoint-specific enum and numeric constraints
 * that are not specified in the migration reference.
 */
final class ModelTransformRequestValidator
{
    private const FIELDS = [
        'remesh' => ['input_task_id', 'model_url', 'topology', 'target_polycount', 'decimation_mode', 'target_formats'],
        'resize' => ['input_task_id', 'model_url', 'resize_height', 'resize_longest_side', 'auto_size', 'origin_at'],
        'convert' => ['input_task_id', 'model_url', 'target_formats'],
    ];

    public static function validate(string $endpoint, array $payload): array
    {
        if (!isset(self::FIELDS[$endpoint])) {
            throw new InvalidArgumentException('Unsupported model transformation endpoint.');
        }

        $unknown = array_values(array_diff(array_keys($payload), self::FIELDS[$endpoint]));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 ' . ucfirst($endpoint) . ' parameter(s): ' . implode(', ', $unknown));
        }

        $hasTask = isset($payload['input_task_id']) && is_string($payload['input_task_id']) && $payload['input_task_id'] !== '';
        $hasModel = isset($payload['model_url']) && is_string($payload['model_url']) && $payload['model_url'] !== '';
        if ($hasTask === $hasModel) {
            throw new InvalidArgumentException('Send exactly one of input_task_id or model_url.');
        }

        foreach (['input_task_id', 'model_url'] as $key) {
            if (array_key_exists($key, $payload) && (!is_string($payload[$key]) || $payload[$key] === '')) {
                throw new InvalidArgumentException($key . ' must be a non-empty string.');
            }
        }

        if ($endpoint === 'remesh') {
            // These v1 parameters were explicitly removed from v2 Remesh,
            // including when their value is null or false.
            foreach (['resize_height', 'resize_longest_side', 'origin_at', 'auto_size', 'convert_format_only', 'alpha_thumbnail'] as $removed) {
                if (array_key_exists($removed, $payload)) {
                    throw new InvalidArgumentException($removed . ' is not supported by v2 Remesh.');
                }
            }
        }

        if ($endpoint === 'resize') {
            $operations = ['resize_height', 'resize_longest_side', 'auto_size', 'origin_at'];
            $hasOperation = false;
            foreach ($operations as $operation) {
                if (array_key_exists($operation, $payload)) $hasOperation = true;
            }
            if (!$hasOperation) {
                throw new InvalidArgumentException('Resize requires a documented size or origin operation.');
            }
        }

        if ($endpoint === 'convert' || array_key_exists('target_formats', $payload)) {
            $formats = $payload['target_formats'] ?? null;
            if (!is_array($formats) || !array_is_list($formats) || $formats === []) {
                throw new InvalidArgumentException('target_formats must be a non-empty array.');
            }
            foreach ($formats as $format) {
                if (!is_string($format) || $format === '') {
                    throw new InvalidArgumentException('Every target_formats item must be a non-empty string.');
                }
            }
        }

        return $payload;
    }
}
