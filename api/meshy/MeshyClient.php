<?php
declare(strict_types=1);
final class MeshyClient
{
    private const BASE_URL='https://api.meshy.ai';
    private $transport;
    private string $apiVersion;
    private string $apiKey;
    private string $baseUrl;
    public function __construct(string $apiKey,string $apiVersion='v1',?callable $transport=null,string $baseUrl=self::BASE_URL)
    {
        $version=strtolower(trim($apiVersion));
        if (!in_array($version,['v1','v2'],true)) throw new InvalidArgumentException('MESHY_API_VERSION must be v1 or v2.');
        if ($apiKey==='') throw new InvalidArgumentException('Meshy API key is required.');
        if ($transport===null) throw new InvalidArgumentException('An explicit HTTP transport must be supplied.');
        $this->apiKey=$apiKey; $this->apiVersion=$version; $this->transport=$transport; $this->baseUrl=rtrim($baseUrl,'/');
    }
    public static function fromEnvironment(callable $transport,?string $baseUrl=null): self
    {
        return new self(getenv('MESHY_API_KEY')?:'',getenv('MESHY_API_VERSION')?:'v1',$transport,$baseUrl??self::BASE_URL);
    }
    public function configuredVersion(): string { return $this->apiVersion; }
    public function createTask(string $endpoint,array $payload,bool $creativeLab=false): array
    {
        $version=$creativeLab?'v1':($endpoint==='text-to-3d'?'v2':$this->apiVersion);
        return $this->request('POST','/openapi/'.$version.'/'.$this->segment($endpoint),[],$payload);
    }
    public function getTask(string $endpoint,string $taskId,bool $creativeLab=false): array
    {
        $path=$this->isV2TaskRoute($endpoint,$creativeLab)?'/openapi/v2/tasks/'.$this->segment($taskId):'/openapi/v1/'.$this->segment($endpoint).'/'.$this->segment($taskId);
        return $this->request('GET',$path);
    }
    public function listTasks(string $endpoint,array $query=[],bool $creativeLab=false): array
    {
        $path=$this->isV2TaskRoute($endpoint,$creativeLab)?'/openapi/v2/tasks':'/openapi/v1/'.$this->segment($endpoint);
        return $this->request('GET',$path,$query);
    }
    public function listAnimationLibrary(array $query=[]): array
    {
        return $this->request('GET','/openapi/v2/animations/library',$query);
    }
    public function streamTask(string $endpoint,string $taskId,bool $creativeLab=false): array
    {
        $path=$this->isV2TaskRoute($endpoint,$creativeLab)?'/openapi/v2/tasks/'.$this->segment($taskId).'/stream':'/openapi/v1/'.$this->segment($endpoint).'/'.$this->segment($taskId).'/stream';
        return $this->request('GET',$path);
    }
    public function deleteTask(string $endpoint,string $taskId,bool $creativeLab=false): array
    {
        $path=$this->isV2TaskRoute($endpoint,$creativeLab)?'/openapi/v2/tasks/'.$this->segment($taskId):'/openapi/v1/'.$this->segment($endpoint).'/'.$this->segment($taskId);
        return $this->request('DELETE',$path);
    }
    public static function taskIdFromCreateResponse(array $response,string $endpoint,string $responseVersion): string
    {
        $candidate=strtolower($responseVersion)==='v1'?($response['result']??null):($response['id']??null);
        if ($candidate===null && $endpoint==='text-to-3d') $candidate=$response['result']??null;
        if (!is_string($candidate)||$candidate==='') throw new UnexpectedValueException('Create response does not contain a recognized task ID.');
        return $candidate;
    }
    private function isV2TaskRoute(string $endpoint,bool $creativeLab): bool
    {
        return !$creativeLab && ($this->apiVersion==='v2'||$endpoint==='text-to-3d');
    }
    private function segment(string $value): string
    {
        if ($value===''||!preg_match('/^[A-Za-z0-9_-]+$/',$value)) throw new InvalidArgumentException('Invalid Meshy endpoint or task identifier.');
        return rawurlencode($value);
    }
    private function request(string $method,string $path,array $query=[],?array $payload=null): array
    {
        $url=$this->baseUrl.$path;
        if ($query!==[]) $url.='?'.http_build_query($query,'','&',PHP_QUERY_RFC3986);
        $headers=['Authorization'=>'Bearer '.$this->apiKey,'Accept'=>'application/json']; $body=null;
        if ($payload!==null) { $headers['Content-Type']='application/json'; $body=json_encode($payload,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES); }
        $result=($this->transport)($method,$url,$headers,$body);
        if (!is_array($result)||!isset($result['status'],$result['headers'])||!array_key_exists('body',$result)) throw new UnexpectedValueException('Meshy transport returned an invalid response envelope.');
        return $result;
    }
}
