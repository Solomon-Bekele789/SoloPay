import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

function HRDashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const companyId = user.company_id

  const [activeTab, setActiveTab] = useState('employees')
  const [employees, setEmployees] = useState([])
  const [batches, setBatches] = useState([])
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [showAddEmployee, setShowAddEmployee] = useState(false)
  const [employeeForm, setEmployeeForm] = useState({
    full_name: '', email: '', phone: '',
    position: '', department: '',
    bank_name: '', bank_account_number: '',
    basic_salary: '', transport_allowance: '0',
    housing_allowance: '0', position_allowance: '0',
  })

  useEffect(() => { fetchEmployees() }, [])

  const fetchEmployees = async () => {
    try {
      // Backend scopes to authenticated user's company — no query param needed (fix 3.4)
      const res = await api.get('/employees')
      setEmployees(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const fetchBatches = async () => {
    try {
      // Backend scopes to authenticated user's company — no query param needed (fix 3.4)
      const res = await api.get('/payroll')
      setBatches(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    if (tab === 'payroll') fetchBatches()
  }

  const handleEmployeeChange = (e) => {
    setEmployeeForm({ ...employeeForm, [e.target.name]: e.target.value })
  }

  const handleAddEmployee = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/employees', employeeForm)
      setMessage(`✅ Employee ${employeeForm.full_name} added successfully! Their login credentials will be sent to ${employeeForm.email}.`)
      setShowAddEmployee(false)
      setEmployeeForm({
        full_name: '', email: '', phone: '',
        position: '', department: '', bank_name: '',
        bank_account_number: '', basic_salary: '',
        transport_allowance: '0', housing_allowance: '0',
        position_allowance: '0',
      })
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to add employee')
    } finally {
      setLoading(false)
    }
  }

  const handlePreviewPayroll = async () => {
    setLoading(true)
    try {
      const res = await api.post('/payroll/preview', { company_id: companyId })
      setPreview(res.data)
      setActiveTab('preview')
    } catch (err) {
      setMessage('Failed to load payroll preview')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitPayroll = async () => {
    // Send month as YYYY-MM for reliable server-side deduplication (fix 3.2)
    // e.g. "2026-05" instead of locale-dependent "May 2026"
    const now = new Date()
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    setLoading(true)
    try {
      await api.post('/payroll/submit', { company_id: companyId, month })
      setMessage('✅ Payroll submitted to bank successfully!')
      setPreview(null)
      setActiveTab('payroll')
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Submission failed')
    } finally {
      setLoading(false)
    }
  }

  const handleResubmitPayroll = async (batch) => {
    if (!window.confirm(`Resubmit the ${formatMonth(batch.month)} payroll to the bank?`)) return
    setLoading(true)
    try {
      await api.post(`/payroll/${batch.id}/resubmit`)
      setMessage(`✅ ${formatMonth(batch.month)} payroll resubmitted successfully! The bank will review it again.`)
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Resubmission failed')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.clear()
    navigate('/login')
  }

  // Format stored "YYYY-MM" month to readable "May 2026" for display
  const formatMonth = (month) => {
    try {
      const [year, m] = month.split('-')
      return new Date(year, m - 1).toLocaleString('default', { month: 'long', year: 'numeric' })
    } catch {
      return month
    }
  }

  return (
    <div style={s.wrap}>
      {/* Sidebar */}
      <div style={s.sidebar}>
        <div style={s.sideTop}>
          <div style={s.logo}>💳</div>
          <div style={s.logoText}>SoloPay</div>
          <div style={s.userInfo}>
            <div style={s.userAvatar}>👤</div>
            <div>
              <div style={s.userName}>{user.name}</div>
              <div style={s.userRole}>HR Manager</div>
            </div>
          </div>
        </div>
        <nav style={s.nav}>
          {[
            { key: 'employees', icon: '👥', label: 'Employees' },
            { key: 'payroll', icon: '💰', label: 'Payroll History' },
            { key: 'preview', icon: '📋', label: 'Run Payroll' },
          ].map(item => (
            <button
              key={item.key}
              style={{ ...s.navBtn, ...(activeTab === item.key ? s.navBtnActive : {}) }}
              onClick={() => handleTabChange(item.key)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button style={s.logoutBtn} onClick={handleLogout}>🚪 Logout</button>
      </div>

      {/* Main content */}
      <div style={s.main}>
        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.pageTitle}>
              {activeTab === 'employees' && 'Employee Management'}
              {activeTab === 'payroll' && 'Payroll History'}
              {activeTab === 'preview' && 'Run Payroll'}
            </h1>
            <p style={s.pageSub}>
              {activeTab === 'employees' && `${employees.length} active employees`}
              {activeTab === 'payroll' && `${batches.length} payroll batches`}
              {activeTab === 'preview' && 'Preview and submit payroll to bank'}
            </p>
          </div>
          {activeTab === 'employees' && (
            <button style={s.primaryBtn} onClick={() => setShowAddEmployee(!showAddEmployee)}>
              + Add Employee
            </button>
          )}
          {activeTab === 'employees' && employees.length > 0 && (
            <button style={s.secondaryBtn} onClick={handlePreviewPayroll} disabled={loading}>
              {loading ? 'Loading...' : '💰 Run Payroll'}
            </button>
          )}
        </div>

        {/* Message */}
        {message && (
          <div style={s.messageBox}>
            {message}
            <button style={s.closeMsg} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {/* Add Employee Form */}
        {showAddEmployee && (
          <div style={s.formCard}>
            <h3 style={s.formTitle}>Add New Employee</h3>
            <form onSubmit={handleAddEmployee}>
              <div style={s.formGrid}>
                {[
                  { name: 'full_name', label: 'Full Name', placeholder: 'Abebe Kebede' },
                  { name: 'email', label: 'Email', placeholder: 'abebe@company.com', type: 'email' },
                  { name: 'phone', label: 'Phone', placeholder: '+251 91 234 5678' },
                  { name: 'position', label: 'Position', placeholder: 'Software Engineer' },
                  { name: 'department', label: 'Department', placeholder: 'Engineering' },
                  { name: 'bank_name', label: 'Bank Name', placeholder: 'CBE' },
                  { name: 'bank_account_number', label: 'Account Number', placeholder: '1000123456789' },
                  { name: 'basic_salary', label: 'Basic Salary (ETB)', placeholder: '15000', type: 'number' },
                  { name: 'transport_allowance', label: 'Transport Allowance', placeholder: '0', type: 'number' },
                  { name: 'housing_allowance', label: 'Housing Allowance', placeholder: '0', type: 'number' },
                ].map(field => (
                  <div key={field.name} style={s.field}>
                    <label style={s.label}>{field.label}</label>
                    <input
                      style={s.input}
                      type={field.type || 'text'}
                      name={field.name}
                      value={employeeForm[field.name]}
                      onChange={handleEmployeeChange}
                      placeholder={field.placeholder}
                      required={!['transport_allowance','housing_allowance'].includes(field.name)}
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                <button style={s.primaryBtn} type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Employee'}
                </button>
                <button style={s.cancelBtn} type="button" onClick={() => setShowAddEmployee(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Employees Tab */}
        {activeTab === 'employees' && (
          <div style={s.card}>
            {employees.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>👥</div>
                <p>No employees yet. Add your first employee above.</p>
              </div>
            ) : (
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Name', 'Position', 'Department', 'Bank', 'Basic Salary', 'Status'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.map(emp => (
                    <tr key={emp.id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.empName}>{emp.full_name}</div>
                        <div style={s.empEmail}>{emp.email}</div>
                      </td>
                      <td style={s.td}>{emp.position}</td>
                      <td style={s.td}>{emp.department}</td>
                      <td style={s.td}>{emp.bank_name}</td>
                      <td style={s.td}>ETB {Number(emp.basic_salary).toLocaleString()}</td>
                      <td style={s.td}>
                        <span style={s.badge}>{emp.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Payroll History Tab */}
        {activeTab === 'payroll' && (
          <div style={s.card}>
            {batches.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>💰</div>
                <p>No payroll submitted yet. Go to Employees and click Run Payroll.</p>
              </div>
            ) : (
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Month', 'Total Gross', 'Total Tax', 'Total Net', 'Status', 'Date', 'Action'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batches.map(batch => (
                    <>
                      <tr key={batch.id} style={s.tr}>
                        <td style={s.td}>{formatMonth(batch.month)}</td>
                        <td style={s.td}>ETB {Number(batch.total_gross).toLocaleString()}</td>
                        <td style={s.td}>ETB {Number(batch.total_tax).toLocaleString()}</td>
                        <td style={s.td}>ETB {Number(batch.total_net).toLocaleString()}</td>
                        <td style={s.td}>
                          <span style={{
                            ...s.badge,
                            background: batch.status === 'processed' ? '#e1f5ee'
                              : batch.status === 'bank_rejected' ? '#fcebeb' : '#faeeda',
                            color: batch.status === 'processed' ? '#085041'
                              : batch.status === 'bank_rejected' ? '#791f1f' : '#633806',
                          }}>{batch.status}</span>
                        </td>
                        <td style={s.td}>{new Date(batch.created_at).toLocaleDateString()}</td>
                        <td style={s.td}>
                          {batch.status === 'bank_rejected' && (
                            <button
                              style={s.resubmitBtn}
                              onClick={() => handleResubmitPayroll(batch)}
                              disabled={loading}
                            >
                              🔄 Resubmit
                            </button>
                          )}
                        </td>
                      </tr>
                      {/* Rejection reason banner — shown inline below the rejected row */}
                      {batch.status === 'bank_rejected' && batch.rejection_reason && (
                        <tr key={`reject-${batch.id}`}>
                          <td colSpan={7} style={s.rejectionRow}>
                            <span style={s.rejectionIcon}>❌</span>
                            <strong>Rejection reason:</strong> {batch.rejection_reason}
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Payroll Preview Tab */}
        {activeTab === 'preview' && (
          <div>
            {!preview ? (
              <div style={s.card}>
                <div style={s.empty}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
                  <p>Go to Employees tab and click Run Payroll to preview.</p>
                </div>
              </div>
            ) : (
              <div>
                {/* Summary cards */}
                <div style={s.statsRow}>
                  {[
                    { label: 'Total Gross', value: `ETB ${Number(preview.total_gross).toLocaleString()}`, color: '#0f3460' },
                    { label: 'Total Tax', value: `ETB ${Number(preview.total_tax).toLocaleString()}`, color: '#e53e3e' },
                    { label: 'Total Pension', value: `ETB ${Number(preview.total_pension).toLocaleString()}`, color: '#BA7517' },
                    { label: 'Total Net Pay', value: `ETB ${Number(preview.total_net).toLocaleString()}`, color: '#085041' },
                  ].map(stat => (
                    <div key={stat.label} style={s.statCard}>
                      <div style={{ ...s.statValue, color: stat.color }}>{stat.value}</div>
                      <div style={s.statLabel}>{stat.label}</div>
                    </div>
                  ))}
                </div>

                {/* Employee breakdown */}
                <div style={s.card}>
                  <table style={s.table}>
                    <thead>
                      <tr>
                        {['Employee', 'Gross', 'Income Tax', 'Pension', 'Net Pay'].map(h => (
                          <th key={h} style={s.th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.employees.map(emp => (
                        <tr key={emp.employee_id} style={s.tr}>
                          <td style={s.td}>
                            <div style={s.empName}>{emp.full_name}</div>
                            <div style={s.empEmail}>{emp.bank_name} · {emp.bank_account}</div>
                          </td>
                          <td style={s.td}>ETB {Number(emp.gross_salary).toLocaleString()}</td>
                          <td style={s.td}>ETB {Number(emp.income_tax).toLocaleString()}</td>
                          <td style={s.td}>ETB {Number(emp.employee_pension).toLocaleString()}</td>
                          <td style={s.td}><strong>ETB {Number(emp.net_salary).toLocaleString()}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ padding: '16px', borderTop: '1px solid #f0f0f0', display: 'flex', gap: '12px' }}>
                    <button style={s.primaryBtn} onClick={handleSubmitPayroll} disabled={loading}>
                      {loading ? 'Submitting...' : '🚀 Submit to Bank'}
                    </button>
                    <button style={s.cancelBtn} onClick={() => setPreview(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const s = {
  wrap: { display: 'flex', minHeight: '100vh', background: '#f5f6fa' },
  sidebar: {
    width: '240px', background: 'linear-gradient(180deg, #1a1a2e 0%, #0f3460 100%)',
    display: 'flex', flexDirection: 'column', padding: '24px 16px', flexShrink: 0,
  },
  sideTop: { marginBottom: '32px' },
  logo: { fontSize: '32px', textAlign: 'center' },
  logoText: { fontSize: '20px', fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: '24px' },
  userInfo: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '10px' },
  userAvatar: { fontSize: '24px' },
  userName: { fontSize: '13px', fontWeight: '600', color: '#fff' },
  userRole: { fontSize: '11px', color: 'rgba(255,255,255,0.6)' },
  nav: { display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 },
  navBtn: {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '10px 14px', borderRadius: '8px', border: 'none',
    background: 'transparent', color: 'rgba(255,255,255,0.7)',
    fontSize: '14px', cursor: 'pointer', textAlign: 'left', width: '100%',
  },
  navBtnActive: { background: 'rgba(255,255,255,0.15)', color: '#fff', fontWeight: '600' },
  logoutBtn: {
    display: 'flex', alignItems: 'center', gap: '8px',
    padding: '10px 14px', borderRadius: '8px', border: 'none',
    background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.7)',
    fontSize: '14px', cursor: 'pointer', width: '100%',
  },
  main: { flex: 1, padding: '32px', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' },
  pageTitle: { fontSize: '22px', fontWeight: '700', color: '#1a1a2e', margin: 0 },
  pageSub: { fontSize: '13px', color: '#888', marginTop: '2px' },
  primaryBtn: {
    padding: '10px 20px', background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '14px', fontWeight: '600', cursor: 'pointer',
  },
  secondaryBtn: {
    padding: '10px 20px', background: '#e1f5ee', color: '#085041',
    border: 'none', borderRadius: '8px', fontSize: '14px',
    fontWeight: '600', cursor: 'pointer',
  },
  cancelBtn: {
    padding: '10px 20px', background: '#f5f6fa', color: '#666',
    border: '1px solid #e2e8f0', borderRadius: '8px',
    fontSize: '14px', cursor: 'pointer',
  },
  messageBox: {
    background: '#e1f5ee', color: '#085041', padding: '12px 16px',
    borderRadius: '8px', marginBottom: '20px', display: 'flex',
    justifyContent: 'space-between', alignItems: 'center', fontSize: '14px',
  },
  closeMsg: { background: 'none', border: 'none', cursor: 'pointer', color: '#085041', fontSize: '16px' },
  formCard: { background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' },
  formTitle: { fontSize: '16px', fontWeight: '600', color: '#1a1a2e', marginBottom: '16px' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' },
  field: {},
  label: { display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px', color: '#555' },
  input: { width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: '7px', fontSize: '13px', outline: 'none' },
  card: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  empty: { padding: '60px 24px', textAlign: 'center', color: '#888', fontSize: '14px' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '12px 16px', background: '#f8f9fa', fontSize: '12px', fontWeight: '600', color: '#555', textAlign: 'left', borderBottom: '1px solid #f0f0f0' },
  tr: { borderBottom: '1px solid #f8f9fa' },
  td: { padding: '12px 16px', fontSize: '13px', color: '#333' },
  empName: { fontWeight: '500', color: '#1a1a2e' },
  empEmail: { fontSize: '12px', color: '#888', marginTop: '2px' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '500', background: '#e1f5ee', color: '#085041' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px', marginBottom: '20px' },
  statCard: { background: '#fff', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center' },
  statValue: { fontSize: '18px', fontWeight: '700', marginBottom: '4px' },
  statLabel: { fontSize: '12px', color: '#888' },
  resubmitBtn: {
    padding: '5px 12px', background: '#fff3cd', color: '#856404',
    border: '1px solid #ffc107', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
  },
  rejectionRow: {
    padding: '10px 16px',
    background: '#fff5f5',
    color: '#791f1f',
    fontSize: '13px',
    borderBottom: '1px solid #fcebeb',
  },
  rejectionIcon: { marginRight: '6px' },
}

export default HRDashboard