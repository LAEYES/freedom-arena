<?php
declare(strict_types=1);

/** Strict allowlist and compatibility checks for Meshy v2 Animation. */
final class AnimationRequestValidator
{
    public static function validate(array $payload): array
    {
        $allowed = ['rig_task_id', 'action_id', 'action_ids', 'motion_task_id', 'post_process'];
        $unknown = array_values(array_diff(array_keys($payload), $allowed));
        if ($unknown !== []) {
            throw new InvalidArgumentException('Unsupported v2 Animation parameter(s): ' . implode(', ', $unknown));
        }

        if (!isset($payload['rig_task_id']) || !is_string($payload['rig_task_id']) || $payload['rig_task_id'] === '') {
            throw new InvalidArgumentException('rig_task_id is required and must be a non-empty string.');
        }

        $choices = array_values(array_filter(
            ['action_id', 'action_ids', 'motion_task_id'],
            static fn(string $key): bool => array_key_exists($key, $payload)
        ));
        if (count($choices) !== 1) {
            throw new InvalidArgumentException('Send exactly one of action_id, action_ids, or motion_task_id.');
        }

        if (array_key_exists('action_id', $payload) && (!is_int($payload['action_id']) || $payload['action_id'] < 0)) {
            throw new InvalidArgumentException('action_id must be a non-negative integer.');
        }
        if (array_key_exists('action_ids', $payload)) {
            $ids = $payload['action_ids'];
            if (!is_array($ids) || !array_is_list($ids) || count($ids) < 1 || count($ids) > 10) {
                throw new InvalidArgumentException('action_ids must contain one to ten action IDs.');
            }
            foreach ($ids as $id) {
                if (!is_int($id) || $id < 0) {
                    throw new InvalidArgumentException('Every action_ids item must be a non-negative integer.');
                }
            }
            if (count(array_unique($ids, SORT_REGULAR)) !== count($ids)) {
                throw new InvalidArgumentException('action_ids must not contain duplicates.');
            }
        }
        if (array_key_exists('motion_task_id', $payload) && (!is_string($payload['motion_task_id']) || $payload['motion_task_id'] === '')) {
            throw new InvalidArgumentException('motion_task_id must be a non-empty string.');
        }

        if (array_key_exists('post_process', $payload)) {
            $post = $payload['post_process'];
            if (!is_array($post) || array_is_list($post) || !isset($post['operation_type']) || !is_string($post['operation_type'])) {
                throw new InvalidArgumentException('post_process must be an object with operation_type.');
            }
            if (!in_array($post['operation_type'], ['change_fps', 'fbx2usdz', 'extract_armature'], true)) {
                throw new InvalidArgumentException('Unsupported post_process.operation_type.');
            }
            $unknownPost = array_values(array_diff(array_keys($post), ['operation_type', 'fps']));
            if ($unknownPost !== []) {
                throw new InvalidArgumentException('Unsupported post_process parameter(s): ' . implode(', ', $unknownPost));
            }
            if (array_key_exists('fps', $post)) {
                if ($post['operation_type'] !== 'change_fps' || !is_int($post['fps'])
                    || !in_array($post['fps'], [24, 25, 30, 60], true)) {
                    throw new InvalidArgumentException('post_process.fps is valid only for change_fps and must be 24, 25, 30, or 60.');
                }
            }
        }
        return $payload;
    }
}
