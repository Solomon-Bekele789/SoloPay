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
- [Testing](#testing)
- [Deployment & Operations](#deployment--operations)
- [Security Highlights](#security-highlights)

---

## Key Features

### Role-Based Portals
- **HR Manager (`hr`)**
  - Self-service company registration and company profile/bank account management.
  - Full employee lifecycle management (create, edit, view, soft-deactivate while preserving payroll history).
  - Bulk CSV employee onboarding with alias-normalized header mapping, row-level validation, automatic employee login provisioning, and downloadable CSV template (`GET /api/employees/template`).
  - Interactive monthly payroll preview with per-employee variable adjustments (`overtime_pay`, `bonus`, `advance_deduction`, `unpaid_leave_deduction`).
  - Duplicate-safe monthly payroll submission (`YYYY-MM` uniqueness per company) and recalculation/resubmission flow for bank-rejected batches.
- **Bank Officer (`bank_officer`)**
  - Review pending payroll batches with itemized salary breakdowns.
  - Approve payroll batches to generate batch/per-employee transaction references, log simulated transfers (`transaction_logs`), mark salary records as paid, and dispatch asynchronous SMS alerts.
  - Reject payroll batches with documented reasons so HR can revise and resubmit.
  - Browse processed and rejected payroll history.
- **Administrator (`admin`)**
  - Dedicated dashboard to list, provision, and remove bank officer accounts with safeguards preventing self-deletion or removal of the last active bank officer.
- **Employee (`employee`)**
  - Personal payslip portal showing earnings, statutory deductions, payment status, and transaction references.
  - One-click client-side **A4 PDF payslip export** (`jsPDF` + `html2canvas`).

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

### Asynchronous SMS Notification Pipeline
- Dispatches `SendSalaryDisbursementSms` queued jobs (`tries = 3`, `timeout = 30`) upon payroll approval and logs results to `sms_logs`.
- Pluggable `SmsManager` supporting:
  - `log` — offline/local development logging
  - `africastalking` — Africa's Talking (sandbox & production) with `+251` Ethiopian phone normalization
  - `afromessage` — AfroMessage Ethiopian telco gateway with `+251` normalization

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | PHP `^8.3`, Laravel `^13.0`, Laravel Sanctum `^4.3` |
| **Database & Queue** | MySQL (default; SQLite supported for testing), Laravel Database Queue |
| **Frontend** | React `^19.2`, Vite `^8.0`, React Router DOM `^7.15`, Axios `^1.16` |
| **PDF Export** | `jspdf`, `html2canvas` |
| **Testing & Tooling** | PHPUnit `^12.5`, Laravel Pint, ESLint |

---

## Architecture & Project Structure

```text
SoloPay/
├── backend/                          # Laravel 13 REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/          # Auth, Admin, Company, Employee, Payroll, Bank, Report
│   │   │   └── Middleware/           # CheckRole RBAC middleware
│   │   ├── Jobs/                     # SendSalaryDisbursementSms queued job
│   │   ├── Mail/                     # Employee & Bank Officer welcome mailables
│   │   ├── Models/                   # User, Company, Employee, PayrollBatch, SalaryRecord, TaxBracket, TransactionLog, SmsLog, AuditLog
│   │   └── Services/                 # PayrollCalculator, AuditLogger, Sms/ (SmsManager & drivers)
│   ├── config/
│   │   ├── cors.php                  # FRONTEND_URL-driven CORS origins
│   │   ├── payroll.php               # Pension rates, taxable components, currency (ETB)
│   │   └── sms.php                   # SMS gateway driver configuration
│   ├── database/
│   │   ├── migrations/               # Schema migrations (users, companies, employees, batches, logs, etc.)
│   │   └── seeders/                  # TaxBracketSeeder, BankOfficerSeeder, TestDataSeeder
│   ├── docs/                         # DEPLOYMENT.md, OPERATIONAL.md, BACKUP.md
│   ├── routes/api.php                # API routes grouped by role
│   ├── tests/Unit/                   # PayrollCalculatorTest, EmployeeImportTest, SmsGatewayTest
│   ├── .env.example
│   └── env.production.example
├── frontend/                         # React + Vite SPA
│   ├── src/
│   │   ├── api/axios.js              # Sanctum Bearer token & 401/403 interceptor
│   │   ├── Components/PayslipPDF.jsx # Printable A4 payslip template & PDF hook
│   │   ├── pages/                    # Login, Register, Forgot/Reset/ChangePassword, HRDashboard, BankDashboard, AdminDashboard, EmployeePortal
│   │   └── App.jsx                   # Role-guarded routes & forced password-change guard
│   └── .env.example
└── README.md
```

---

## Getting Started

### Prerequisites

- **PHP** >= 8.3 (with `pdo_mysql` / `pdo_sqlite`, `openssl`, `mbstring`, `tokenizer`, `xml`)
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

Update `backend/.env` with your database credentials:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=solopay
DB_USERNAME=root
DB_PASSWORD=
```

Run migrations and seed Ethiopian tax brackets, default admin/bank officer accounts, and sample companies/payrolls:

```bash
php artisan migrate --seed
```

Start the API server and queue worker (for asynchronous SMS notifications):

```bash
php artisan serve
# In a separate terminal:
php artisan queue:work
```

> **Tip:** You can also use Laravel's `composer run dev` inside `backend/` to launch `php artisan serve`, `queue:listen`, `pail`, and backend Vite concurrently.

### Frontend Setup (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
```

Ensure `frontend/.env` points to your running Laravel API:

```env
VITE_API_URL=http://localhost:8000/api
```

Start the development server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173` (matching the default `FRONTEND_URL` in `backend/.env.example`).

---

## Seeded Test Accounts

Running `php artisan migrate --seed` populates the following accounts via `BankOfficerSeeder` and `TestDataSeeder`:

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin@solopay.et` | `Admin@SoloPay2026!` | Manages bank officer accounts |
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
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin(s) (comma-separated) and login link base URL |
| `PAYROLL_EMPLOYEE_PENSION_RATE` | `7` | Employee pension deduction percentage (on basic salary) |
| `PAYROLL_EMPLOYER_PENSION_RATE` | `11` | Employer pension contribution percentage (on basic salary) |
| `PAYROLL_TAXABLE_COMPONENTS` | `basic_salary,transport_allowance,housing_allowance,position_allowance,overtime_pay,bonus` | Comma-separated salary components included in taxable income |
| `PAYROLL_DEFAULT_CURRENCY` | `ETB` | Default payroll currency |
| `SMS_DRIVER` | `log` | SMS provider: `log`, `africastalking`, or `afromessage` |
| `SMS_SENDER_ID` | `SoloPay` | Default SMS sender ID |
| `AFRICASTALKING_USERNAME` / `AFRICASTALKING_API_KEY` | `sandbox` / empty | Africa's Talking credentials |
| `AFROMESSAGE_TOKEN` / `AFROMESSAGE_SENDER_ID` | empty / `SoloPay` | AfroMessage gateway credentials |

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
- `GET /employees`, `POST /employees`, `GET /employees/{employee}`, `PUT|PATCH /employees/{employee}`, `DELETE /employees/{employee}` — Employee management (soft-deactivation)
- `GET /employees/template` — Download CSV import template
- `POST /employees/import` — Bulk import employees from CSV
- `POST /payroll/preview` — Preview payroll totals & adjustments
- `POST /payroll/submit` — Submit monthly payroll batch (`YYYY-MM`)
- `POST /payroll/{payrollBatch}/resubmit` — Recalculate and resubmit a rejected batch
- `GET /payroll`, `GET /payroll/{payrollBatch}` — List and inspect company payroll batches
- `GET /payroll/{payrollBatch}/export/register` — Master Payroll Register CSV
- `GET /payroll/{payrollBatch}/export/era-tax` — ERA Schedule "A" Tax Return CSV
- `GET /payroll/{payrollBatch}/export/pension` — POESSA / PSSSA Pension Schedule CSV
- `GET /payroll/{payrollBatch}/export/bank-disbursement` — Bank Bulk Disbursement CSV

### Bank Officer Endpoints (`role:bank_officer`)
- `GET /bank/pending` — List submitted payroll batches awaiting review
- `GET /bank/history` — List processed and rejected payroll batches
- `POST /bank/approve/{payrollBatch}` — Approve and process batch disbursement + SMS queue
- `POST /bank/reject/{payrollBatch}` — Reject batch with `rejection_reason`
- `GET /bank/{payrollBatch}/export/disbursement` — Bank Bulk Disbursement CSV
- `GET /bank/{payrollBatch}/export/register` — Master Payroll Register CSV

### Admin Endpoints (`role:admin`)
- `GET /admin/bank-officers` — List bank officer accounts
- `POST /admin/bank-officers` — Create a new bank officer (auto-generates temporary password)
- `DELETE /admin/bank-officers/{user}` — Remove a bank officer account

### Employee Endpoints (`role:employee`)
- `GET /employee/me` — Retrieve authenticated employee's profile and salary records

---

## Testing

The backend includes unit tests covering Ethiopian PAYE brackets and payroll calculations, CSV employee import parsing/validation, and SMS gateway drivers:

```bash
cd backend
php artisan test
```

Frontend linting and production build:

```bash
cd frontend
npm run lint
npm run build
```

---

## Deployment & Operations

Operational guides and production templates are available in `backend/docs/`:

- [Deployment Checklist](backend/docs/DEPLOYMENT.md) — Supervisor & systemd queue worker configuration
- [Operational Notes](backend/docs/OPERATIONAL.md) — Audit logging, encrypted bank accounts, configurable payroll rules, and pagination guidance
- [Backup Strategy](backend/docs/BACKUP.md) — Database backup and restoration strategy
- [Production Environment Template](backend/env.production.example) — Production `.env` baseline

---

## Security Highlights

- **Encryption at Rest**: `bank_account_number` fields on `Company` and `Employee` models use Laravel's `encrypted` cast.
- **Tenant Isolation**: HR endpoints strictly scope queries and mutations to `auth()->user()->company_id` and abort with `403` on cross-company access attempts.
- **Rate Limiting**: Public registration and login/password-reset routes are throttled in `AppServiceProvider`.
- **Audit Logging**: Sensitive operations (employee creation/import/updates/deactivation, company updates, payroll submission/approval/rejection/resubmission, bank officer management) are recorded in `audit_logs` via `AuditLogger`.
- **Forced First-Login Password Change**: Newly provisioned employee and bank officer accounts are flagged with `must_change_password = true`.
