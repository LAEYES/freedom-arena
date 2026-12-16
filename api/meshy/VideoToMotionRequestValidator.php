<?php
declare(strict_types=1);

/** Strict Video-to-Motion validation. Video bytes are never fetched by this application. */
final class VideoToMotionRequestValidator
{
    private const MAX_VIDEO_BYTES = 200000000;
    private const MAX_DATA_URI_LENGTH = 280000000;

    public static function validate(array $payload): array
    {
        $unknown = array_values(array_diff(array_keys($payload), ['video_url']));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported Video-to-Motion parameter(s): ' . implode(', ', $unknown));
        }
        if (!isset($payload['video_url']) || !is_string($payload['video_url']) || $payload['video_url'] === '') {
            throw new InvalidArgumentException('video_url is required and must be a non-empty string.');
        }

        $value = $payload['video_url'];
        if (str_starts_with($value, 'data:')) {
            self::validateDataUri($value);
            return $payload;
        }

        if (strlen($value) > 2048 || filter_var($value, FILTER_VALIDATE_URL) === false) {
            throw new InvalidArgumentException('video_url must be a public HTTP(S) URL or a supported base64 video data URI.');
        }
        $parts = parse_url($value);
        if (!is_array($parts) || !isset($parts['scheme'], $parts['host'])
            || !in_array(strtolower($parts['scheme']), ['http', 'https'], true)
            || isset($parts['user']) || isset($parts['pass'])) {
            throw new InvalidArgumentException('video_url must be an HTTP(S) URL without embedded credentials.');
        }
        $host = strtolower(rtrim($parts['host'], '.'));
        if ($host === '' || $host === 'localhost' || str_ends_with($host, '.localhost')
            || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
            throw new InvalidArgumentException('video_url must identify a public host.');
        }
        if (filter_var($host, FILTER_VALIDATE_IP) !== false
            && filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            throw new InvalidArgumentException('video_url must not target a private or reserved IP address.');
        }
        return $payload;
    }

    private static function validateDataUri(string $value): void
    {
        if (strlen($value) > self::MAX_DATA_URI_LENGTH) {
            throw new InvalidArgumentException('Video data URI exceeds the 200 MB decoded limit.');
        }
        $comma = strpos($value, ',');
        if ($comma === false) {
            throw new InvalidArgumentException('video_url data URI is malformed.');
        }
        $header = substr($value, 0, $comma);
        $encoded = substr($value, $comma + 1);
        if (!preg_match('#^data:(?:video/[A-Za-z0-9.+-]+|application/octet-stream);base64$#D', $header)) {
            throw new InvalidArgumentException('Video data URI must use a video/* or application/octet-stream base64 media type.');
        }
        if ($encoded === '' || !preg_match('/^(?:[A-Za-z0-9+\/]{4})*(?:[A-Za-z0-9+\/]{2}==|[A-Za-z0-9+\/]{3}=)?$/D', $encoded)) {
            throw new InvalidArgumentException('video_url data URI must contain valid base64.');
        }
        $padding = str_ends_with($encoded, '==') ? 2 : (str_ends_with($encoded, '=') ? 1 : 0);
        $decodedLength = intdiv(strlen($encoded), 4) * 3 - $padding;
        if ($decodedLength < 1 || $decodedLength > self::MAX_VIDEO_BYTES) {
            throw new InvalidArgumentException('Video data URI must contain between 1 byte and 200 MB of video data.');
        }
    }
}
