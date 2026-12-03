import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { PaginationBar } from '../components/PaginationBar'

function AdminDashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [activeTab, setActiveTab] = useState('officers')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Bank Officers state
  const [officers, setOfficers] = useState([])
  const [form, setForm] = useState({ name: '', email: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Companies state
  const [companies, setCompanies] = useState([])
  const [companyMeta, setCompanyMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [companySearch, setCompanySearch] = useState('')
  const [companyStatus, setCompanyStatus] = useState('')

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState([])
  const [auditMeta, setAuditMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [auditSearch, setAuditSearch] = useState('')

  // SMS & Transaction Logs state
  const [opsSubTab, setOpsSubTab] = useState('sms')
  const [smsLogs, setSmsLogs] = useState([])
  const [smsMeta, setSmsMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [smsStatus, setSmsStatus] = useState('')

  const [txnLogs, setTxnLogs] = useState([])
  const [txnMeta, setTxnMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [txnStatus, setTxnStatus] = useState('')

  const fetchOfficers = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/admin/bank-officers')
      setOfficers(response.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load bank officers.')
    } finally {
      setLoading(false)
    }
  }

  const fetchCompanies = async (page = 1, search = companySearch, status = companyStatus) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/companies', {
        params: { page, per_page: 15, search: search || undefined, status: status || undefined },
      })
      setCompanies(res.data.data || [])
      setCompanyMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load companies.')
    } finally {
      setLoading(false)
    }
  }

  const fetchAuditLogs = async (page = 1, search = auditSearch) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/audit-logs', {
        params: { page, per_page: 20, search: search || undefined },
      })
      setAuditLogs(res.data.data || [])
      setAuditMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load audit logs.')
    } finally {
      setLoading(false)
    }
  }

  const fetchSmsLogs = async (page = 1, status = smsStatus) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/sms-logs', {
        params: { page, per_page: 20, status: status || undefined },
      })
      setSmsLogs(res.data.data || [])
      setSmsMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load SMS logs.')
    } finally {
      setLoading(false)
    }
  }

  const fetchTxnLogs = async (page = 1, status = txnStatus) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/transaction-logs', {
        params: { page, per_page: 20, status: status || undefined },
      })
      setTxnLogs(res.data.data || [])
      setTxnMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load transaction logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api.get('/admin/bank-officers')
      .then((response) => {
        if (active) setOfficers(response.data)
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Unable to load bank officers.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setMessage('')
    setError('')
    if (tab === 'officers') fetchOfficers()
    if (tab === 'companies') fetchCompanies(1)
    if (tab === 'audit') fetchAuditLogs(1)
    if (tab === 'ops') {
      if (opsSubTab === 'sms') fetchSmsLogs(1)
      else fetchTxnLogs(1)
    }
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setMessage('')
    setError('')

    try {
      const response = await api.post('/admin/bank-officers', form)
      setMessage(response.data.message)
      setForm({ name: '', email: '' })
      fetchOfficers()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create bank officer.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (officerId, officerEmail) => {
    const confirmed = window.confirm(`Delete bank officer ${officerEmail}? This cannot be undone.`)
    if (!confirmed) return

    setMessage('')
    setError('')

    try {
      await api.delete(`/admin/bank-officers/${officerId}`)
      setMessage('Bank officer removed successfully.')
      fetchOfficers()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to remove bank officer.')
    }
  }

  const handleToggleCompanyStatus = async (company) => {
    const nextAction = company.status === 'active' ? 'suspend' : 'activate'
    if (!window.confirm(`Are you sure you want to ${nextAction} ${company.name}?`)) return

    setMessage('')
    setError('')
    try {
      const res = await api.post(`/admin/companies/${company.id}/toggle-status`)
      setMessage(res.data.message)
      fetchCompanies(companyMeta.current_page)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update company status.')
    }
  }

  const handleRetrySms = async (sms) => {
    setMessage('')
    setError('')
    try {
      const res = await api.post(`/admin/sms-logs/${sms.id}/retry`)
      setMessage(res.data.message)
      fetchSmsLogs(smsMeta.current_page)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to retry SMS.')
    }
  }

  const handleLogout = async () => {
    try {
      await api.post('/logout')
    } catch {
      // Ignore network/token errors on logout
    } finally {
      localStorage.clear()
      navigate('/login')
    }
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.topBar}>
          <div>
            <h1 style={s.heading}>Admin Dashboard</h1>
            <p style={s.subUser}>Signed in as {user.name || 'Admin'} ({user.email || 'admin'})</p>
          </div>
          <div style={s.topActions}>
            <button style={s.secondaryButton} type="button" onClick={() => navigate('/change-password')}>
              🔐 Change Password
            </button>
            <button style={s.logoutButton} type="button" onClick={handleLogout}>
              🚪 Logout
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={s.tabBar}>
          {[
            { key: 'officers', label: '🏦 Bank Officers' },
            { key: 'companies', label: '🏢 Companies' },
            { key: 'audit', label: '📋 Audit Logs' },
            { key: 'ops', label: '✉️ SMS & Transactions' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              style={{ ...s.tabBtn, ...(activeTab === tab.key ? s.tabBtnActive : {}) }}
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {message && <div style={s.message}>{message}</div>}
        {error && <div style={s.error}>{error}</div>}

        {/* ── TAB 1: BANK OFFICERS ──────────────────────────────────── */}
        {activeTab === 'officers' && (
          <div>
            <p style={s.description}>
              Create new bank approval users and remove inactive officers safely.
            </p>

            <form onSubmit={handleSubmit} style={s.form}>
              <div style={s.formRow}>
                <label style={s.label}>Name</label>
                <input
                  style={s.input}
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Bank officer name"
                  required
                />
              </div>

              <div style={s.formRow}>
                <label style={s.label}>Email</label>
                <input
                  style={s.input}
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="officer@example.com"
                  required
                />
              </div>

              <button style={s.button} type="submit" disabled={submitting}>
                {submitting ? 'Creating officer...' : 'Create Bank Officer'}
              </button>
            </form>

            <div style={s.listSection}>
              <h2 style={s.subheading}>Existing Bank Officers</h2>
              {loading ? (
                <p>Loading officers…</p>
              ) : officers.length === 0 ? (
                <p>No bank officers found.</p>
              ) : (
                <div style={s.tableWrapper}>
                  <table style={s.table}>
                    <thead>
                      <tr>
                        <th style={s.th}>Name</th>
                        <th style={s.th}>Email</th>
                        <th style={s.th}>Added</th>
                        <th style={s.th}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {officers.map((officer) => (
                        <tr key={officer.id}>
                          <td style={s.td}>{officer.name}</td>
                          <td style={s.td}>{officer.email}</td>
                          <td style={s.td}>{new Date(officer.created_at).toLocaleString()}</td>
                          <td style={s.td}>
                            <button
                              style={s.deleteButton}
                              type="button"
                              onClick={() => handleDelete(officer.id, officer.email)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 2: COMPANIES ──────────────────────────────────────── */}
        {activeTab === 'companies' && (
          <div>
            <div style={s.toolbar}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search company name, TIN, or email..."
                value={companySearch}
                onChange={(e) => {
                  const val = e.target.value
                  setCompanySearch(val)
                  fetchCompanies(1, val, companyStatus)
                }}
              />
              <select
                style={s.selectInput}
                value={companyStatus}
                onChange={(e) => {
                  const val = e.target.value
                  setCompanyStatus(val)
                  fetchCompanies(1, companySearch, val)
                }}
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            {loading ? (
              <p>Loading companies…</p>
            ) : companies.length === 0 ? (
              <p>No companies found.</p>
            ) : (
              <div style={s.tableWrapper}>
                <table style={s.table}>
                  <thead>
                    <tr>
                      <th style={s.th}>Company</th>
                      <th style={s.th}>TIN</th>
                      <th style={s.th}>Employees</th>
                      <th style={s.th}>Batches</th>
                      <th style={s.th}>Status</th>
                      <th style={s.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {companies.map((c) => (
                      <tr key={c.id}>
                        <td style={s.td}>
                          <div style={{ fontWeight: 600 }}>{c.name}</div>
                          <div style={{ fontSize: '12px', color: '#6b7280' }}>{c.email}</div>
                        </td>
                        <td style={s.td}><code>{c.tin_number}</code></td>
                        <td style={s.td}>{c.employees_count ?? 0}</td>
                        <td style={s.td}>{c.payroll_batches_count ?? 0}</td>
                        <td style={s.td}>
                          <span style={{
                            ...s.badge,
                            background: c.status === 'active' ? '#dcfce7' : '#fee2e2',
                            color: c.status === 'active' ? '#166534' : '#991b1b',
                          }}>
                            {c.status}
                          </span>
                        </td>
                        <td style={s.td}>
                          <button
                            type="button"
                            style={c.status === 'active' ? s.deleteButton : s.activateButton}
                            onClick={() => handleToggleCompanyStatus(c)}
                          >
                            {c.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              meta={companyMeta}
              onPageChange={(page) => fetchCompanies(page)}
            />
          </div>
        )}

        {/* ── TAB 3: AUDIT LOGS ─────────────────────────────────────── */}
        {activeTab === 'audit' && (
          <div>
            <div style={s.toolbar}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search action, model, IP, or user email..."
                value={auditSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setAuditSearch(val)
                  fetchAuditLogs(1, val)
                }}
              />
            </div>

            {loading ? (
              <p>Loading audit logs…</p>
            ) : auditLogs.length === 0 ? (
              <p>No audit log entries found.</p>
            ) : (
              <div style={s.tableWrapper}>
                <table style={s.table}>
                  <thead>
                    <tr>
                      <th style={s.th}>Timestamp</th>
                      <th style={s.th}>Actor</th>
                      <th style={s.th}>Action</th>
                      <th style={s.th}>Target</th>
                      <th style={s.th}>IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td style={s.td}>{new Date(log.created_at).toLocaleString()}</td>
                        <td style={s.td}>
                          {log.user ? `${log.user.name} (${log.user.role})` : 'System'}
                        </td>
                        <td style={s.td}><code>{log.action}</code></td>
                        <td style={s.td}>
                          {log.model ? `${log.model.split('\\').pop()} #${log.model_id ?? ''}` : '—'}
                        </td>
                        <td style={s.td}><code>{log.ip_address || '—'}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              meta={auditMeta}
              onPageChange={(page) => fetchAuditLogs(page)}
            />
          </div>
        )}

        {/* ── TAB 4: SMS & TRANSACTION LOGS ─────────────────────────── */}
        {activeTab === 'ops' && (
          <div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
              <button
                type="button"
                style={{ ...s.tabBtn, ...(opsSubTab === 'sms' ? s.tabBtnActive : {}) }}
                onClick={() => {
                  setOpsSubTab('sms')
                  fetchSmsLogs(1, smsStatus)
                }}
              >
                📱 SMS Logs
              </button>
              <button
                type="button"
                style={{ ...s.tabBtn, ...(opsSubTab === 'txn' ? s.tabBtnActive : {}) }}
                onClick={() => {
                  setOpsSubTab('txn')
                  fetchTxnLogs(1, txnStatus)
                }}
              >
                💳 Transaction Logs
              </button>
            </div>

            {opsSubTab === 'sms' ? (
              <div>
                <div style={s.toolbar}>
                  <select
                    style={s.selectInput}
                    value={smsStatus}
                    onChange={(e) => {
                      const val = e.target.value
                      setSmsStatus(val)
                      fetchSmsLogs(1, val)
                    }}
                  >
                    <option value="">All SMS Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>

                {loading ? (
                  <p>Loading SMS logs…</p>
                ) : smsLogs.length === 0 ? (
                  <p>No SMS logs found.</p>
                ) : (
                  <div style={s.tableWrapper}>
                    <table style={s.table}>
                      <thead>
                        <tr>
                          <th style={s.th}>Phone</th>
                          <th style={s.th}>Provider</th>
                          <th style={s.th}>Status</th>
                          <th style={s.th}>Message</th>
                          <th style={s.th}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {smsLogs.map((sms) => (
                          <tr key={sms.id}>
                            <td style={s.td}>{sms.phone}</td>
                            <td style={s.td}><code>{sms.provider}</code></td>
                            <td style={s.td}>
                              <span style={{
                                ...s.badge,
                                background: sms.status === 'sent' ? '#dcfce7' : sms.status === 'failed' ? '#fee2e2' : '#fef3c7',
                                color: sms.status === 'sent' ? '#166534' : sms.status === 'failed' ? '#991b1b' : '#92400e',
                              }}>
                                {sms.status}
                              </span>
                            </td>
                            <td style={{ ...s.td, maxWidth: '320px', fontSize: '13px' }}>{sms.message}</td>
                            <td style={s.td}>
                              {sms.status !== 'sent' ? (
                                <button
                                  type="button"
                                  style={s.activateButton}
                                  onClick={() => handleRetrySms(sms)}
                                >
                                  🔄 Retry
                                </button>
                              ) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <PaginationBar
                  meta={smsMeta}
                  onPageChange={(page) => fetchSmsLogs(page)}
                />
              </div>
            ) : (
              <div>
                <div style={s.toolbar}>
                  <select
                    style={s.selectInput}
                    value={txnStatus}
                    onChange={(e) => {
                      const val = e.target.value
                      setTxnStatus(val)
                      fetchTxnLogs(1, val)
                    }}
                  >
                    <option value="">All Transaction Statuses</option>
                    <option value="simulated">Simulated</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>

                {loading ? (
                  <p>Loading transaction logs…</p>
                ) : txnLogs.length === 0 ? (
                  <p>No transaction logs found.</p>
                ) : (
                  <div style={s.tableWrapper}>
                    <table style={s.table}>
                      <thead>
                        <tr>
                          <th style={s.th}>Reference</th>
                          <th style={s.th}>Company / Employee</th>
                          <th style={s.th}>Accounts</th>
                          <th style={s.th}>Amount</th>
                          <th style={s.th}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {txnLogs.map((txn) => (
                          <tr key={txn.id}>
                            <td style={s.td}><code>{txn.reference}</code></td>
                            <td style={s.td}>
                              <div>{txn.salary_record?.payroll_batch?.company?.name || '—'}</div>
                              <div style={{ fontSize: '12px', color: '#6b7280' }}>
                                {txn.salary_record?.employee?.full_name || '—'}
                              </div>
                            </td>
                            <td style={s.td}>
                              <div style={{ fontSize: '12px' }}>
                                {txn.from_account_masked} → {txn.to_account_masked}
                              </div>
                            </td>
                            <td style={s.td}>ETB {Number(txn.amount).toLocaleString()}</td>
                            <td style={s.td}>
                              <span style={{
                                ...s.badge,
                                background: txn.status === 'failed' ? '#fee2e2' : '#dcfce7',
                                color: txn.status === 'failed' ? '#991b1b' : '#166534',
                              }}>
                                {txn.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <PaginationBar
                  meta={txnMeta}
                  onPageChange={(page) => fetchTxnLogs(page)}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const s = {
  page: {
    minHeight: '100vh',
    padding: '20px',
    background: '#f5f7fb',
    display: 'flex',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: '1060px',
    padding: '32px',
    borderRadius: '20px',
    background: '#fff',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.08)',
  },
  heading: {
    margin: 0,
    fontSize: '30px',
    color: '#111827',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '16px',
    flexWrap: 'wrap',
    marginBottom: '20px',
  },
  subUser: {
    margin: '4px 0 0',
    fontSize: '13px',
    color: '#6b7280',
  },
  topActions: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
  },
  tabBar: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    borderBottom: '1px solid #e5e7eb',
    paddingBottom: '12px',
    marginBottom: '20px',
  },
  tabBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    background: '#f9fafb',
    color: '#374151',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabBtnActive: {
    background: '#1d4ed8',
    color: '#fff',
    borderColor: '#1d4ed8',
  },
  secondaryButton: {
    padding: '9px 14px',
    borderRadius: '10px',
    border: '1px solid #d1d5db',
    background: '#f9fafb',
    color: '#111827',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  logoutButton: {
    padding: '9px 14px',
    borderRadius: '10px',
    border: 'none',
    background: '#111827',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  description: {
    marginTop: '0',
    marginBottom: '20px',
    color: '#4b5563',
    lineHeight: '1.6',
  },
  message: {
    marginBottom: '16px',
    padding: '14px 16px',
    borderRadius: '12px',
    background: '#ecfdf5',
    color: '#166534',
  },
  error: {
    marginBottom: '16px',
    padding: '14px 16px',
    borderRadius: '12px',
    background: '#fef2f2',
    color: '#991b1b',
  },
  form: {
    display: 'grid',
    gap: '16px',
    marginBottom: '32px',
  },
  formRow: {
    display: 'grid',
    gap: '8px',
  },
  label: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#111827',
  },
  input: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '10px',
    border: '1px solid #d1d5db',
    fontSize: '15px',
    color: '#111827',
    boxSizing: 'border-box',
  },
  button: {
    width: 'fit-content',
    padding: '12px 20px',
    borderRadius: '10px',
    border: 'none',
    background: '#1d4ed8',
    color: '#fff',
    fontSize: '15px',
    cursor: 'pointer',
  },
  listSection: {
    marginTop: '16px',
  },
  subheading: {
    marginBottom: '14px',
    color: '#111827',
    fontSize: '20px',
  },
  toolbar: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    marginBottom: '14px',
  },
  searchInput: {
    flex: 1,
    minWidth: '220px',
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    fontSize: '13px',
  },
  selectInput: {
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    fontSize: '13px',
    background: '#fff',
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: '640px',
  },
  th: {
    textAlign: 'left',
    padding: '12px 14px',
    borderBottom: '2px solid #e5e7eb',
    color: '#6b7280',
    fontSize: '13px',
    fontWeight: 700,
  },
  td: {
    padding: '12px 14px',
    borderBottom: '1px solid #e5e7eb',
    color: '#374151',
    fontSize: '14px',
  },
  badge: {
    padding: '3px 10px',
    borderRadius: '16px',
    fontSize: '12px',
    fontWeight: 600,
  },
  deleteButton: {
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid #ef4444',
    background: '#fee2e2',
    color: '#b91c1c',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 600,
  },
  activateButton: {
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid #16a34a',
    background: '#dcfce7',
    color: '#166534',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 600,
  },
}

export default AdminDashboard
