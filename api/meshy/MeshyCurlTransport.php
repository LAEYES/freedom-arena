<?php
declare(strict_types=1);

/**
 * Minimal HTTPS-only cURL transport for Meshy API calls.
 * It never retries requests and only permits api.meshy.ai.
 */
final class MeshyCurlTransport
{
    public function __invoke(string $method, string $url, array $headers, ?string $body): array
    {
        $parts = parse_url($url);
        if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || ($parts['host'] ?? '') !== 'api.meshy.ai') {
            throw new InvalidArgumentException('Meshy transport only permits https://api.meshy.ai.');
        }
        if (!function_exists('curl_init')) {
            throw new RuntimeException('PHP cURL extension is required for Meshy requests.');
        }
        $ch = curl_init($url);
        if ($ch === false) throw new RuntimeException('Unable to initialize Meshy HTTP transport.');
        $responseHeaders = [];
        $headerLines = [];
        foreach ($headers as $name => $value) $headerLines[] = $name . ': ' . $value;
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_HTTPHEADER => $headerLines,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$responseHeaders): int {
                $length = strlen($line);
                $parts = explode(':', $line, 2);
                if (count($parts) === 2) $responseHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                return $length;
            },
        ]);
        if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        $raw = curl_exec($ch);
        if ($raw === false) {
            $message = curl_error($ch);
            curl_close($ch);
            throw new RuntimeException('Meshy transport failed: ' . $message);
        }
        $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if ($raw === '') $decoded = null;
        else {
            $decoded = json_decode($raw, true);
            if (json_last_error() !== JSON_ERROR_NONE) $decoded = ['raw' => $raw];
        }
        return ['status' => $status, 'headers' => $responseHeaders, 'body' => $decoded];
    }
}
