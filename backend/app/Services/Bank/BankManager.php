<?php

namespace App\Services\Bank;

use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Services\Bank\Drivers\HttpBankApiDriver;
use App\Services\Bank\Drivers\SimulatedBankDriver;
use InvalidArgumentException;

class BankManager
{
    private array $drivers = [];

    public function driver(?string $name = null): BankGatewayInterface
    {
        $name = $name ?? config('bank.default', 'simulated');

        if (!isset($this->drivers[$name])) {
            $this->drivers[$name] = $this->resolve($name);
        }

        return $this->drivers[$name];
    }

    private function resolve(string $name): BankGatewayInterface
    {
        return match ($name) {
            'simulated' => new SimulatedBankDriver(),
            'cbe', 'awash' => new HttpBankApiDriver(
                provider: $name,
                baseUrl: (string) config("bank.drivers.{$name}.base_url", ''),
                apiKey: (string) config("bank.drivers.{$name}.api_key", ''),
                clientId: (string) config("bank.drivers.{$name}.client_id", ''),
                timeout: (int) config("bank.drivers.{$name}.timeout", 20),
            ),
            default => throw new InvalidArgumentException("Unsupported bank driver [{$name}]. Supported: simulated, cbe, awash."),
        };
    }

    public function transfer(SalaryRecord $record, PayrollBatch $batch, ?string $driver = null): array
    {
        return $this->driver($driver)->transfer($record, $batch);
    }
}
