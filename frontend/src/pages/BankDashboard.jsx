import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

function BankDashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const [batches, setBatches] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  useEffect(() => { fetchPending() }, [])

  const fetchPending = async () => {
    setLoading(true)
    try {
      const res = await api.get('/bank/pending')
      setBatches(res.data)
    } catch (err) {
      setMessage(err.userMessage || err.response?.data?.message || 'Failed to load payroll requests')
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (batch) => {
    setLoading(true)
    try {
      await api.post(`/bank/approve/${batch.id}`)
      setMessage(`✅ Payroll for ${formatMonth(batch.month)} approved! Salaries processed successfully.`)
      setSelected(null)
      fetchPending()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Approval failed')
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
    } catch (err) {
      setMessage(err.response?.data?.message || 'Rejection failed')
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
        <div style={s.navInfo}>
          <div style={s.navCard}>
            <div style={s.navCardNum}>{batches.length}</div>
            <div style={s.navCardLabel}>Pending Requests</div>
          </div>
        </div>
        <button style={s.logoutBtn} onClick={handleLogout}>
          🚪 Logout
        </button>
      </div>

      {/* Main */}
      <div style={s.main}>
        <div style={s.header}>
          <div>
            <h1 style={s.pageTitle}>
              {selected ? 'Payroll Review' : 'Pending Payroll Requests'}
            </h1>
            <p style={s.pageSub}>
              {selected
                ? `Reviewing ${selected.company?.name} — ${formatMonth(selected.month)}`
                : `${batches.length} payroll batch${batches.length !== 1 ? 'es' : ''} awaiting your approval`}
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

        {/* Message */}
        {message && (
          <div style={s.messageBox}>
            {message}
            <button style={s.closeMsg} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {/* Batch List */}
        {!selected && (
          <div>
            {loading && (
              <div style={s.empty}>Loading payroll requests...</div>
            )}
            {!loading && batches.length === 0 && (
              <div style={s.card}>
                <div style={s.empty}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>✅</div>
                  <p>No pending payroll requests. All caught up!</p>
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
                      · Submitted {new Date(batch.submitted_at).toLocaleDateString()}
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
          </div>
        )}

        {/* Batch Detail View */}
        {selected && (
          <div>
            {/* Summary cards */}
            <div style={s.statsRow}>
              {[
                { label: 'Company', value: selected.company?.name, color: '#0f3460' },
                { label: 'Total Gross', value: `ETB ${Number(selected.total_gross).toLocaleString()}`, color: '#0f3460' },
                { label: 'Total Tax', value: `ETB ${Number(selected.total_tax).toLocaleString()}`, color: '#e53e3e' },
                { label: 'Total Net Pay', value: `ETB ${Number(selected.total_net).toLocaleString()}`, color: '#085041' },
              ].map(stat => (
                <div key={stat.label} style={s.statCard}>
                  <div style={{ ...s.statValue, color: stat.color }}>{stat.value}</div>
                  <div style={s.statLabel}>{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Employee breakdown */}
            <div style={s.card}>
              <div style={s.tableHeader}>Employee Salary Breakdown</div>
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Employee', 'Bank Account', 'Gross', 'Tax', 'Pension', 'Net Pay', 'Status'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selected.salary_records?.map(record => (
                    <tr key={record.id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.empName}>{record.employee?.full_name}</div>
                        <div style={s.empEmail}>{record.employee?.email}</div>
                      </td>
                      <td style={s.td}>
                        <div>{record.employee?.bank_name}</div>
                        <div style={s.empEmail}>{record.employee?.bank_account_number}</div>
                      </td>
                      <td style={s.td}>ETB {Number(record.gross_salary).toLocaleString()}</td>
                      <td style={s.td}>ETB {Number(record.income_tax).toLocaleString()}</td>
                      <td style={s.td}>ETB {Number(record.employee_pension).toLocaleString()}</td>
                      <td style={s.td}>
                        <strong>ETB {Number(record.net_salary).toLocaleString()}</strong>
                      </td>
                      <td style={s.td}>
                        <span style={{
                          ...s.badge,
                          background: record.payment_status === 'paid' ? '#e1f5ee' : '#faeeda',
                          color: record.payment_status === 'paid' ? '#085041' : '#633806',
                        }}>
                          {record.payment_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Action buttons */}
              {selected.status === 'submitted' && (
                <div style={s.actionBar}>
                  {!showRejectForm ? (
                    <>
                      <button
                        style={s.approveBtn}
                        onClick={() => handleApprove(selected)}
                        disabled={loading}
                      >
                        {loading ? 'Processing...' : '✅ Approve & Process Salaries'}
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
                        placeholder="e.g. Insufficient account balance, incorrect employee accounts..."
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
                <div style={s.actionBar}>
                  <span style={{
                    ...s.badge,
                    background: statusColor(selected.status).bg,
                    color: statusColor(selected.status).color,
                    fontSize: '13px', padding: '6px 16px'
                  }}>
                    This payroll has already been {selected.status}
                  </span>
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
    width: '240px',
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
  navInfo: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  navCard: { background: 'rgba(255,255,255,0.1)', borderRadius: '12px', padding: '20px', textAlign: 'center', width: '100%' },
  navCardNum: { fontSize: '36px', fontWeight: '700', color: '#fff' },
  navCardLabel: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' },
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
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px', marginBottom: '20px' },
  statCard: { background: '#fff', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center' },
  statValue: { fontSize: '16px', fontWeight: '700', marginBottom: '4px' },
  statLabel: { fontSize: '12px', color: '#888' },
  card: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  tableHeader: { padding: '16px 20px', fontWeight: '600', fontSize: '14px', color: '#1a1a2e', borderBottom: '1px solid #f0f0f0' },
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
}

export default BankDashboard