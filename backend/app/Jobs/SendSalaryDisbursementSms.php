<?php

namespace App\Jobs;

use App\Models\SmsLog;
use App\Services\Sms\SmsManager;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendSalaryDisbursementSms implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 30;

    public function __construct(
        public int $smsLogId
    ) {}

    public function handle(SmsManager $smsManager): void
    {
        $smsLog = SmsLog::find($this->smsLogId);

        if (!$smsLog) {
            Log::warning("SmsLog #{$this->smsLogId} not found. Skipping SMS job.");
            return;
        }

        $result = $smsManager->send($smsLog->phone, $smsLog->message);

        $smsLog->update([
            'status'   => $result['success'] ? 'sent' : 'failed',
            'provider' => $result['provider'],
            'sent_at'  => now(),
        ]);

        if (!$result['success']) {
            Log::error("Failed to send salary SMS for log #{$this->smsLogId}", [
                'error' => $result['error'],
                'phone' => $smsLog->phone,
            ]);
        }
    }
}
