<?php
declare(strict_types=1);
final class MeshyTaskNormalizer
{
    private const V1_OUTPUT_FIELDS=['model_urls','thumbnail_url','thumbnail_urls','alpha_thumbnail_url','texture_urls','image_urls','printability','part_count','print_repair_report','depth_map_url'];
    public static function normalizeTask(array $payload,string $version): array
    {
        $version=self::version($version);
        return $version==='v2'?self::normalizeV2($payload):self::normalizeV1($payload);
    }
    public static function webhookVersion(array $headers,bool $creativeLab=false): string
    {
        if ($creativeLab) return 'v1';
        foreach ($headers as $name=>$value) {
            if (strtolower((string)$name)!=='meshy-webhook-version') continue;
            if (is_array($value)) $value=$value[0]??'';
            return self::version((string)$value);
        }
        return 'v1';
    }
    public static function normalizeList(array $payload,string $version): array
    {
        $version=self::version($version);
        if ($version==='v2') {
            if (!isset($payload['data'])||!is_array($payload['data'])||!array_is_list($payload['data'])) throw new UnexpectedValueException('A v2 task list must contain a data array.');
            $items=[];
            foreach ($payload['data'] as $task) {
                if (!is_array($task)) throw new UnexpectedValueException('A v2 task list item must be an object.');
                $items[]=self::normalizeV2($task);
            }
            return ['data'=>$items,'has_more'=>(bool)($payload['has_more']??false),'source_version'=>'v2','raw'=>$payload];
        }
        $items=$payload;
        foreach ($payload as $key=>$value) if (is_array($value)&&array_is_list($value)) $items[$key]=array_map(static fn($task)=>is_array($task)?self::normalizeV1($task):$task,$value);
        return ['legacy'=>$items,'source_version'=>'v1','raw'=>$payload];
    }
    private static function normalizeV2(array $payload): array
    {
        if (!isset($payload['id'])||!is_string($payload['id'])||$payload['id']==='') throw new UnexpectedValueException('A v2 task object must contain a non-empty id.');
        $normalized=$payload; $normalized['source_version']='v2'; $normalized['raw']=$payload; return $normalized;
    }
    private static function normalizeV1(array $payload): array
    {
        $normalized=$payload; $output=is_array($payload['output']??null)?$payload['output']:[];
        foreach (self::V1_OUTPUT_FIELDS as $field) if (array_key_exists($field,$payload)&&!array_key_exists($field,$output)) $output[$field]=$payload[$field];
        if (array_key_exists('model_url',$payload)&&!isset($output['model_urls']['glb'])) { $modelUrls=is_array($output['model_urls']??null)?$output['model_urls']:[]; $modelUrls['glb']=$payload['model_url']; $output['model_urls']=$modelUrls; }
        if (is_array($payload['result']??null)) foreach ($payload['result'] as $field=>$value) if (!array_key_exists($field,$output)) $output[$field]=$value;
        if ($output!==[]) $normalized['output']=$output;
        $normalized['source_version']='v1'; $normalized['raw']=$payload; return $normalized;
    }
    private static function version(string $version): string
    {
        $version=strtolower(trim($version));
        if (!in_array($version,['v1','v2'],true)) throw new InvalidArgumentException('Meshy payload version must be v1 or v2.');
        return $version;
    }
}
