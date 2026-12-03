# SoloPay Completion & Hardening Plan

This document captures the codebase audit and the step-by-step roadmap to bring **SoloPay** to full production readiness.

### Architectural Decisions
- **Bank Integration**: Build a pluggable `BankGatewayInterface` + `BankManager` (`SimulatedBankDriver` for local/demo + scaffolded commercial bank driver template) so real CBE / Awash Bank APIs can be wired in later via configuration without touching controller logic.
- **Deactivated Employee Lifecycle**: Soft-deactivated employees are excluded from future payroll runs and can be reactivated if rehired, while retaining read-only portal access to their historical payslips (with an optional HR action to revoke login access if needed).

---

## 1. Current Implementation Status Audit

### Completed Core Features
- Multi-role authentication & RBAC (`hr`, `bank_officer`, `admin`, `employee`) via Sanctum + `CheckRole` middleware and `PrivateRoute` guards.
- Company registration (`POST /api/register`) + company settings update.
- Employee CRUD (soft-deactivation) + CSV template download & bulk CSV import with header alias normalization.
- Ethiopian PAYE 7-tier progressive tax calculation (`PayrollCalculator` + `TaxBracketSeeder`) and configurable 7% / 11% pension rates.
- Monthly payroll preview, submission (`YYYY-MM` duplicate protection), bank approval/rejection, and HR resubmission.
- Four compliance & banking CSV exports (Master Payroll Register, ERA Schedule "A", POESSA/PSSSA Pension Schedule, Bank Bulk Disbursement).
- Asynchronous SMS queue job (`SendSalaryDisbursementSms`) with `log`, `africastalking`, and `afromessage` drivers.
- Employee portal with client-side A4 PDF payslip generation (`jsPDF` + `html2canvas`).

### Bugs & Security Gaps (Phase 1)
1. **Cross-Tenant IDOR in `PayrollController::preview()` & `submit()`** — accepted `company_id` from request payload instead of enforcing `auth()->user()->company_id`, and did not validate that `adjustments.*.employee_id` belonged to the HR's company.
2. **Missing `payrollBatch` Relation in `EmployeeController::myProfile()`** — `record.payroll_batch?.month` was `undefined` in `EmployeePortal.jsx` and `PayslipPDF.jsx`.
3. **Employee Email Desync on Update** — `EmployeeController::update()` did not sync `email` / `full_name` to the linked `users` record.
4. **Case-Sensitive Import Path in `EmployeePortal.jsx`** — imported `../components/PayslipPDF` while the folder was named `Components`.
5. **Broken Rollback Migration** — `2026_05_05_104347_create_tax_calculations_table.php` dropped `tax_calculations` instead of `tax_brackets`.
6. **Unencrypted Account Numbers in `TransactionLog`** — `from_account` and `to_account` were stored in plaintext despite `Company` and `Employee` encrypting `bank_account_number`.
7. **React Key Warning in `HRDashboard.jsx`** — unkeyed fragment inside `batches.map(...)`.

---

## 2. Step-by-Step Completion Roadmap

### Phase 1 — Critical Security, Data Integrity & Build Fixes
- [x] **Step 1.1**: Enforce tenant isolation (`$request->user()->company_id`) and company-scoped adjustment validation in `PayrollController::preview()` and `submit()`; block empty-employee submissions (`422`) and return clean `422` when `submit()` is called on an existing `bank_rejected` month.
- [x] **Step 1.2**: Eager-load `salaryRecords.payrollBatch` in `EmployeeController::myProfile()` and `show()`; sync `email` and `full_name` updates to the linked `User` record inside a transaction.
- [x] **Step 1.3**: Rename `frontend/src/Components` -> `frontend/src/components`, fix the React fragment key in `HRDashboard.jsx`, and add Logout + voluntary Change Password navigation across portals (`AdminDashboard`, `HRDashboard`, `BankDashboard`, `EmployeePortal`, `ChangePassword`).
- [x] **Step 1.4**: Fix `down()` in `create_tax_calculations_table.php`, remove the obsolete `.bak` migration, encrypt `from_account`/`to_account` on `TransactionLog` (with `TEXT` column migration for encrypted values), and remove unused `ADMIN_SECRET_KEY`.

### Phase 2 — Complete Partially Implemented Core Workflows
- [x] **Step 2.1**: Update `PayrollController::resubmit()` to accept/preserve variable pay adjustments (`overtime_pay`, `bonus`, `advance_deduction`, `unpaid_leave_deduction`) and guard against negative `net_salary` in `PayrollCalculator` / payroll validation.
- [x] **Step 2.2**: Render `overtime_pay`, `bonus`, `advance_deduction`, `unpaid_leave_deduction`, and `total_deductions` in `EmployeePortal.jsx` and `PayslipPDF.jsx`.
- [x] **Step 2.3**: Add inactive employee listing, reactivation endpoint (`POST /api/employees/{employee}/reactivate`), and optional login access toggle while preserving historical payslip access.
- [x] **Step 2.4**: Add server-side pagination (`paginate`) and search/filtering on employee, payroll batch, and bank history endpoints and dashboards.

### Phase 3 — Pluggable Bank Gateway & Operational Enhancements
- [x] **Step 3.1**: Implement `app/Services/Bank/` (`BankGatewayInterface`, `BankManager`, `SimulatedBankDriver`, and scaffolded commercial bank driver) + `config/bank.php`, supporting per-record status (`paid` / `failed`) and failed-record retry.
- [x] **Step 3.2**: Add draft payroll batch workflow (`POST /api/payroll/draft`, `PUT /api/payroll/{payrollBatch}`, `DELETE /api/payroll/{payrollBatch}`).
- [x] **Step 3.3**: Enforce `companies.status = 'suspended'` restrictions and expand `AdminDashboard.jsx` with tabs for Companies, Audit Logs, and SMS/Transaction monitoring (with SMS retry).

### Phase 4 — Automated Testing, CI/CD & Production Hardening
- [x] **Step 4.1**: Write comprehensive Laravel Feature tests (`AuthAndRbacTest`, `TenantIsolationTest`, `EmployeeLifecycleTest`, `PayrollWorkflowTest`, `ReportExportTest`).
- [x] **Step 4.2**: Add frontend lint/build verification and smoke/component tests.
- [x] **Step 4.3**: Add `.github/workflows/ci.yml` for automated backend + frontend checks on PRs and pushes.
