<?php
declare(strict_types=1);

final class TextToImageRequestValidator
{
    private const MODELS = [
        'nano-banana',
        'nano-banana-2',
        'nano-banana-2-lite',
        'nano-banana-2-1',
        'nano-banana-pro',
        'gpt-image-2',
        'gpt-image-2-5-flare',
        'gpt-image-2-5-sunburst',
        'gpt-image-2-6-flare',
        'gpt-image-2-6-sunburst',
    ];

    private const RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'];

    public static function validate(array $payload): array
    {
        $allowed = ['ai_model', 'prompt', 'aspect_ratio', 'background', 'generate_multi_view', 'pose_mode'];
        $unknown = array_values(array_diff(array_keys($payload), $allowed));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Text-to-Image parameter(s): ' . implode(', ', $unknown));
        }

        if (!isset($payload['ai_model']) || !is_string($payload['ai_model']) || !in_array($payload['ai_model'], self::MODELS, true)) {
            throw new InvalidArgumentException('ai_model is required and must be a documented Text-to-Image model.');
        }
        if (!isset($payload['prompt']) || !is_string($payload['prompt']) || trim($payload['prompt']) === '') {
            throw new InvalidArgumentException('prompt is required and must be a non-empty string.');
        }

        if (array_key_exists('aspect_ratio', $payload)) {
            if (!is_string($payload['aspect_ratio']) || !in_array($payload['aspect_ratio'], self::RATIOS, true)) {
                throw new InvalidArgumentException('aspect_ratio is not supported.');
            }
            if (in_array($payload['aspect_ratio'], ['3:2', '2:3'], true) && !str_starts_with($payload['ai_model'], 'gpt-image-')) {
                throw new InvalidArgumentException('aspect_ratio 3:2 and 2:3 require a GPT Image model.');
            }
        }

        if (array_key_exists('background', $payload) && !in_array($payload['background'], ['transparent', 'opaque'], true)) {
            throw new InvalidArgumentException('background must be transparent or opaque.');
        }
        if (array_key_exists('generate_multi_view', $payload) && !is_bool($payload['generate_multi_view'])) {
            throw new InvalidArgumentException('generate_multi_view must be a boolean.');
        }
        if (array_key_exists('pose_mode', $payload) && !in_array($payload['pose_mode'], ['a-pose', 't-pose'], true)) {
            throw new InvalidArgumentException('pose_mode must be a-pose or t-pose.');
        }

        $multiView = ($payload['generate_multi_view'] ?? false) === true;
        if ($multiView && array_key_exists('aspect_ratio', $payload)) {
            throw new InvalidArgumentException('aspect_ratio cannot be set when generate_multi_view is true.');
        }
        if ($multiView && ($payload['background'] ?? 'transparent') === 'opaque') {
            throw new InvalidArgumentException('background cannot be opaque when generate_multi_view is true.');
        }

        return $payload;
    }
}
