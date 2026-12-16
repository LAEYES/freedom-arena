<?php
declare(strict_types=1);

/** Strict v1/v2-compatible Text-to-Motion request validation for EU deployment. */
final class TextToMotionRequestValidator
{
    public static function validate(array $payload): array
    {
        $unknown = array_values(array_diff(array_keys($payload), ['prompt', 'duration', 'mode']));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported Text-to-Motion parameter(s): ' . implode(', ', $unknown));
        }

        if (!isset($payload['prompt']) || !is_string($payload['prompt'])) {
            throw new InvalidArgumentException('prompt is required and must be a string.');
        }
        $prompt = trim($payload['prompt']);
        $characterCount = preg_match_all('/./us', $prompt);
        if ($prompt === '' || $characterCount === false || $characterCount > 400) {
            throw new InvalidArgumentException('prompt must contain between 1 and 400 characters.');
        }
        $payload['prompt'] = $prompt;

        if (!array_key_exists('duration', $payload) || (!is_int($payload['duration']) && !is_float($payload['duration']))) {
            throw new InvalidArgumentException('duration is required and must be a number.');
        }
        $duration = (float)$payload['duration'];
        if (!is_finite($duration) || $duration < 2.0 || $duration > 10.0 || abs(($duration * 2) - round($duration * 2)) > 1e-9) {
            throw new InvalidArgumentException('duration must be between 2 and 10 seconds in 0.5 second steps.');
        }

        // Meshy prime is unavailable in the EU. Default explicitly to swift instead of relying on prime.
        if (array_key_exists('mode', $payload) && $payload['mode'] !== 'swift') {
            throw new InvalidArgumentException('Only mode=swift is supported for EU deployments; prime is unavailable in the EU.');
        }
        $payload['mode'] = 'swift';
        return $payload;
    }
}
