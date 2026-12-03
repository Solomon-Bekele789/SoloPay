import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { PayslipTemplate } from '../components/PayslipPDF'

function EmployeePortal() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const [records, setRecords] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pdfLoading, setPdfLoading] = useState(false)
  const payslipRef = useRef(null)

  useEffect(() => {
    let active = true
    api.get('/employee/me')
      .then((res) => {
        if (active) setRecords(res.data.salary_records || [])
      })
      .catch((err) => {
        console.error(err)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const downloadPayslip = async () => {
    if (!selected) return
    setPdfLoading(true)
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const element = payslipRef.current
      const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
      pdf.save(`SoloPay-Payslip-${user.name}-${selected.payroll_batch?.month || selected.id}.pdf`)
    } catch (err) {
      console.error('PDF generation failed:', err)
    } finally {
      setPdfLoading(false)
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
    if (!month) return null
    try {
      const [year, m] = month.split('-')
      if (!year || !m) return month
      return new Date(Number(year), Number(m) - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
    } catch {
      return month
    }
  }

  const totalEarned = records
    .filter(r => r.payment_status === 'paid')
    .reduce((sum, r) => sum + Number(r.net_salary), 0)

  return (
    <div style={s.wrap}>

      {/* Sidebar */}
      <div style={s.sidebar}>
        <div>
          <div style={s.logo}>💳</div>
          <div style={s.logoText}>SoloPay</div>
          <div style={s.userInfo}>
            <div style={s.avatar}>👤</div>
            <div>
              <div style={s.userName}>{user.name}</div>
              <div style={s.userRole}>Employee</div>
            </div>
          </div>
        </div>
        <div style={s.summaryBox}>
          <div style={s.summaryLabel}>Total Earned</div>
          <div style={s.summaryValue}>ETB {totalEarned.toLocaleString()}</div>
          <div style={s.summaryNote}>
            {records.filter(r => r.payment_status === 'paid').length} payslips paid
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button style={s.logoutBtn} onClick={() => navigate('/change-password')}>🔐 Change Password</button>
          <button style={s.logoutBtn} onClick={handleLogout}>🚪 Logout</button>
        </div>
      </div>

      {/* Main */}
      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.pageTitle}>{selected ? 'Payslip Detail' : 'My Payslips'}</h1>
            <p style={s.pageSub}>
              {selected
                ? `Payslip for ${formatMonth(selected.payroll_batch?.month) || `#${selected.id}`}`
                : `${records.length} payslip${records.length !== 1 ? 's' : ''} available`}
            </p>
          </div>
          {selected && (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button style={s.backBtn} onClick={() => setSelected(null)}>← Back</button>
              <button style={s.downloadBtn} onClick={downloadPayslip} disabled={pdfLoading}>
                {pdfLoading ? '⏳ Generating...' : '⬇️ Download PDF'}
              </button>
            </div>
          )}
        </div>

        {/* Stats row */}
        {!selected && (
          <div style={s.statsRow}>
            {[
              { label: 'Total Payslips', value: records.length, color: '#0f3460' },
              { label: 'Paid', value: records.filter(r => r.payment_status === 'paid').length, color: '#085041' },
              { label: 'Pending', value: records.filter(r => r.payment_status === 'pending').length, color: '#BA7517' },
              { label: 'Total Net Earned', value: `ETB ${totalEarned.toLocaleString()}`, color: '#085041' },
            ].map(stat => (
              <div key={stat.label} style={s.statCard}>
                <div style={{ ...s.statValue, color: stat.color }}>{stat.value}</div>
                <div style={s.statLabel}>{stat.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Payslip list — fix 5.4: proper loading/empty/data states, no flash */}
        {!selected && (
          <div style={s.card}>
            {loading ? (
              <div style={s.empty}>
                <div style={{ fontSize: '32px', marginBottom: '12px' }}>⏳</div>
                <p>Loading your payslips...</p>
              </div>
            ) : records.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>📄</div>
                <p>No payslips yet. Your salary records will appear here after payroll is processed.</p>
              </div>
            ) : (
              records.map(record => (
                <div
                  key={record.id}
                  style={s.payslipRow}
                  onClick={() => setSelected(record)}
                >
                  <div style={s.payslipLeft}>
                    <div style={s.payslipIcon}>📄</div>
                    <div>
                      <div style={s.payslipMonth}>
                        {formatMonth(record.payroll_batch?.month) || `Payslip #${record.id}`}
                      </div>
                      <div style={s.payslipRef}>
                        Ref: {record.transaction_reference || 'Pending'}
                      </div>
                    </div>
                  </div>
                  <div style={s.payslipRight}>
                    <div style={s.payslipAmount}>ETB {Number(record.net_salary).toLocaleString()}</div>
                    <span style={{
                      ...s.badge,
                      background: record.payment_status === 'paid' ? '#e1f5ee' : '#faeeda',
                      color: record.payment_status === 'paid' ? '#085041' : '#633806',
                    }}>
                      {record.payment_status}
                    </span>
                    <span style={s.arrow}>→</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Payslip Detail */}
        {selected && (
          <div>
            {/* Hidden PDF template — used for PDF generation only */}
            <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
              <PayslipTemplate
                record={selected}
                user={user}
                company={user.company_name || user.company}
                innerRef={payslipRef}
              />
            </div>

            <div style={s.payslipDetail}>
              <div style={s.slipHeader}>
                <div style={s.slipHeaderLeft}>
                  <div style={{ fontSize: '36px' }}>💳</div>
                  <div>
                    <div style={s.slipTitle}>SoloPay</div>
                    <div style={s.slipSub}>Official Payslip</div>
                  </div>
                </div>
                <div style={s.slipHeaderRight}>
                  <div style={s.slipMonth}>{formatMonth(selected.payroll_batch?.month) || `Payslip #${selected.id}`}</div>
                  <div style={s.slipRef}>Ref: {selected.transaction_reference || 'Processing'}</div>
                </div>
              </div>

              <div style={s.slipSection}>
                <div style={s.slipSectionTitle}>Employee Information</div>
                <div style={s.slipGrid}>
                  <div style={s.slipRow}><span style={s.slipKey}>Name</span><span style={s.slipVal}>{user.name}</span></div>
                  <div style={s.slipRow}><span style={s.slipKey}>Email</span><span style={s.slipVal}>{user.email}</span></div>
                  <div style={s.slipRow}>
                    <span style={s.slipKey}>Status</span>
                    <span style={{
                      ...s.badge,
                      background: selected.payment_status === 'paid' ? '#e1f5ee' : '#faeeda',
                      color: selected.payment_status === 'paid' ? '#085041' : '#633806',
                    }}>{selected.payment_status}</span>
                  </div>
                </div>
              </div>

              <div style={s.slipSection}>
                <div style={s.slipSectionTitle}>Earnings</div>
                <div style={s.slipGrid}>
                  {[
                    { label: 'Basic Salary', value: selected.basic_salary },
                    { label: 'Transport Allowance', value: selected.transport_allowance },
                    { label: 'Housing Allowance', value: selected.housing_allowance },
                    { label: 'Position Allowance', value: selected.position_allowance },
                    { label: 'Overtime Pay', value: selected.overtime_pay },
                    { label: 'Bonus', value: selected.bonus },
                  ].map(item => (
                    Number(item.value) > 0 && (
                      <div key={item.label} style={s.slipRow}>
                        <span style={s.slipKey}>{item.label}</span>
                        <span style={s.slipVal}>ETB {Number(item.value).toLocaleString()}</span>
                      </div>
                    )
                  ))}
                  <div style={{ ...s.slipRow, ...s.slipTotal }}>
                    <span style={s.slipKey}>Gross Salary</span>
                    <span style={{ ...s.slipVal, fontWeight: '700' }}>ETB {Number(selected.gross_salary).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div style={s.slipSection}>
                <div style={s.slipSectionTitle}>Deductions</div>
                <div style={s.slipGrid}>
                  {[
                    { label: 'Income Tax (PAYE)', value: selected.income_tax, color: '#e53e3e' },
                    { label: 'Employee Pension (7%)', value: selected.employee_pension, color: '#e53e3e' },
                    { label: 'Advance Deduction', value: selected.advance_deduction, color: '#e53e3e', conditional: true },
                    { label: 'Unpaid Leave Deduction', value: selected.unpaid_leave_deduction, color: '#e53e3e', conditional: true },
                  ].map(item => (
                    (!item.conditional || Number(item.value) > 0) && (
                      <div key={item.label} style={s.slipRow}>
                        <span style={s.slipKey}>{item.label}</span>
                        <span style={{ ...s.slipVal, color: item.color }}>- ETB {Number(item.value).toLocaleString()}</span>
                      </div>
                    )
                  ))}
                  <div style={{ ...s.slipRow, ...s.slipTotal }}>
                    <span style={s.slipKey}>Total Deductions</span>
                    <span style={{ ...s.slipVal, fontWeight: '700', color: '#e53e3e' }}>
                      - ETB {(
                        Number(selected.income_tax || 0) +
                        Number(selected.employee_pension || 0) +
                        Number(selected.advance_deduction || 0) +
                        Number(selected.unpaid_leave_deduction || 0)
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div style={s.slipSection}>
                <div style={s.slipSectionTitle}>Employer Contribution</div>
                <div style={s.slipGrid}>
                  <div style={s.slipRow}>
                    <span style={s.slipKey}>Employer Pension (11%)</span>
                    <span style={{ ...s.slipVal, color: '#085041' }}>ETB {Number(selected.employer_pension).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div style={s.netPayBox}>
                <div style={s.netLabel}>Net Pay</div>
                <div style={s.netValue}>ETB {Number(selected.net_salary).toLocaleString()}</div>
                <div style={s.netNote}>Deposited to your bank account</div>
              </div>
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
    width: '240px', background: 'linear-gradient(180deg, #1a1a2e 0%, #0f3460 100%)',
    display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    padding: '24px 16px', flexShrink: 0,
  },
  logo: { fontSize: '32px', textAlign: 'center' },
  logoText: { fontSize: '20px', fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: '24px' },
  userInfo: {
    display: 'flex', alignItems: 'center', gap: '10px',
    background: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '10px', marginBottom: '8px',
  },
  avatar: { fontSize: '24px' },
  userName: { fontSize: '13px', fontWeight: '600', color: '#fff' },
  userRole: { fontSize: '11px', color: 'rgba(255,255,255,0.6)' },
  summaryBox: {
    background: 'rgba(255,255,255,0.1)', borderRadius: '12px', padding: '16px',
    textAlign: 'center', flex: 1, display: 'flex', flexDirection: 'column',
    justifyContent: 'center', margin: '16px 0',
  },
  summaryLabel: { fontSize: '11px', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.06em' },
  summaryValue: { fontSize: '20px', fontWeight: '700', color: '#fff', margin: '6px 0' },
  summaryNote: { fontSize: '12px', color: 'rgba(255,255,255,0.5)' },
  logoutBtn: {
    display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px',
    borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.08)',
    color: 'rgba(255,255,255,0.7)', fontSize: '14px', cursor: 'pointer', width: '100%',
  },
  main: { flex: 1, padding: '32px', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' },
  pageTitle: { fontSize: '22px', fontWeight: '700', color: '#1a1a2e', margin: 0 },
  pageSub: { fontSize: '13px', color: '#888', marginTop: '2px' },
  backBtn: { padding: '8px 16px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '500' },
  downloadBtn: {
    padding: '8px 18px', background: 'linear-gradient(135deg, #085041, #1D9E75)',
    color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
  },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px', marginBottom: '20px' },
  statCard: { background: '#fff', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center' },
  statValue: { fontSize: '20px', fontWeight: '700', marginBottom: '4px' },
  statLabel: { fontSize: '12px', color: '#888' },
  card: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  empty: { padding: '60px 24px', textAlign: 'center', color: '#888', fontSize: '14px' },
  payslipRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '16px 20px', borderBottom: '1px solid #f8f9fa', cursor: 'pointer',
  },
  payslipLeft: { display: 'flex', alignItems: 'center', gap: '14px' },
  payslipIcon: { fontSize: '28px' },
  payslipMonth: { fontSize: '14px', fontWeight: '500', color: '#1a1a2e' },
  payslipRef: { fontSize: '12px', color: '#888', marginTop: '2px' },
  payslipRight: { display: 'flex', alignItems: 'center', gap: '12px' },
  payslipAmount: { fontSize: '15px', fontWeight: '700', color: '#085041' },
  arrow: { color: '#888', fontSize: '16px' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '500' },
  payslipDetail: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  slipHeader: {
    background: 'linear-gradient(135deg, #1a1a2e, #0f3460)', padding: '24px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  },
  slipHeaderLeft: { display: 'flex', alignItems: 'center', gap: '12px' },
  slipTitle: { fontSize: '20px', fontWeight: '700', color: '#fff' },
  slipSub: { fontSize: '12px', color: 'rgba(255,255,255,0.6)' },
  slipHeaderRight: { textAlign: 'right' },
  slipMonth: { fontSize: '16px', fontWeight: '600', color: '#fff' },
  slipRef: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' },
  slipSection: { padding: '20px 24px', borderBottom: '1px solid #f0f0f0' },
  slipSectionTitle: { fontSize: '12px', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '12px' },
  slipGrid: { display: 'flex', flexDirection: 'column', gap: '8px' },
  slipRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  slipTotal: { paddingTop: '8px', borderTop: '1px solid #f0f0f0', marginTop: '4px' },
  slipKey: { fontSize: '13px', color: '#666' },
  slipVal: { fontSize: '13px', color: '#1a1a2e' },
  netPayBox: { background: 'linear-gradient(135deg, #085041, #1D9E75)', padding: '28px 24px', textAlign: 'center' },
  netLabel: { fontSize: '13px', color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase', letterSpacing: '0.08em' },
  netValue: { fontSize: '32px', fontWeight: '700', color: '#fff', margin: '8px 0' },
  netNote: { fontSize: '13px', color: 'rgba(255,255,255,0.7)' },
}

export default EmployeePortal
