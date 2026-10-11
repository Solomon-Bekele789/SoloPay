<?php

namespace Tests\Unit;

use App\Services\Sms\Drivers\AfricasTalkingSmsDriver;
use App\Services\Sms\Drivers\AfroMessageSmsDriver;
use App\Services\Sms\Drivers\LogSmsDriver;
use App\Services\Sms\SmsManager;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SmsGatewayTest extends TestCase
{
    public function test_log_driver_returns_simulated_success()
    {
        $driver = new LogSmsDriver();
        $response = $driver->send('+251911234567', 'Your salary has been deposited.');

        $this->assertTrue($response['success']);
        $this->assertEquals('log', $response['provider']);
        $this->assertStringStartsWith('LOG-', $response['message_id']);
        $this->assertNull($response['error']);
    }

    public function test_sms_manager_resolves_log_driver_by_default()
    {
        config(['sms.default' => 'log']);

        $manager = new SmsManager();
        $driver = $manager->driver();

        $this->assertInstanceOf(LogSmsDriver::class, $driver);

        $result = $manager->send('+251912345678', 'Test message');
        $this->assertTrue($result['success']);
    }

    public function test_sms_manager_throws_on_invalid_driver()
    {
        $this->expectException(\InvalidArgumentException::class);

        $manager = new SmsManager();
        $manager->driver('invalid_driver_name');
    }

    public function test_africas_talking_driver_with_faked_http()
    {
        Http::fake([
            'https://api.sandbox.africastalking.com/*' => Http::response([
                'SMSMessageData' => [
                    'Message' => 'Sent to 1/1 Total Cost: 0.00',
                    'Recipients' => [
                        [
                            'statusCode' => 101,
                            'number'     => '+251911234567',
                            'status'     => 'Success',
                            'cost'       => '0.00',
                            'messageId'  => 'ATXid_123456',
                        ]
                    ]
                ]
            ], 200),
        ]);

        $driver = new AfricasTalkingSmsDriver(
            username: 'sandbox',
            apiKey: 'fake-api-key',
            defaultFrom: 'SoloPay'
        );

        $result = $driver->send('0911234567', 'Salary ready');

        $this->assertTrue($result['success']);
        $this->assertEquals('africas_talking', $result['provider']);
        $this->assertEquals('ATXid_123456', $result['message_id']);
    }

    public function test_afromessage_driver_with_faked_http()
    {
        Http::fake([
            'https://api.afromessage.com/api/send*' => Http::response([
                'acknowledge' => 'success',
                'response'    => [
                    'id'     => 'msg-uuid-987654',
                    'status' => 'sent',
                ]
            ], 200),
        ]);

        $driver = new AfroMessageSmsDriver(
            token: 'fake-token',
            senderId: 'SoloPay'
        );

        $result = $driver->send('0922334455', 'Salary disbursed');

        $this->assertTrue($result['success']);
        $this->assertEquals('afromessage', $result['provider']);
        $this->assertEquals('msg-uuid-987654', $result['message_id']);
    }
}
