<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Request;

class AuditLogger
{
    public static function log($userId, string $action, $model = null, $modelId = null, $old = null, $new = null)
    {
        try {
            AuditLog::create([
                'user_id'    => $userId,
                'action'     => $action,
                'model'      => $model ? (is_string($model) ? $model : get_class($model)) : null,
                'model_id'   => $modelId,
                'old_values' => $old ? (is_array($old) ? $old : json_decode(json_encode($old), true)) : null,
                'new_values' => $new ? (is_array($new) ? $new : json_decode(json_encode($new), true)) : null,
                'ip_address' => Request::ip(),
            ]);
        } catch (\Throwable $e) {
            // Logging must not break the main flow; swallow errors silently but keep a record in the laravel log.
            logger()->error('Audit log failed: ' . $e->getMessage());
        }
    }
}
