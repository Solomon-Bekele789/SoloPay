import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { PaginationBar } from '../components/PaginationBar'

function BankDashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [activeTab, setActiveTab] = useState('pending')
  const [batches, setBatches] = useState([])
  const [pendingMeta, setPendingMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [pendingSearch, setPendingSearch] = useState('')
  const [pendingPage, setPendingPage] = useState(1)

  const [historyBatches, setHistoryBatches] = useState([])
  const [historyMeta, setHistoryMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [historySearch, setHistorySearch] = useState('')
  const [historyStatus, setHistoryStatus] = useState('')
  const [historyPage, setHistoryPage] = useState(1)

  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  const fetchPending = async (page = pendingPage, search = pendingSearch) => {
    setLoading(true)
    try {
      const res = await api.get('/bank/pending', {
        params: { page, per_page: 15, search: search || undefined },
      })
      setBatches(res.data.data || [])
      setPendingMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      setMessage(err.userMessage || err.response?.data?.message || 'Failed to load pending payroll requests')
    } finally {
      setLoading(false)
    }
  }

  const fetchHistory = async (page = historyPage, search = historySearch, status = historyStatus) => {
    try {
      const res = await api.get('/bank/history', {
        params: {
          page,
          per_page: 15,
          search: search || undefined,
          status: status || undefined,
        },
      })
      setHistoryBatches(res.data.data || [])
      setHistoryMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      console.error('Failed to load payroll history:', err)
    }
  }

  useEffect(() => {
    let active = true
    api.get('/bank/pending', { params: { page: 1, per_page: 15 } })
      .then((res) => {
        if (!active) return
        setBatches(res.data.data || [])
        setPendingMeta({
          current_page: res.data.current_page || 1,
          last_page: res.data.last_page || 1,
          total: res.data.total ?? 0,
        })
      })
      .catch((err) => {
        if (active) setMessage(err.userMessage || err.response?.data?.message || 'Failed to load pending payroll requests')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    api.get('/bank/history', { params: { page: 1, per_page: 15 } })
      .then((res) => {
        if (!active) return
        setHistoryBatches(res.data.data || [])
        setHistoryMeta({
          current_page: res.data.current_page || 1,
          last_page: res.data.last_page || 1,
          total: res.data.total ?? 0,
        })
      })
      .catch((err) => {
        console.error('Failed to load payroll history:', err)
      })

    return () => { active = false }
  }, [])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setSelected(null)
    setShowRejectForm(false)
    setRejectReason('')
    if (tab === 'pending') fetchPending()
    if (tab === 'history') fetchHistory()
  }

  const handleApprove = async (batch) => {
    setLoading(true)
    try {
      const res = await api.post(`/bank/approve/${batch.id}`)
      setMessage(`✅ ${res.data.message || `Payroll for ${formatMonth(batch.month)} processed.`}`)
      setSelected(null)
      fetchPending()
      fetchHistory()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Approval failed')
    } finally {
      setLoading(false)
    }
  }

  const handleRetryFailed = async (batch) => {
    setLoading(true)
    try {
      const res = await api.post(`/bank/retry/${batch.id}`)
      setMessage(`🔄 ${res.data.message}`)
      setSelected(res.data.batch)
      fetchPending()
      fetchHistory()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Retry failed')
    } finally {
      setLoading(false)
    }
  }

  const handleReject = async (batch) => {
    if (!rejectReason.trim()) {
      setMessage('Please enter a rejection reason')
      return
    }
    setLoading(true)
    try {
      await api.post(`/bank/reject/${batch.id}`, {
        rejection_reason: rejectReason
      })
      setMessage(`❌ Payroll for ${formatMonth(batch.month)} rejected.`)
      setSelected(null)
      setShowRejectForm(false)
      setRejectReason('')
      fetchPending()
      fetchHistory()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Rejection failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadReport = async (endpoint, filename) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setMessage(`✅ Report "${filename}" downloaded successfully.`)
    } catch {
      setMessage('Failed to download report. Please try again.')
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

  const formatMonth = (month) => {
    try {
      const [year, m] = month.split('-')
      return new Date(year, m - 1).toLocaleString('default', { month: 'long', year: 'numeric' })
    } catch {
      return month
    }
  }

  const statusColor = (status) => {
    if (status === 'processed') return { bg: '#e1f5ee', color: '#085041' }
    if (status === 'submitted') return { bg: '#faeeda', color: '#633806' }
    if (status === 'bank_rejected') return { bg: '#fcebeb', color: '#791f1f' }
    return { bg: '#f0f0f0', color: '#555' }
  }

  return (
    <div style={s.wrap}>
      {/* Sidebar */}
      <div style={s.sidebar}>
        <div>
          <div style={s.logo}>🏦</div>
          <div style={s.logoText}>SoloPay</div>
          <div style={s.userInfo}>
            <div style={s.userAvatar}>👤</div>
            <div>
              <div style={s.userName}>{user.name}</div>
              <div style={s.userRole}>Bank Officer</div>
            </div>
          </div>
        </div>

        {/* Navigation tabs */}
        <nav style={s.nav}>
          <button
            style={{ ...s.navBtn, ...(activeTab === 'pending' ? s.navBtnActive : {}) }}
            onClick={() => handleTabChange('pending')}
          >
            <span>📥 Pending Requests</span>
            <span style={s.badgeCount}>{pendingMeta.total}</span>
          </button>
          <button
            style={{ ...s.navBtn, ...(activeTab === 'history' ? s.navBtnActive : {}) }}
            onClick={() => handleTabChange('history')}
          >
            <span>📜 Disbursement History</span>
            <span style={s.badgeCount}>{historyMeta.total}</span>
          </button>
        </nav>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button style={s.logoutBtn} onClick={() => navigate('/change-password')}>
            🔐 Change Password
          </button>
          <button style={s.logoutBtn} onClick={handleLogout}>
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={s.main}>
        <div style={s.header}>
          <div>
            <h1 style={s.pageTitle}>
              {selected
                ? `Payroll Batch Details — ${selected.company?.name}`
                : activeTab === 'pending'
                  ? 'Pending Payroll Requests'
                  : 'Processed & Historical Batches'}
            </h1>
            <p style={s.pageSub}>
              {selected
                ? `Reviewing records for ${formatMonth(selected.month)} · Status: ${selected.status.toUpperCase()}`
                : activeTab === 'pending'
                  ? `${pendingMeta.total} payroll batch${pendingMeta.total !== 1 ? 'es' : ''} awaiting bank review`
                  : `${historyMeta.total} past batch${historyMeta.total !== 1 ? 'es' : ''} on record`}
            </p>
          </div>
          {selected && (
            <button style={s.backBtn} onClick={() => {
              setSelected(null)
              setShowRejectForm(false)
              setRejectReason('')
            }}>
              ← Back to list
            </button>
          )}
        </div>

        {/* Global Message */}
        {message && (
          <div style={s.messageBox}>
            <span>{message}</span>
            <button style={s.closeMsg} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {/* ── TAB 1: PENDING BATCHES ────────────────────────────────────── */}
        {!selected && activeTab === 'pending' && (
          <div>
            <div style={s.toolbar}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search by company name or month (YYYY-MM)..."
                value={pendingSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setPendingSearch(val)
                  setPendingPage(1)
                  fetchPending(1, val)
                }}
              />
            </div>
            {loading && (
              <div style={s.empty}>Loading pending payroll requests...</div>
            )}
            {!loading && batches.length === 0 && (
              <div style={s.card}>
                <div style={s.empty}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>✅</div>
                  <p>No pending payroll requests. All submitted batches have been processed!</p>
                </div>
              </div>
            )}
            {batches.map(batch => (
              <div key={batch.id} style={s.batchCard}>
                <div style={s.batchLeft}>
                  <div style={s.batchIcon}>🏢</div>
                  <div>
                    <div style={s.batchCompany}>{batch.company?.name}</div>
                    <div style={s.batchMonth}>{formatMonth(batch.month)}</div>
                    <div style={s.batchMeta}>
                      {batch.salary_records?.length || 0} employees
                      · Submitted {new Date(batch.submitted_at || batch.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div style={s.batchRight}>
                  <div style={s.batchAmounts}>
                    <div style={s.amountRow}>
                      <span style={s.amountLabel}>Total Gross</span>
                      <span style={s.amountVal}>ETB {Number(batch.total_gross).toLocaleString()}</span>
                    </div>
                    <div style={s.amountRow}>
                      <span style={s.amountLabel}>Total Tax</span>
                      <span style={{ ...s.amountVal, color: '#e53e3e' }}>ETB {Number(batch.total_tax).toLocaleString()}</span>
                    </div>
                    <div style={s.amountRow}>
                      <span style={s.amountLabel}>Total Net Pay</span>
                      <span style={{ ...s.amountVal, color: '#085041', fontWeight: '700' }}>
                        ETB {Number(batch.total_net).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div style={s.batchActions}>
                    <span style={{
                      ...s.badge,
                      background: statusColor(batch.status).bg,
                      color: statusColor(batch.status).color
                    }}>
                      {batch.status}
                    </span>
                    <button style={s.reviewBtn} onClick={() => setSelected(batch)}>
                      Review →
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <div style={s.card}>
              <PaginationBar
                meta={pendingMeta}
                onPageChange={(page) => {
                  setPendingPage(page)
                  fetchPending(page, pendingSearch)
                }}
              />
            </div>
          </div>
        )}

        {/* ── TAB 2: PROCESSED & HISTORY BATCHES ───────────────────────── */}
        {!selected && activeTab === 'history' && (
          <div style={s.card}>
            <div style={{ ...s.toolbar, padding: '14px 16px', marginBottom: 0, borderBottom: '1px solid #f0f0f0' }}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search company, month, or bank reference..."
                value={historySearch}
                onChange={(e) => {
                  const val = e.target.value
                  setHistorySearch(val)
                  setHistoryPage(1)
                  fetchHistory(1, val, historyStatus)
                }}
              />
              <select
                style={s.selectInput}
                value={historyStatus}
                onChange={(e) => {
                  const val = e.target.value
                  setHistoryStatus(val)
                  setHistoryPage(1)
                  fetchHistory(1, historySearch, val)
                }}
              >
                <option value="">All Statuses</option>
                <option value="processed">Processed</option>
                <option value="bank_rejected">Rejected</option>
              </select>
            </div>
            {historyBatches.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📜</div>
                <p>No processed or historical payroll batches yet.</p>
              </div>
            ) : (
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Company', 'Month', 'Employees', 'Total Net Pay', 'Status', 'Reference / Notes', 'Updated At', 'Action'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historyBatches.map(batch => (
                    <tr key={batch.id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.empName}>{batch.company?.name || 'Company'}</div>
                        <div style={s.empEmail}>{batch.company?.bank_name} · {batch.company?.bank_account_number}</div>
                      </td>
                      <td style={s.td}>
                        <strong>{formatMonth(batch.month)}</strong>
                      </td>
                      <td style={s.td}>
                        {batch.salary_records?.length || 0}
                      </td>
                      <td style={s.td}>
                        <strong style={{ color: '#085041' }}>
                          ETB {Number(batch.total_net).toLocaleString()}
                        </strong>
                      </td>
                      <td style={s.td}>
                        <span style={{
                          ...s.badge,
                          background: statusColor(batch.status).bg,
                          color: statusColor(batch.status).color,
                        }}>
                          {batch.status}
                        </span>
                      </td>
                      <td style={s.td}>
                        {batch.status === 'processed' ? (
                          <code>{batch.bank_reference || 'Disbursed'}</code>
                        ) : (
                          <span style={{ color: '#791f1f', fontSize: '12px' }}>
                            {batch.rejection_reason || 'Rejected'}
                          </span>
                        )}
                      </td>
                      <td style={s.td}>
                        {new Date(batch.processed_at || batch.updated_at).toLocaleDateString()}
                      </td>
                      <td style={s.td}>
                        <button
                          style={s.viewDetailsBtn}
                          onClick={() => setSelected(batch)}
                        >
                          👁️ Records
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <PaginationBar
              meta={historyMeta}
              onPageChange={(page) => {
                setHistoryPage(page)
                fetchHistory(page, historySearch, historyStatus)
              }}
            />
          </div>
        )}

        {/* ── BATCH DETAIL VIEW (For Pending or Historical) ────────────── */}
        {selected && (
          <div>
            {/* Summary cards */}
            <div style={s.statsRow}>
              {[
                { label: 'Company Name', value: selected.company?.name, color: '#0f3460' },
                { label: 'Total Gross Pay', value: `ETB ${Number(selected.total_gross).toLocaleString()}`, color: '#0f3460' },
                { label: 'Total PAYE Tax', value: `ETB ${Number(selected.total_tax).toLocaleString()}`, color: '#e53e3e' },
                { label: 'Total Net Payout', value: `ETB ${Number(selected.total_net).toLocaleString()}`, color: '#085041' },
              ].map(stat => (
                <div key={stat.label} style={s.statCard}>
                  <div style={{ ...s.statValue, color: stat.color }}>{stat.value}</div>
                  <div style={s.statLabel}>{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Compliance & Bank Bulk Export Bar (Phase 2) */}
            <div style={s.exportsBar}>
              <div style={{ fontSize: '13px', fontWeight: '600', color: '#1a1a2e' }}>
                📥 Export Disbursement & Audit Files:
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/bank/${selected.id}/export/disbursement`,
                    `SoloPay_Bank_Disbursement_${selected.month}.csv`
                  )}
                  title="Download bulk payment schedule for Core Banking (CBE/Awash format)"
                >
                  🏦 Bulk Disbursement Schedule (CBE/Awash format)
                </button>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/bank/${selected.id}/export/register`,
                    `SoloPay_Payroll_Register_${selected.month}.csv`
                  )}
                  title="Download master payroll calculation register"
                >
                  📊 Payroll Calculation Register (CSV)
                </button>
              </div>
            </div>

            {/* Employee breakdown */}
            <div style={s.card}>
              <div style={s.tableHeader}>
                <span>Employee Salary Breakdown ({selected.salary_records?.length || 0} Line Items)</span>
                {selected.bank_reference && (
                  <span style={{ fontSize: '12px', fontWeight: 'normal', color: '#666' }}>
                    Batch Ref: <code>{selected.bank_reference}</code>
                  </span>
                )}
              </div>

              <table style={s.table}>
                <thead>
                  <tr>
                    {['Employee', 'Bank Account', 'Gross', 'Tax', 'Pension', 'Net Pay', 'Payment Status', 'Txn Ref'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selected.salary_records?.map(record => (
                    <tr key={record.id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.empName}>{record.employee?.full_name}</div>
                        <div style={s.empEmail}>{record.employee?.email} · {record.employee?.position}</div>
                      </td>
                      <td style={s.td}>
                        <div>{record.employee?.bank_name}</div>
                        <div style={s.empEmail}>{record.employee?.bank_account_number}</div>
                      </td>
                      <td style={s.td}>ETB {Number(record.gross_salary).toLocaleString()}</td>
                      <td style={{ ...s.td, color: '#e53e3e' }}>ETB {Number(record.income_tax).toLocaleString()}</td>
                      <td style={{ ...s.td, color: '#BA7517' }}>ETB {Number(record.employee_pension).toLocaleString()}</td>
                      <td style={s.td}>
                        <strong style={{ color: '#085041' }}>ETB {Number(record.net_salary).toLocaleString()}</strong>
                      </td>
                      <td style={s.td}>
                        <span style={{
                          ...s.badge,
                          background: record.payment_status === 'paid'
                            ? '#e1f5ee'
                            : record.payment_status === 'failed'
                              ? '#fcebeb'
                              : '#faeeda',
                          color: record.payment_status === 'paid'
                            ? '#085041'
                            : record.payment_status === 'failed'
                              ? '#791f1f'
                              : '#633806',
                        }}>
                          {record.payment_status}
                        </span>
                      </td>
                      <td style={s.td}>
                        <code>{record.transaction_reference || '—'}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Action buttons (Only for submitted batches) */}
              {selected.status === 'submitted' && (
                <div style={s.actionBar}>
                  {!showRejectForm ? (
                    <>
                      <button
                        style={s.approveBtn}
                        onClick={() => handleApprove(selected)}
                        disabled={loading}
                      >
                        {loading ? 'Processing...' : '✅ Approve & Disburse Salaries'}
                      </button>
                      <button
                        style={s.rejectBtn}
                        onClick={() => setShowRejectForm(true)}
                      >
                        ❌ Reject Payroll
                      </button>
                    </>
                  ) : (
                    <div style={s.rejectForm}>
                      <label style={s.label}>Reason for rejection</label>
                      <textarea
                        style={s.textarea}
                        rows={3}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="e.g. Insufficient account balance, invalid employee bank details..."
                      />
                      <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                        <button
                          style={s.rejectBtn}
                          onClick={() => handleReject(selected)}
                          disabled={loading}
                        >
                          {loading ? 'Rejecting...' : 'Confirm Rejection'}
                        </button>
                        <button
                          style={s.cancelBtn}
                          onClick={() => { setShowRejectForm(false); setRejectReason('') }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selected.status !== 'submitted' && (
                <div style={{ ...s.actionBar, justifyContent: 'space-between' }}>
                  <span style={{
                    ...s.badge,
                    background: statusColor(selected.status).bg,
                    color: statusColor(selected.status).color,
                    fontSize: '13px', padding: '6px 16px'
                  }}>
                    This payroll has already been {selected.status}
                    {selected.rejection_reason && ` — Reason: "${selected.rejection_reason}"`}
                  </span>
                  {selected.status === 'processed' && (selected.salary_records || []).some(r => r.payment_status === 'failed') && (
                    <button
                      style={s.approveBtn}
                      onClick={() => handleRetryFailed(selected)}
                      disabled={loading}
                    >
                      {loading ? 'Retrying...' : '🔄 Retry Failed Transfers'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const s = {
  wrap: { display: 'flex', minHeight: '100vh', background: '#f5f6fa' },
  sidebar: {
    width: '250px',
    background: 'linear-gradient(180deg, #0a2342 0%, #1a3a5c 100%)',
    display: 'flex', flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '24px 16px', flexShrink: 0,
  },
  logo: { fontSize: '32px', textAlign: 'center' },
  logoText: { fontSize: '20px', fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: '24px' },
  userInfo: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '10px' },
  userAvatar: { fontSize: '24px' },
  userName: { fontSize: '13px', fontWeight: '600', color: '#fff' },
  userRole: { fontSize: '11px', color: 'rgba(255,255,255,0.6)' },
  nav: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '24px', flex: 1 },
  navBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '11px 14px', borderRadius: '8px', border: 'none',
    background: 'transparent', color: 'rgba(255,255,255,0.7)',
    fontSize: '13px', cursor: 'pointer', textAlign: 'left', width: '100%',
  },
  navBtnActive: { background: 'rgba(255,255,255,0.18)', color: '#fff', fontWeight: '600' },
  badgeCount: {
    background: 'rgba(255,255,255,0.2)', padding: '2px 8px',
    borderRadius: '12px', fontSize: '11px', fontWeight: '700', color: '#fff',
  },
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
  backBtn: { padding: '8px 16px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '500' },
  messageBox: {
    background: '#e1f5ee', color: '#085041', padding: '12px 16px',
    borderRadius: '8px', marginBottom: '20px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px',
  },
  closeMsg: { background: 'none', border: 'none', cursor: 'pointer', color: '#085041', fontSize: '16px' },
  empty: { padding: '60px 24px', textAlign: 'center', color: '#888', fontSize: '14px' },
  batchCard: {
    background: '#fff', borderRadius: '12px', padding: '20px 24px',
    marginBottom: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px',
  },
  batchLeft: { display: 'flex', alignItems: 'center', gap: '16px' },
  batchIcon: { fontSize: '32px' },
  batchCompany: { fontSize: '15px', fontWeight: '600', color: '#1a1a2e' },
  batchMonth: { fontSize: '13px', color: '#555', marginTop: '2px' },
  batchMeta: { fontSize: '12px', color: '#888', marginTop: '4px' },
  batchRight: { display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' },
  batchAmounts: { display: 'flex', flexDirection: 'column', gap: '4px' },
  amountRow: { display: 'flex', gap: '12px', alignItems: 'center' },
  amountLabel: { fontSize: '12px', color: '#888', width: '80px' },
  amountVal: { fontSize: '13px', fontWeight: '500', color: '#1a1a2e' },
  batchActions: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' },
  reviewBtn: {
    padding: '8px 18px', background: 'linear-gradient(135deg, #0a2342, #1a3a5c)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '13px', fontWeight: '600', cursor: 'pointer',
  },
  viewDetailsBtn: {
    padding: '5px 12px', background: '#f0fdf4', color: '#166534',
    border: '1px solid #bbf7d0', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
  },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' },
  statCard: { background: '#fff', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center' },
  statValue: { fontSize: '16px', fontWeight: '700', marginBottom: '4px' },
  statLabel: { fontSize: '12px', color: '#888' },
  card: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  tableHeader: {
    padding: '16px 20px', fontWeight: '600', fontSize: '14px', color: '#1a1a2e',
    borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '12px 16px', background: '#f8f9fa', fontSize: '12px', fontWeight: '600', color: '#555', textAlign: 'left', borderBottom: '1px solid #f0f0f0' },
  tr: { borderBottom: '1px solid #f8f9fa' },
  td: { padding: '12px 16px', fontSize: '13px', color: '#333' },
  empName: { fontWeight: '500', color: '#1a1a2e' },
  empEmail: { fontSize: '12px', color: '#888', marginTop: '2px' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '500' },
  actionBar: { padding: '20px', borderTop: '1px solid #f0f0f0', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' },
  approveBtn: {
    padding: '12px 24px', background: 'linear-gradient(135deg, #085041, #1D9E75)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '14px', fontWeight: '600', cursor: 'pointer',
  },
  rejectBtn: {
    padding: '12px 24px', background: 'linear-gradient(135deg, #791f1f, #e53e3e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '14px', fontWeight: '600', cursor: 'pointer',
  },
  cancelBtn: {
    padding: '12px 20px', background: '#f5f6fa', color: '#666',
    border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '14px', cursor: 'pointer',
  },
  rejectForm: { width: '100%' },
  label: { display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '6px', color: '#444' },
  textarea: { width: '100%', padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: '8px', fontSize: '13px', outline: 'none', resize: 'vertical' },
  exportsBar: {
    background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px',
    padding: '14px 18px', marginBottom: '18px', display: 'flex',
    flexDirection: 'column', gap: '10px',
  },
  exportBtn: {
    padding: '7px 14px', background: '#fff', color: '#0a2342',
    border: '1px solid #cbd5e1', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  toolbar: {
    display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '14px',
  },
  searchInput: {
    flex: 1, minWidth: '220px', padding: '9px 12px', border: '1px solid #d1d5db',
    borderRadius: '8px', fontSize: '13px', outline: 'none', background: '#fff',
  },
  selectInput: {
    padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: '8px',
    fontSize: '13px', outline: 'none', background: '#fff',
  },
}

export default BankDashboard