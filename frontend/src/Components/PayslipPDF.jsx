import { useRef } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

export function usePayslipPDF() {
  const payslipRef = useRef(null)

  const downloadPDF = async (employee, record, company) => {
    const element = payslipRef.current
    if (!element) return

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    })

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width

    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
    pdf.save(`Payslip-${employee}-${record}.pdf`)
  }

  return { payslipRef, downloadPDF }
}

export function PayslipTemplate({ record, user, company, innerRef }) {
  if (!record) return null

  const month = record.payroll_batch?.month || 'N/A'
  const ref = record.transaction_reference || 'Processing'

  return (
    <div ref={innerRef} style={t.wrap}>

      {/* Header */}
      <div style={t.header}>
        <div style={t.headerLeft}>
          <div style={t.companyName}>{company || 'SoloPay'}</div>
          <div style={t.companyLabel}>Official Payslip Document</div>
        </div>
        <div style={t.headerRight}>
          <div style={t.logoMark}>💳</div>
          <div style={t.logoName}>SoloPay</div>
        </div>
      </div>

      {/* Meta row */}
      <div style={t.metaRow}>
        <div style={t.metaBox}>
          <div style={t.metaLabel}>Pay Period</div>
          <div style={t.metaValue}>{month}</div>
        </div>
        <div style={t.metaBox}>
          <div style={t.metaLabel}>Reference</div>
          <div style={t.metaValue}>{ref}</div>
        </div>
        <div style={t.metaBox}>
          <div style={t.metaLabel}>Status</div>
          <div style={{
            ...t.metaValue,
            color: record.payment_status === 'paid' ? '#085041' : '#633806',
            textTransform: 'uppercase',
          }}>
            {record.payment_status}
          </div>
        </div>
        <div style={t.metaBox}>
          <div style={t.metaLabel}>Generated</div>
          <div style={t.metaValue}>
            {new Date().toLocaleDateString('en-GB')}
          </div>
        </div>
      </div>

      {/* Employee info */}
      <div style={t.section}>
        <div style={t.sectionTitle}>Employee Information</div>
        <div style={t.infoGrid}>
          <div style={t.infoRow}>
            <span style={t.infoKey}>Full Name</span>
            <span style={t.infoVal}>{user?.name || 'N/A'}</span>
          </div>
          <div style={t.infoRow}>
            <span style={t.infoKey}>Email</span>
            <span style={t.infoVal}>{user?.email || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Earnings */}
      <div style={t.section}>
        <div style={t.sectionTitle}>Earnings</div>
        <div style={t.table}>
          <div style={t.tableHeader}>
            <span>Description</span>
            <span>Amount (ETB)</span>
          </div>
          {[
            { label: 'Basic Salary', value: record.basic_salary },
            { label: 'Transport Allowance', value: record.transport_allowance },
            { label: 'Housing Allowance', value: record.housing_allowance },
            { label: 'Position Allowance', value: record.position_allowance },
          ].map(item => (
            Number(item.value) > 0 && (
              <div key={item.label} style={t.tableRow}>
                <span style={t.tableKey}>{item.label}</span>
                <span style={t.tableVal}>
                  {Number(item.value).toLocaleString('en-ET', {
                    minimumFractionDigits: 2
                  })}
                </span>
              </div>
            )
          ))}
          <div style={t.tableTotalRow}>
            <span style={t.tableTotalKey}>Gross Salary</span>
            <span style={t.tableTotalVal}>
              {Number(record.gross_salary).toLocaleString('en-ET', {
                minimumFractionDigits: 2
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Deductions */}
      <div style={t.section}>
        <div style={t.sectionTitle}>Deductions</div>
        <div style={t.table}>
          <div style={t.tableHeader}>
            <span>Description</span>
            <span>Amount (ETB)</span>
          </div>
          {[
            { label: 'Income Tax (PAYE)', value: record.income_tax },
            { label: 'Employee Pension (7%)', value: record.employee_pension },
          ].map(item => (
            <div key={item.label} style={t.tableRow}>
              <span style={t.tableKey}>{item.label}</span>
              <span style={{ ...t.tableVal, color: '#e53e3e' }}>
                ({Number(item.value).toLocaleString('en-ET', {
                  minimumFractionDigits: 2
                })})
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Employer contribution */}
      <div style={t.section}>
        <div style={t.sectionTitle}>Employer Contribution</div>
        <div style={t.table}>
          <div style={t.tableRow}>
            <span style={t.tableKey}>Employer Pension (11%)</span>
            <span style={{ ...t.tableVal, color: '#085041' }}>
              {Number(record.employer_pension).toLocaleString('en-ET', {
                minimumFractionDigits: 2
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Net pay */}
      <div style={t.netBox}>
        <div style={t.netLeft}>
          <div style={t.netLabel}>NET PAY</div>
          <div style={t.netNote}>
            Amount deposited to your bank account
          </div>
        </div>
        <div style={t.netAmount}>
          ETB {Number(record.net_salary).toLocaleString('en-ET', {
            minimumFractionDigits: 2
          })}
        </div>
      </div>

      {/* Footer */}
      <div style={t.footer}>
        <div style={t.footerNote}>
          This is a computer-generated payslip and does not require a signature.
          Generated by SoloPay — Digital Payroll Platform for Ethiopia.
        </div>
        <div style={t.footerBrand}>SoloPay © {new Date().getFullYear()}</div>
      </div>

    </div>
  )
}

const t = {
  wrap: {
    width: '794px',
    minHeight: '1123px',
    background: '#fff',
    fontFamily: "'Segoe UI', Arial, sans-serif",
    color: '#1a1a2e',
    padding: '0',
  },
  header: {
    background: 'linear-gradient(135deg, #1a1a2e, #0f3460)',
    padding: '32px 40px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {},
  companyName: {
    fontSize: '22px', fontWeight: '700',
    color: '#fff', marginBottom: '4px',
  },
  companyLabel: { fontSize: '13px', color: 'rgba(255,255,255,0.6)' },
  headerRight: { textAlign: 'center' },
  logoMark: { fontSize: '28px' },
  logoName: { fontSize: '14px', fontWeight: '700', color: '#fff', marginTop: '2px' },
  metaRow: {
    display: 'flex', background: '#f8f9fa',
    borderBottom: '1px solid #e2e8f0',
  },
  metaBox: {
    flex: 1, padding: '16px 20px',
    borderRight: '1px solid #e2e8f0',
  },
  metaLabel: { fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' },
  metaValue: { fontSize: '14px', fontWeight: '600', color: '#1a1a2e' },
  section: { padding: '20px 40px', borderBottom: '1px solid #f0f0f0' },
  sectionTitle: {
    fontSize: '11px', fontWeight: '700',
    color: '#0f3460', textTransform: 'uppercase',
    letterSpacing: '0.08em', marginBottom: '12px',
    paddingBottom: '8px', borderBottom: '2px solid #e6f1fb',
  },
  infoGrid: { display: 'flex', flexDirection: 'column', gap: '8px' },
  infoRow: { display: 'flex', justifyContent: 'space-between' },
  infoKey: { fontSize: '13px', color: '#666' },
  infoVal: { fontSize: '13px', fontWeight: '500', color: '#1a1a2e' },
  table: { width: '100%' },
  tableHeader: {
    display: 'flex', justifyContent: 'space-between',
    padding: '8px 12px', background: '#f8f9fa',
    fontSize: '11px', fontWeight: '600', color: '#888',
    textTransform: 'uppercase', marginBottom: '4px',
    borderRadius: '4px',
  },
  tableRow: {
    display: 'flex', justifyContent: 'space-between',
    padding: '8px 12px', borderBottom: '1px solid #f8f9fa',
  },
  tableKey: { fontSize: '13px', color: '#444' },
  tableVal: { fontSize: '13px', color: '#1a1a2e', fontWeight: '500' },
  tableTotalRow: {
    display: 'flex', justifyContent: 'space-between',
    padding: '10px 12px', background: '#e6f1fb',
    borderRadius: '4px', marginTop: '4px',
  },
  tableTotalKey: { fontSize: '13px', fontWeight: '700', color: '#0f3460' },
  tableTotalVal: { fontSize: '13px', fontWeight: '700', color: '#0f3460' },
  netBox: {
    margin: '20px 40px',
    background: 'linear-gradient(135deg, #085041, #1D9E75)',
    borderRadius: '12px', padding: '24px 28px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  },
  netLeft: {},
  netLabel: { fontSize: '13px', fontWeight: '700', color: 'rgba(255,255,255,0.8)', letterSpacing: '0.08em' },
  netNote: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' },
  netAmount: { fontSize: '28px', fontWeight: '700', color: '#fff' },
  footer: {
    padding: '20px 40px',
    borderTop: '1px solid #f0f0f0',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  },
  footerNote: { fontSize: '11px', color: '#aaa', maxWidth: '500px', lineHeight: '1.5' },
  footerBrand: { fontSize: '12px', color: '#888', fontWeight: '500' },
}