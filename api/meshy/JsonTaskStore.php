<?php
declare(strict_types=1);
final class JsonTaskStore
{
    private string $root;
    public function __construct(?string $directory = null)
    {
        $directory ??= getenv('MESHY_STORAGE_DIR') ?: '';
        if ($directory === '' || !str_starts_with($directory, DIRECTORY_SEPARATOR)) throw new InvalidArgumentException('MESHY_STORAGE_DIR must be an absolute path.');
        $this->root = rtrim($directory, DIRECTORY_SEPARATOR);
        if ($this->root === '') throw new InvalidArgumentException('Filesystem root cannot be used as Meshy storage.');
        if (!is_dir($this->root) && !mkdir($this->root, 0700, true) && !is_dir($this->root)) throw new RuntimeException('Unable to create private Meshy storage directory.');
        @chmod($this->root, 0700);
        foreach (['tasks', 'events'] as $child) {
            $path = $this->root . DIRECTORY_SEPARATOR . $child;
            if (!is_dir($path) && !mkdir($path, 0700, true) && !is_dir($path)) throw new RuntimeException('Unable to create Meshy storage subdirectory.');
            @chmod($path, 0700);
        }
    }
    public function putTask(string $taskId, string $apiVersion, array $response): void
    {
        $this->assertId($taskId);
        if (!in_array($apiVersion, ['v1', 'v2'], true)) throw new InvalidArgumentException('API version must be v1 or v2.');
        $this->atomicWrite($this->root . '/tasks/' . $taskId . '.json', [
            'task_id'=>$taskId,'api_version'=>$apiVersion,'stored_at'=>gmdate('c'),'response'=>$response
        ]);
    }
    public function getTask(string $taskId): ?array
    {
        $this->assertId($taskId);
        $path=$this->root . '/tasks/' . $taskId . '.json';
        return is_file($path) ? $this->readJson($path) : null;
    }
    public function appendWebhookEvent(string $eventId, string $payloadVersion, array $payload): void
    {
        $this->assertId($eventId);
        if (!in_array($payloadVersion,['v1','v2'],true)) throw new InvalidArgumentException('Webhook payload version must be v1 or v2.');
        $this->atomicWrite($this->root . '/events/' . $eventId . '.json', [
            'event_id'=>$eventId,'payload_version'=>$payloadVersion,'received_at'=>gmdate('c'),'payload'=>$payload
        ],false);
    }
    private function assertId(string $id): void
    {
        if (!preg_match('/^[A-Za-z0-9_-]{1,128}$/D',$id)) throw new InvalidArgumentException('Invalid Meshy identifier.');
    }
    private function atomicWrite(string $path,array $data,bool $replace=true): void
    {
        $json=json_encode($data,JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
        $lockPath=$path.'.lock'; $lock=fopen($lockPath,'c');
        if ($lock===false) throw new RuntimeException('Unable to open Meshy storage lock.');
        try {
            if (!flock($lock,LOCK_EX)) throw new RuntimeException('Unable to lock Meshy storage record.');
            if (!$replace && is_file($path)) throw new RuntimeException('Webhook event already exists.');
            $tmp=tempnam(dirname($path),'.meshy-');
            if ($tmp===false) throw new RuntimeException('Unable to create temporary Meshy record.');
            try {
                if (file_put_contents($tmp,$json."\n",LOCK_EX)===false) throw new RuntimeException('Unable to write Meshy storage record.');
                @chmod($tmp,0600);
                if (!rename($tmp,$path)) throw new RuntimeException('Unable to publish Meshy storage record.');
            } finally { if (is_file($tmp)) unlink($tmp); }
        } finally { flock($lock,LOCK_UN); fclose($lock); @chmod($lockPath,0600); }
    }
    private function readJson(string $path): array
    {
        $raw=file_get_contents($path);
        if ($raw===false) throw new RuntimeException('Unable to read Meshy storage record.');
        $data=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
        if (!is_array($data)) throw new UnexpectedValueException('Meshy storage record is not an object.');
        return $data;
    }
}
