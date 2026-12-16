<?php
declare(strict_types=1);

/**
 * Separate server-to-server gate for future Meshy management routes.
 * It deliberately does not reuse player guest-session authentication.
 */
final class MeshyAdminAuth
{
    public static function isAuthorized(?string $providedToken, ?string $configuredToken): bool
    {
        if ($providedToken === null || $configuredToken === null) return false;
        if ($configuredToken === '' || strlen($configuredToken) < 32) return false;
        if ($providedToken === '' || strlen($providedToken) !== strlen($configuredToken)) return false;
        return hash_equals($configuredToken, $providedToken);
    }

    public static function fromServer(): bool
    {
        $provided = $_SERVER['HTTP_X_MESHY_ADMIN_TOKEN'] ?? null;
        $configured = getenv('MESHY_ADMIN_TOKEN');
        return self::isAuthorized(
            is_string($provided) ? $provided : null,
            is_string($configured) ? $configured : null
        );
    }
}
