<?php

namespace App\Http\Controllers;

use App\Models\PayrollBatch;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    /**
     * Export complete Master Payroll Register (CSV).
     * Includes all salary components, deductions, tax and pension breakdown.
     */
    public function exportPayrollRegister(Request $request, PayrollBatch $payrollBatch): StreamedResponse
    {
        $this->authorizeAccess($request, $payrollBatch, allowBankOfficer: true);
        $payrollBatch->load('company', 'salaryRecords.employee');

        $company = $payrollBatch->company;
        $month = $payrollBatch->month;
        $filename = "SoloPay_Payroll_Register_{$this->slugify($company->name)}_{$month}.csv";

        return response()->streamDownload(function () use ($payrollBatch, $company) {
            $handle = fopen('php://output', 'w');
            // Write UTF-8 BOM for Microsoft Excel compatibility
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            // Metadata Header
            fputcsv($handle, ['SOLOPAY DIGITAL PAYROLL PLATFORM - MASTER PAYROLL REGISTER']);
            fputcsv($handle, ['Company:', $company->name, 'TIN:', $company->tin_number]);
            fputcsv($handle, ['Payroll Month:', $payrollBatch->month, 'Status:', strtoupper($payrollBatch->status)]);
            fputcsv($handle, ['Batch ID:', $payrollBatch->id, 'Bank Reference:', $payrollBatch->bank_reference ?? 'N/A']);
            fputcsv($handle, []); // Blank separator

            // Table Headers
            fputcsv($handle, [
                '#',
                'Employee Name',
                'Department',
                'Position',
                'Bank Name',
                'Account Number',
                'Basic Salary (ETB)',
                'Transport Allowance (ETB)',
                'Housing Allowance (ETB)',
                'Position Allowance (ETB)',
                'Overtime Pay (ETB)',
                'Bonus (ETB)',
                'Gross Salary (ETB)',
                'Taxable Income (ETB)',
                'Income Tax PAYE (ETB)',
                'Employee Pension 7% (ETB)',
                'Employer Pension 11% (ETB)',
                'Advance Deduction (ETB)',
                'Unpaid Leave Deduction (ETB)',
                'Total Deductions (ETB)',
                'Net Salary (ETB)',
                'Payment Status',
                'Transaction Reference',
            ]);

            $index = 1;
            foreach ($payrollBatch->salaryRecords as $record) {
                $employee = $record->employee;
                fputcsv($handle, [
                    $index++,
                    $employee->full_name ?? 'N/A',
                    $employee->department ?? 'N/A',
                    $employee->position ?? 'N/A',
                    $employee->bank_name ?? 'N/A',
                    $employee->bank_account_number ?? 'N/A',
                    number_format($record->basic_salary, 2, '.', ''),
                    number_format($record->transport_allowance, 2, '.', ''),
                    number_format($record->housing_allowance, 2, '.', ''),
                    number_format($record->position_allowance, 2, '.', ''),
                    number_format($record->overtime_pay, 2, '.', ''),
                    number_format($record->bonus, 2, '.', ''),
                    number_format($record->gross_salary, 2, '.', ''),
                    number_format($record->taxable_income, 2, '.', ''),
                    number_format($record->income_tax, 2, '.', ''),
                    number_format($record->employee_pension, 2, '.', ''),
                    number_format($record->employer_pension, 2, '.', ''),
                    number_format($record->advance_deduction, 2, '.', ''),
                    number_format($record->unpaid_leave_deduction, 2, '.', ''),
                    number_format($record->total_deductions, 2, '.', ''),
                    number_format($record->net_salary, 2, '.', ''),
                    strtoupper($record->payment_status),
                    $record->transaction_reference ?? '—',
                ]);
            }

            // Totals Row
            fputcsv($handle, []);
            fputcsv($handle, [
                'TOTALS',
                '', '', '', '', '',
                number_format($payrollBatch->salaryRecords->sum('basic_salary'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('transport_allowance'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('housing_allowance'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('position_allowance'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('overtime_pay'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('bonus'), 2, '.', ''),
                number_format($payrollBatch->total_gross, 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('taxable_income'), 2, '.', ''),
                number_format($payrollBatch->total_tax, 2, '.', ''),
                number_format($payrollBatch->total_pension, 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('employer_pension'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('advance_deduction'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('unpaid_leave_deduction'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('total_deductions'), 2, '.', ''),
                number_format($payrollBatch->total_net, 2, '.', ''),
                '', '',
            ]);

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Export Ethiopian Revenues Authority (Ministry of Revenues) Schedule A Tax Return (CSV).
     * Proclamation No. 979/2016 statutory filing schedule.
     */
    public function exportEraTaxDeclaration(Request $request, PayrollBatch $payrollBatch): StreamedResponse
    {
        $this->authorizeAccess($request, $payrollBatch);
        $payrollBatch->load('company', 'salaryRecords.employee');

        $company = $payrollBatch->company;
        $month = $payrollBatch->month;
        $filename = "SoloPay_ERA_Tax_ScheduleA_{$this->slugify($company->name)}_{$month}.csv";

        return response()->streamDownload(function () use ($payrollBatch, $company) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            // Statutory Header
            fputcsv($handle, ['FEDERAL DEMOCRATIC REPUBLIC OF ETHIOPIA - MINISTRY OF REVENUES']);
            fputcsv($handle, ['EMPLOYMENT INCOME TAX DECLARATION (SCHEDULE "A")']);
            fputcsv($handle, ['Employer Legal Name:', $company->name]);
            fputcsv($handle, ['Employer Taxpayer Identification No (TIN):', $company->tin_number]);
            fputcsv($handle, ['Tax Period (Month/Year):', $payrollBatch->month]);
            fputcsv($handle, ['Tax Law Reference:', 'Federal Income Tax Proclamation No. 979/2016']);
            fputcsv($handle, []);

            // Columns matching Schedule A requirements
            fputcsv($handle, [
                'Line No',
                'Employee Full Name',
                'Phone Number',
                'Basic Salary (ETB)',
                'Taxable Allowances (ETB)',
                'Overtime & Bonus (ETB)',
                'Total Gross Income (ETB)',
                'Total Taxable Income (ETB)',
                'Income Tax Withheld (ETB)',
            ]);

            $index = 1;
            foreach ($payrollBatch->salaryRecords as $record) {
                $employee = $record->employee;
                $allowances = $record->transport_allowance + $record->housing_allowance + $record->position_allowance;
                $variablePay = $record->overtime_pay + $record->bonus;

                fputcsv($handle, [
                    $index++,
                    $employee->full_name ?? 'N/A',
                    $employee->phone ?? 'N/A',
                    number_format($record->basic_salary, 2, '.', ''),
                    number_format($allowances, 2, '.', ''),
                    number_format($variablePay, 2, '.', ''),
                    number_format($record->gross_salary, 2, '.', ''),
                    number_format($record->taxable_income, 2, '.', ''),
                    number_format($record->income_tax, 2, '.', ''),
                ]);
            }

            fputcsv($handle, []);
            fputcsv($handle, [
                'TOTAL WITHHELD TAX PAYABLE TO ERA',
                '', '',
                number_format($payrollBatch->salaryRecords->sum('basic_salary'), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum(fn($r) => $r->transport_allowance + $r->housing_allowance + $r->position_allowance), 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum(fn($r) => $r->overtime_pay + $r->bonus), 2, '.', ''),
                number_format($payrollBatch->total_gross, 2, '.', ''),
                number_format($payrollBatch->salaryRecords->sum('taxable_income'), 2, '.', ''),
                number_format($payrollBatch->total_tax, 2, '.', ''),
            ]);

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Export POESSA / PSSSA Pension Contribution Schedule (CSV).
     * Private & Public Organizations Employees Social Security Agency filing.
     * Calculates 7% employee + 11% employer = 18% total statutory contributions.
     */
    public function exportPensionSchedule(Request $request, PayrollBatch $payrollBatch): StreamedResponse
    {
        $this->authorizeAccess($request, $payrollBatch);
        $payrollBatch->load('company', 'salaryRecords.employee');

        $company = $payrollBatch->company;
        $month = $payrollBatch->month;
        $filename = "SoloPay_POESSA_Pension_Schedule_{$this->slugify($company->name)}_{$month}.csv";

        return response()->streamDownload(function () use ($payrollBatch, $company) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            fputcsv($handle, ['SOCIAL SECURITY AGENCY (POESSA / PSSSA) - PENSION CONTRIBUTION SCHEDULE']);
            fputcsv($handle, ['Employer Name:', $company->name]);
            fputcsv($handle, ['Employer TIN:', $company->tin_number]);
            fputcsv($handle, ['Contribution Period:', $payrollBatch->month]);
            fputcsv($handle, ['Statutory Rate:', '7% Employee + 11% Employer = 18% Total Pension']);
            fputcsv($handle, []);

            fputcsv($handle, [
                'Line No',
                'Employee Full Name',
                'Department',
                'Basic Salary (ETB)',
                'Employee Contribution 7% (ETB)',
                'Employer Contribution 11% (ETB)',
                'Total Pension Contribution 18% (ETB)',
            ]);

            $index = 1;
            foreach ($payrollBatch->salaryRecords as $record) {
                $employee = $record->employee;
                $totalPensionLine = $record->employee_pension + $record->employer_pension;

                fputcsv($handle, [
                    $index++,
                    $employee->full_name ?? 'N/A',
                    $employee->department ?? 'N/A',
                    number_format($record->basic_salary, 2, '.', ''),
                    number_format($record->employee_pension, 2, '.', ''),
                    number_format($record->employer_pension, 2, '.', ''),
                    number_format($totalPensionLine, 2, '.', ''),
                ]);
            }

            fputcsv($handle, []);
            $totalBasic = $payrollBatch->salaryRecords->sum('basic_salary');
            $totalEmpPension = $payrollBatch->total_pension;
            $totalEmployerPension = $payrollBatch->salaryRecords->sum('employer_pension');
            $grandTotalPension = $totalEmpPension + $totalEmployerPension;

            fputcsv($handle, [
                'GRAND TOTAL CONTRIBUTION PAYABLE',
                '', '',
                number_format($totalBasic, 2, '.', ''),
                number_format($totalEmpPension, 2, '.', ''),
                number_format($totalEmployerPension, 2, '.', ''),
                number_format($grandTotalPension, 2, '.', ''),
            ]);

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Export Bank Bulk Disbursement Schedule (CSV).
     * Formatted for commercial banks in Ethiopia (CBE / Awash Bank bulk salary processing).
     */
    public function exportBankDisbursement(Request $request, PayrollBatch $payrollBatch): StreamedResponse
    {
        $this->authorizeAccess($request, $payrollBatch, allowBankOfficer: true);
        $payrollBatch->load('company', 'salaryRecords.employee');

        $company = $payrollBatch->company;
        $month = $payrollBatch->month;
        $filename = "SoloPay_Bank_Disbursement_{$this->slugify($company->name)}_{$month}.csv";

        return response()->streamDownload(function () use ($payrollBatch, $company) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            fputcsv($handle, ['COMMERCIAL BANK BULK SALARY DISBURSEMENT SCHEDULE']);
            fputcsv($handle, ['Debit Company Name:', $company->name]);
            fputcsv($handle, ['Debit Account Number:', $company->bank_account_number]);
            fputcsv($handle, ['Debit Bank:', $company->bank_name]);
            fputcsv($handle, ['Value Date / Period:', $payrollBatch->month]);
            fputcsv($handle, ['Batch Status:', strtoupper($payrollBatch->status)]);
            fputcsv($handle, ['Batch Reference:', $payrollBatch->bank_reference ?? 'PENDING']);
            fputcsv($handle, []);

            fputcsv($handle, [
                'Record No',
                'Beneficiary Name',
                'Beneficiary Account Number',
                'Beneficiary Bank Name',
                'Net Amount (ETB)',
                'Currency',
                'Payment Reference',
                'Payment Status',
                'Narration / Description',
            ]);

            $index = 1;
            foreach ($payrollBatch->salaryRecords as $record) {
                $employee = $record->employee;
                fputcsv($handle, [
                    $index++,
                    $employee->full_name ?? 'N/A',
                    $employee->bank_account_number ?? 'N/A',
                    $employee->bank_name ?? 'N/A',
                    number_format($record->net_salary, 2, '.', ''),
                    'ETB',
                    $record->transaction_reference ?? "PAY-{$payrollBatch->id}-{$record->id}",
                    strtoupper($record->payment_status),
                    "Salary for {$payrollBatch->month} - {$company->name}",
                ]);
            }

            fputcsv($handle, []);
            fputcsv($handle, [
                'TOTAL DISBURSEMENT AMOUNT',
                '', '', '',
                number_format($payrollBatch->total_net, 2, '.', ''),
                'ETB',
                '', '', '',
            ]);

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Ownership & Role guard.
     * HR can only export their own company's batches.
     * Bank officers can export bank disbursement for any submitted/processed batch.
     */
    private function authorizeAccess(Request $request, PayrollBatch $payrollBatch, bool $allowBankOfficer = false): void
    {
        $user = $request->user();

        if ($allowBankOfficer && $user->role === 'bank_officer') {
            return;
        }

        if ($user->role === 'hr' && $payrollBatch->company_id === $user->company_id) {
            return;
        }

        abort(403, 'You do not have permission to export reports for this payroll batch.');
    }

    private function slugify(string $text): string
    {
        return preg_replace('/[^A-Za-z0-9_]/', '_', str_replace(' ', '_', $text));
    }
}
