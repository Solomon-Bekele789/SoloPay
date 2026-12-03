# SoloPay — Digital Payroll Integration Platform

SoloPay is a full-stack payroll management, statutory compliance, and bank disbursement platform tailored for Ethiopian organizations and partner banks. It connects company HR teams, reviewing bank officers, system administrators, and employees through dedicated role-based portals.

---

## Table of Contents

- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture & Project Structure](#architecture--project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup (Laravel)](#backend-setup-laravel)
  - [Frontend Setup (React + Vite)](#frontend-setup-react--vite)
- [Seeded Test Accounts](#seeded-test-accounts)
- [Configuration](#configuration)
- [API Reference](#api-reference)
- [Testing & CI](#testing--ci)
- [Deployment & Operations](#deployment--operations)
- [Security Highlights](#security-highlights)

---

## Key Features

### Role-Based Portals
- **HR Manager (`hr`)**
  - Self-service company registration and company profile/bank account management.
  - Full employee lifecycle management: create, edit (with automatic user account email/name sync), soft-deactivate (preserving historical read-only payslips), reactivate rehired employees, and revoke/restore portal login access.
  - Full employee lifecycle management: create, edit (with automatic user account email/name sync), soft-deactivate (preserving historical read-only payslips), reactivate rehired employees, and revoke/restore portal login access.
  - Bulk CSV employee onboarding with alias-normalized header mapping, row-level validation, automatic employee login provisioning, and downloadable CSV template (`GET /api/employees/template`).
  - Monthly payroll **drafts** (`save`, `resume`, `update`, `delete`), interactive payroll preview with variable adjustments (`overtime_pay`, `bonus`, `advance_deduction`, `unpaid_leave_deduction`), negative net pay guards, duplicate-safe submission (`YYYY-MM` uniqueness per company), and recalculation/resubmission preserving or updating adjustments on bank-rejected batches.
  - Server-side paginated and searchable employee and payroll batch tables.
  - Monthly payroll **drafts** (`save`, `resume`, `update`, `delete`), interactive payroll preview with variable adjustments (`overtime_pay`, `bonus`, `advance_deduction`, `unpaid_leave_deduction`), negative net pay guards, duplicate-safe submission (`YYYY-MM` uniqueness per company), and recalculation/resubmission preserving or updating adjustments on bank-rejected batches.
  - Server-side paginated and searchable employee and payroll batch tables.
- **Bank Officer (`bank_officer`)**
  - Paginated, searchable queues for pending payroll batches and historical processed/rejected batches.
  - Approve payroll batches through a pluggable bank disbursement gateway (`BankManager`), supporting per-record `paid`/`failed` statuses, retrying failed transfers (`POST /api/bank/retry/{payrollBatch}`), logging transfers in `transaction_logs`, and dispatching asynchronous SMS alerts.
  - Paginated, searchable queues for pending payroll batches and historical processed/rejected batches.
  - Approve payroll batches through a pluggable bank disbursement gateway (`BankManager`), supporting per-record `paid`/`failed` statuses, retrying failed transfers (`POST /api/bank/retry/{payrollBatch}`), logging transfers in `transaction_logs`, and dispatching asynchronous SMS alerts.
  - Reject payroll batches with documented reasons so HR can revise and resubmit.
- **Administrator (`admin`)**
  - Manage bank officer accounts (list, provision, delete with safeguards against self-deletion or removing the last active officer).
  - Manage registered companies (search, filter, activate/suspend with enforcement blocking HR mutations while suspended).
  - Inspect paginated **Audit Logs**, **SMS Logs** (with manual retry for pending/failed SMS), and **Transaction Logs** (with masked account numbers).
  - Manage bank officer accounts (list, provision, delete with safeguards against self-deletion or removing the last active officer).
  - Manage registered companies (search, filter, activate/suspend with enforcement blocking HR mutations while suspended).
  - Inspect paginated **Audit Logs**, **SMS Logs** (with manual retry for pending/failed SMS), and **Transaction Logs** (with masked account numbers).
- **Employee (`employee`)**
  - Personal payslip portal showing formatted pay periods, full earnings and deductions breakdowns (including overtime, bonus, advances, and unpaid leave), payment status, and transaction references.
  - On-demand client-side **A4 PDF payslip export** (lazy-loaded `jsPDF` + `html2canvas`).
  - Personal payslip portal showing formatted pay periods, full earnings and deductions breakdowns (including overtime, bonus, advances, and unpaid leave), payment status, and transaction references.
  - On-demand client-side **A4 PDF payslip export** (lazy-loaded `jsPDF` + `html2canvas`).

### Ethiopian Payroll & Compliance Engine
- **Progressive PAYE Calculation (`App\Services\PayrollCalculator`)**: Implements Ethiopia's 7-tier progressive employment income tax brackets (Proclamation No. 979/2016) via the `tax_brackets` table, with automatic statutory fallback.
- **Configurable Pension & Taxable Components (`backend/config/payroll.php`)**:
  - Employee pension rate (default `7%` of basic salary) and employer pension rate (default `11%` of basic salary).
  - Environment-configurable taxable salary components (`PAYROLL_TAXABLE_COMPONENTS`).
- **One-Click Compliance & Bank CSV Exports (`ReportController`)** (UTF-8 BOM formatted for Excel):
  - **Master Payroll Register** — complete breakdown of allowances, variable pay, tax, pension, deductions, and net pay.
  - **ERA / Ministry of Revenues Schedule "A" Tax Return** — monthly employment income tax declaration.
  - **POESSA / PSSSA Pension Schedule** — 7% employee + 11% employer (18% total) contribution schedule.
  - **Commercial Bank Bulk Disbursement File** — beneficiary accounts, net ETB amounts, references, and narrations.

### Pluggable Bank & SMS Gateways
- **Bank Disbursement (`App\Services\Bank\BankManager`)**:
  - `simulated` — local/demo simulated transfers
  - `cbe` / `awash` — HTTP API driver (`HttpBankApiDriver`) ready for commercial bank credentials
- **Asynchronous SMS (`SendSalaryDisbursementSms` + `SmsManager`)**:
  - Queued job (`tries = 3`, `timeout = 30`) supporting `log`, `africastalking`, and `afromessage` drivers with `+251` Ethiopian phone normalization.
### Pluggable Bank & SMS Gateways
- **Bank Disbursement (`App\Services\Bank\BankManager`)**:
  - `simulated` — local/demo simulated transfers
  - `cbe` / `awash` — HTTP API driver (`HttpBankApiDriver`) ready for commercial bank credentials
- **Asynchronous SMS (`SendSalaryDisbursementSms` + `SmsManager`)**:
  - Queued job (`tries = 3`, `timeout = 30`) supporting `log`, `africastalking`, and `afromessage` drivers with `+251` Ethiopian phone normalization.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | PHP `^8.3`, Laravel `^13.0`, Laravel Sanctum `^4.3` |
| **Database & Queue** | MySQL (default; SQLite supported for testing), Laravel Database Queue |
| **Frontend** | React `^19.2`, Vite `^8.0`, React Router DOM `^7.15`, Axios `^1.16` |
| **PDF Export** | `jspdf`, `html2canvas` (dynamically imported on demand) |
| **Testing & CI** | PHPUnit `^12.5`, Node Test Runner + Vite SSR smoke tests, ESLint, GitHub Actions |
| **PDF Export** | `jspdf`, `html2canvas` (dynamically imported on demand) |
| **Testing & CI** | PHPUnit `^12.5`, Node Test Runner + Vite SSR smoke tests, ESLint, GitHub Actions |

---

## Architecture & Project Structure

```text
SoloPay/
├── .github/workflows/ci.yml          # Automated backend & frontend CI pipeline
├── .github/workflows/ci.yml          # Automated backend & frontend CI pipeline
├── backend/                          # Laravel 13 REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/          # Auth, Admin, Company, Employee, Payroll, Bank, Report
│   │   │   └── Middleware/           # CheckRole, CheckActiveCompany
│   │   │   └── Middleware/           # CheckRole, CheckActiveCompany
│   │   ├── Jobs/                     # SendSalaryDisbursementSms queued job
│   │   ├── Mail/                     # Employee & Bank Officer welcome mailables
│   │   ├── Models/                   # User, Company, Employee, PayrollBatch, SalaryRecord, TaxBracket, TransactionLog, SmsLog, AuditLog
│   │   └── Services/
│   │       ├── Bank/                 # BankGatewayInterface, BankManager & drivers
│   │       ├── Sms/                  # SmsGatewayInterface, SmsManager & drivers
│   │       ├── PayrollCalculator.php
│   │       └── AuditLogger.php
│   ├── config/                       # bank.php, cors.php, payroll.php, sms.php
│   │   └── Services/
│   │       ├── Bank/                 # BankGatewayInterface, BankManager & drivers
│   │       ├── Sms/                  # SmsGatewayInterface, SmsManager & drivers
│   │       ├── PayrollCalculator.php
│   │       └── AuditLogger.php
│   ├── config/                       # bank.php, cors.php, payroll.php, sms.php
│   ├── database/
│   │   ├── migrations/               # Schema migrations
│   │   ├── migrations/               # Schema migrations
│   │   └── seeders/                  # TaxBracketSeeder, BankOfficerSeeder, TestDataSeeder
│   ├── docs/                         # DEPLOYMENT.md, OPERATIONAL.md, BACKUP.md
│   ├── routes/api.php                # Role-grouped API routes
│   ├── tests/                        # Unit & Feature test suites
│   ├── routes/api.php                # Role-grouped API routes
│   ├── tests/                        # Unit & Feature test suites
│   ├── .env.example
│   └── env.production.example
├── docs/COMPLETION_PLAN.md           # Implementation & hardening roadmap
├── docs/COMPLETION_PLAN.md           # Implementation & hardening roadmap
├── frontend/                         # React + Vite SPA
│   ├── src/
│   │   ├── api/axios.js              # Sanctum Bearer token & 401/403 interceptor
│   │   ├── components/               # PayslipPDF.jsx, PaginationBar.jsx
│   │   ├── hooks/usePayslipPDF.js    # Lazy PDF export hook
│   │   ├── pages/                    # LandingPage, Login, Register, Forgot/Reset/ChangePassword, HRDashboard, BankDashboard, AdminDashboard, EmployeePortal
│   │   └── App.jsx                   # Role-guarded routes & forced password-change guard
│   ├── tests/smoke.test.mjs          # Component & page SSR smoke tests
│   ├── tests/smoke.test.mjs          # Component & page SSR smoke tests
│   └── .env.example
└── README.md
```

---

## Getting Started

### Prerequisites

- **PHP** >= 8.3 (with `pdo_mysql`, `pdo_sqlite`, `openssl`, `mbstring`, `tokenizer`, `xml`)
- **PHP** >= 8.3 (with `pdo_mysql`, `pdo_sqlite`, `openssl`, `mbstring`, `tokenizer`, `xml`)
- **Composer**
- **Node.js** & **npm**
- **MySQL** 8.x (or compatible MariaDB / SQLite for local testing)

### Backend Setup (Laravel)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Update `backend/.env` with your database credentials, then run migrations and seeders:
Update `backend/.env` with your database credentials, then run migrations and seeders:

```bash
php artisan migrate --seed
```

Start the API server and queue worker (for asynchronous SMS notifications):

```bash
php artisan serve
# In a separate terminal:
php artisan queue:work
```

### Frontend Setup (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
```

Ensure `frontend/.env` points to your running Laravel API (`VITE_API_URL=http://localhost:8000/api`) and start the dev server:
Ensure `frontend/.env` points to your running Laravel API (`VITE_API_URL=http://localhost:8000/api`) and start the dev server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`.
The frontend will be available at `http://localhost:5173`.

---

## Seeded Test Accounts

Running `php artisan migrate --seed` populates the following local test accounts via `BankOfficerSeeder` and `TestDataSeeder`:
Running `php artisan migrate --seed` populates the following local test accounts via `BankOfficerSeeder` and `TestDataSeeder`:

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin@solopay.et` | `Admin@SoloPay2026!` | Manages bank officers, companies & system logs |
| **Admin** | `admin@solopay.et` | `Admin@SoloPay2026!` | Manages bank officers, companies & system logs |
| **Bank Officer** | `officer@cbe.et` | `Bank@SoloPay2026!` | Reviews/approves/rejects submitted batches |
| **HR Manager (Habesha Tech)** | `hr@habeshatech.et` | `HRPassword123!` | Has 1 processed batch (`2026-04`) & 1 submitted batch (`2026-05`) |
| **HR Manager (Selam Trading)** | `hr@selamtrading.et` | `HRPassword123!` | Has 1 rejected batch (`2026-04`) to test resubmission |
| **Employees (All 8 seeded)** | e.g. `abebe.girma@habeshatech.et` | `Employee123!` | View paid payslips & download PDF |

> **Security Notice:** Change all default passwords immediately before deploying to any shared or production environment.

---

## Configuration

Key environment variables in `backend/.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_ENABLE_DEMO` (frontend) | `false` (`true` in local `.env`) | Shows/hides the "Try Live Demo" multi-role switcher on the landing page |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin(s) and password-reset / welcome-email base URL |
| `PAYROLL_EMPLOYEE_PENSION_RATE` | `7` | Employee pension deduction percentage (on basic salary) |
| `PAYROLL_EMPLOYER_PENSION_RATE` | `11` | Employer pension contribution percentage (on basic salary) |
| `PAYROLL_TAXABLE_COMPONENTS` | `basic_salary,transport_allowance,housing_allowance,position_allowance,overtime_pay,bonus` | Comma-separated taxable salary components |
| `PAYROLL_TAXABLE_COMPONENTS` | `basic_salary,transport_allowance,housing_allowance,position_allowance,overtime_pay,bonus` | Comma-separated taxable salary components |
| `PAYROLL_DEFAULT_CURRENCY` | `ETB` | Default payroll currency |
| `BANK_DRIVER` | `simulated` | Bank disbursement driver: `simulated`, `cbe`, or `awash` |
| `BANK_DRIVER` | `simulated` | Bank disbursement driver: `simulated`, `cbe`, or `awash` |
| `SMS_DRIVER` | `log` | SMS provider: `log`, `africastalking`, or `afromessage` |
| `SMS_SENDER_ID` | `SoloPay` | Default SMS sender ID |

---

## API Reference

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>` (Laravel Sanctum).

### Public & Account Endpoints
- `POST /register` — Register a company and HR manager account (rate limited: 3/min per IP)
- `POST /login` — Authenticate and receive a Sanctum token (rate limited: 5/min per email + IP)
- `POST /forgot-password` / `POST /reset-password` — Password recovery flow
- `POST /logout` — Revoke current access token (`auth:sanctum`)
- `GET /me` — Current authenticated user profile (`auth:sanctum`)
- `POST /change-password` — Change password and clear `must_change_password` flag (`auth:sanctum`)

### HR Endpoints (`role:hr`)
- `GET /companies`, `GET /companies/{company}`, `PUT|PATCH /companies/{company}` — View & update own company
- `GET /employees`, `GET /employees/{employee}`, `GET /employees/template` — Paginated employee list (`?status=`, `?search=`), detail, CSV template
- `POST /employees`, `POST /employees/import`, `PUT|PATCH /employees/{employee}`, `DELETE /employees/{employee}`, `POST /employees/{employee}/reactivate`, `POST /employees/{employee}/toggle-login` — Employee lifecycle management (requires active company)
- `POST /payroll/preview`, `GET /payroll`, `GET /payroll/{payrollBatch}` — Preview calculations and inspect paginated batches
- `POST /payroll/draft`, `PUT /payroll/{payrollBatch}`, `DELETE /payroll/{payrollBatch}`, `POST /payroll/submit`, `POST /payroll/{payrollBatch}/resubmit` — Draft, submit, and resubmit payroll batches (requires active company)
- `GET /payroll/{payrollBatch}/export/{register|era-tax|pension|bank-disbursement}` — Compliance & banking CSV exports
- `GET /employees`, `GET /employees/{employee}`, `GET /employees/template` — Paginated employee list (`?status=`, `?search=`), detail, CSV template
- `POST /employees`, `POST /employees/import`, `PUT|PATCH /employees/{employee}`, `DELETE /employees/{employee}`, `POST /employees/{employee}/reactivate`, `POST /employees/{employee}/toggle-login` — Employee lifecycle management (requires active company)
- `POST /payroll/preview`, `GET /payroll`, `GET /payroll/{payrollBatch}` — Preview calculations and inspect paginated batches
- `POST /payroll/draft`, `PUT /payroll/{payrollBatch}`, `DELETE /payroll/{payrollBatch}`, `POST /payroll/submit`, `POST /payroll/{payrollBatch}/resubmit` — Draft, submit, and resubmit payroll batches (requires active company)
- `GET /payroll/{payrollBatch}/export/{register|era-tax|pension|bank-disbursement}` — Compliance & banking CSV exports

### Bank Officer Endpoints (`role:bank_officer`)
- `GET /bank/pending`, `GET /bank/history` — Paginated, searchable submitted and historical batches
- `POST /bank/approve/{payrollBatch}`, `POST /bank/reject/{payrollBatch}`, `POST /bank/retry/{payrollBatch}` — Process disbursement, reject with reason, or retry failed transfers
- `GET /bank/{payrollBatch}/export/{disbursement|register}` — Bank disbursement & payroll register CSV exports
- `GET /bank/pending`, `GET /bank/history` — Paginated, searchable submitted and historical batches
- `POST /bank/approve/{payrollBatch}`, `POST /bank/reject/{payrollBatch}`, `POST /bank/retry/{payrollBatch}` — Process disbursement, reject with reason, or retry failed transfers
- `GET /bank/{payrollBatch}/export/{disbursement|register}` — Bank disbursement & payroll register CSV exports

### Admin Endpoints (`role:admin`)
- `GET /admin/bank-officers`, `POST /admin/bank-officers`, `DELETE /admin/bank-officers/{user}` — Bank officer account management
- `GET /admin/companies`, `POST /admin/companies/{company}/toggle-status` — Company oversight and suspension/activation
- `GET /admin/audit-logs`, `GET /admin/sms-logs`, `POST /admin/sms-logs/{smsLog}/retry`, `GET /admin/transaction-logs` — System audit, SMS retry, and masked transaction monitoring
- `GET /admin/bank-officers`, `POST /admin/bank-officers`, `DELETE /admin/bank-officers/{user}` — Bank officer account management
- `GET /admin/companies`, `POST /admin/companies/{company}/toggle-status` — Company oversight and suspension/activation
- `GET /admin/audit-logs`, `GET /admin/sms-logs`, `POST /admin/sms-logs/{smsLog}/retry`, `GET /admin/transaction-logs` — System audit, SMS retry, and masked transaction monitoring

### Employee Endpoints (`role:employee`)
- `GET /employee/me` — Retrieve authenticated employee's profile and salary records with payroll batch periods
- `GET /employee/me` — Retrieve authenticated employee's profile and salary records with payroll batch periods

---

## Testing & CI
## Testing & CI

Backend unit & feature test suites:
Backend unit & feature test suites:

```bash
cd backend
php vendor/bin/phpunit --no-coverage
php vendor/bin/phpunit --no-coverage
```

Frontend ESLint, SSR smoke tests, and production build:
Frontend ESLint, SSR smoke tests, and production build:

```bash
cd frontend
npm run lint
npm test
npm test
npm run build
```

GitHub Actions automatically runs both backend and frontend suites on pushes and pull requests via [.github/workflows/ci.yml](.github/workflows/ci.yml).

GitHub Actions automatically runs both backend and frontend suites on pushes and pull requests via [.github/workflows/ci.yml](.github/workflows/ci.yml).

---

## Deployment & Operations

Operational guides and production templates are available in `backend/docs/`:

- [Deployment Checklist](backend/docs/DEPLOYMENT.md) — Supervisor & systemd queue worker configuration
- [AWS Deployment Guide](backend/docs/AWS_DEPLOYMENT.md) — EC2/Lightsail Nginx + PHP-FPM + SSL + Portfolio Demo & SaaS transition
- [Operational Notes](backend/docs/OPERATIONAL.md) — Audit logging, encrypted bank accounts, configurable payroll rules, and pagination guidance
- [Backup Strategy](backend/docs/BACKUP.md) — Database backup and restoration strategy
- [Production Environment Template](backend/env.production.example) — Production `.env` baseline

---

## Security Highlights

- **Encryption at Rest**: `bank_account_number` (`Company`, `Employee`) and `from_account` / `to_account` (`TransactionLog`) use Laravel's `encrypted` cast backed by `TEXT` columns.
- **Tenant Isolation**: HR endpoints strictly scope queries, adjustments, and mutations to `auth()->user()->company_id` and abort with `403` on cross-company access attempts.
- **Suspended Company Enforcement**: `CheckActiveCompany` middleware blocks HR mutations (`403`) when a company is suspended.
- **Encryption at Rest**: `bank_account_number` (`Company`, `Employee`) and `from_account` / `to_account` (`TransactionLog`) use Laravel's `encrypted` cast backed by `TEXT` columns.
- **Tenant Isolation**: HR endpoints strictly scope queries, adjustments, and mutations to `auth()->user()->company_id` and abort with `403` on cross-company access attempts.
- **Suspended Company Enforcement**: `CheckActiveCompany` middleware blocks HR mutations (`403`) when a company is suspended.
- **Rate Limiting**: Public registration and login/password-reset routes are throttled in `AppServiceProvider`.
- **Audit Logging**: Sensitive operations are recorded in `audit_logs` via `AuditLogger`.
- **Audit Logging**: Sensitive operations are recorded in `audit_logs` via `AuditLogger`.
- **Forced First-Login Password Change**: Newly provisioned employee and bank officer accounts are flagged with `must_change_password = true`.
