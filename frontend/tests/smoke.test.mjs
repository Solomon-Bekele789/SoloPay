import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

// Minimal browser globals for SSR smoke rendering
globalThis.localStorage = {
  _store: new Map(),
  getItem(k) { return this._store.has(k) ? this._store.get(k) : null },
  setItem(k, v) { this._store.set(k, String(v)) },
  removeItem(k) { this._store.delete(k) },
  clear() { this._store.clear() },
}
globalThis.window = {
  location: { href: '/' },
  confirm: () => true,
  URL: globalThis.URL,
}

let vite

before(async () => {
  vite = await createServer({
    root: process.cwd(),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  })
})

after(async () => {
  if (vite) await vite.close()
})

test('PayslipTemplate renders formatted month, variable earnings, and deductions', async () => {
  const { PayslipTemplate } = await vite.ssrLoadModule('/src/components/PayslipPDF.jsx')

  const html = renderToStaticMarkup(
    React.createElement(PayslipTemplate, {
      company: 'Habesha Tech PLC',
      user: { name: 'Abebe Girma', email: 'abebe@habeshatech.et' },
      record: {
        id: 1,
        basic_salary: 15000,
        transport_allowance: 2000,
        housing_allowance: 3000,
        position_allowance: 1000,
        overtime_pay: 1500,
        bonus: 2500,
        advance_deduction: 1000,
        unpaid_leave_deduction: 500,
        gross_salary: 25000,
        income_tax: 7250,
        employee_pension: 1050,
        employer_pension: 1650,
        net_salary: 15200,
        payment_status: 'paid',
        transaction_reference: 'PAY-ABC123',
        payroll_batch: { month: '2026-04' },
      },
    })
  )

  assert.match(html, /Habesha Tech PLC/)
  assert.match(html, /April 2026/)
  assert.match(html, /Overtime Pay/)
  assert.match(html, /Bonus/)
  assert.match(html, /Advance Deduction/)
  assert.match(html, /Unpaid Leave Deduction/)
  assert.match(html, /Total Deductions/)
  assert.match(html, /PAY-ABC123/)
})

test('PaginationBar renders page summary and navigation buttons', async () => {
  const { PaginationBar } = await vite.ssrLoadModule('/src/components/PaginationBar.jsx')

  const html = renderToStaticMarkup(
    React.createElement(PaginationBar, {
      meta: { current_page: 2, last_page: 4, total: 55 },
      onPageChange: () => {},
    })
  )

  assert.match(html, /Page.*2.*of.*4/)
  assert.match(html, /55 total records/)
  assert.match(html, /Previous/)
  assert.match(html, /Next/)
})

test('Core pages render cleanly inside MemoryRouter', async () => {
  const pages = [
    ['/src/pages/LandingPage.jsx', '/', /Automated Payroll/],
    ['/src/pages/Login.jsx', '/login', /SoloPay/],
    ['/src/pages/Register.jsx', '/register', /Register Your Company/],
    ['/src/pages/ForgotPassword.jsx', '/forgot-password', /Forgot Password/],
    ['/src/pages/ResetPassword.jsx', '/reset-password?token=abc&email=user@test.et', /Reset Password/],
    ['/src/pages/ChangePassword.jsx', '/change-password', /Change Your Password/],
    ['/src/pages/AdminDashboard.jsx', '/admin/dashboard', /Admin Dashboard/],
    ['/src/pages/BankDashboard.jsx', '/bank/dashboard', /Pending Payroll Requests/],
    ['/src/pages/HRDashboard.jsx', '/hr/dashboard', /Employee Management/],
    ['/src/pages/EmployeePortal.jsx', '/employee/portal', /My Payslips/],
  ]

  globalThis.localStorage.setItem('token', 'test-token')
  globalThis.localStorage.setItem('user', JSON.stringify({
    id: 1,
    name: 'Test User',
    email: 'test@solopay.et',
    role: 'hr',
    company_id: 1,
    company_name: 'SoloPay Test',
    must_change_password: false,
  }))

  for (const [modPath, initialEntry, expectedPattern] of pages) {
    const mod = await vite.ssrLoadModule(modPath)
    const Component = mod.default
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: [initialEntry] },
        React.createElement(Component)
      )
    )
    assert.match(html, expectedPattern, `Expected ${modPath} to match ${expectedPattern}`)
  }
})
