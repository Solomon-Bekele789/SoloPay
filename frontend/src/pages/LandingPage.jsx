import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'

const DEMO_ACCOUNTS = [
  {
    icon: '🏢',
    title: 'HR Manager (Habesha Tech)',
    desc: 'Manage employees, bulk CSV import, drafts, payroll run & ERA/POESSA exports.',
    email: 'hr@habeshatech.et',
    password: 'HRPassword123!',
    route: '/hr/dashboard',
  },
  {
    icon: '🔄',
    title: 'HR Manager (Rejected Batch Demo)',
    desc: 'Inspect a bank-rejected April 2026 batch and test Edit & Resubmit.',
    email: 'hr@selamtrading.et',
    password: 'HRPassword123!',
    route: '/hr/dashboard',
  },
  {
    icon: '🏦',
    title: 'Bank Officer (CBE)',
    desc: 'Review submitted batches, approve/reject disbursements & export CBE CSVs.',
    email: 'officer@cbe.et',
    password: 'Bank@SoloPay2026!',
    route: '/bank/dashboard',
  },
  {
    icon: '👤',
    title: 'Employee (Abebe Girma)',
    desc: 'View paid payslip breakdown and download an official A4 PDF payslip.',
    email: 'abebe.girma@habeshatech.et',
    password: 'Employee123!',
    route: '/employee/portal',
  },
  {
    icon: '🛡️',
    title: 'System Admin',
    desc: 'Manage bank officers, activate/suspend companies, audit & SMS logs.',
    email: 'admin@solopay.et',
    password: 'Admin@SoloPay2026!',
    route: '/admin/dashboard',
  },
]

function getDashboardRoute(role) {
  if (role === 'hr') return '/hr/dashboard'
  if (role === 'bank_officer') return '/bank/dashboard'
  if (role === 'admin') return '/admin/dashboard'
  return '/employee/portal'
}

export default function LandingPage() {
  const navigate = useNavigate()
  const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === 'true'

  const token = localStorage.getItem('token')
  const storedUser = JSON.parse(localStorage.getItem('user') || '{}')
  const isLoggedIn = Boolean(token && storedUser?.role)

  const [showDemoModal, setShowDemoModal] = useState(false)
  const [demoLoadingEmail, setDemoLoadingEmail] = useState('')
  const [demoError, setDemoError] = useState('')

  const handleDemoLogin = async (account) => {
    setDemoLoadingEmail(account.email)
    setDemoError('')
    try {
      const res = await api.post('/login', {
        email: account.email,
        password: account.password,
      })
      const { token: authToken, user } = res.data
      localStorage.setItem('token', authToken)
      localStorage.setItem('user', JSON.stringify({
        ...user,
        company_name: user.company,
      }))
      navigate(getDashboardRoute(user.role))
    } catch (err) {
      setDemoError(
        err.response?.data?.message ||
        err.userMessage ||
        'Unable to launch demo account. Ensure the backend API is running and seeded.'
      )
    } finally {
      setDemoLoadingEmail('')
    }
  }

  return (
    <div style={s.page}>
      {/* Sticky Top Navbar */}
      <header style={s.navbar}>
        <div style={s.navInner}>
          <a href="#top" style={s.brand}>
            <span style={s.brandIcon}>💳</span>
            <div>
              <div style={s.brandName}>SoloPay</div>
              <div style={s.brandTag}>Digital Payroll Platform</div>
            </div>
          </a>

          <nav style={s.navLinks}>
            <a href="#features" style={s.navLink}>Features</a>
            <a href="#how-it-works" style={s.navLink}>How It Works</a>
            <a href="#compliance" style={s.navLink}>Compliance</a>
            <a href="#portals" style={s.navLink}>Portals</a>
          </nav>

          <div style={s.navActions}>
            {isLoggedIn ? (
              <Link to={getDashboardRoute(storedUser.role)} style={s.btnPrimarySmall}>
                Go to Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/login" style={s.btnOutlineSmall}>
                  Sign In
                </Link>
                <Link to="/register" style={s.btnPrimarySmall}>
                  Sign Up Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" style={s.hero}>
        <div style={s.heroGrid}>
          <div style={s.heroCopy}>
            <div style={s.pillBadge}>
              <span>🇪🇹</span>
              <span>Built for Ethiopian Payroll, PAYE Tax &amp; Bank Disbursement</span>
            </div>

            <h1 style={s.heroTitle}>
              Automated Payroll &amp; Bank Integration for Ethiopian Businesses
            </h1>

            <p style={s.heroDesc}>
              Calculate progressive PAYE tax and 7% / 11% pension contributions automatically, submit batches to partner bank officers for approval, export ERA &amp; POESSA schedules, and deliver instant SMS and A4 PDF payslips.
            </p>

            <div style={s.heroButtons}>
              <Link to="/register" style={s.btnEmerald}>
                🚀 Sign Up Free — Create Company
              </Link>
              {demoEnabled && (
                <button
                  type="button"
                  style={s.btnDemo}
                  onClick={() => {
                    setDemoError('')
                    setShowDemoModal(true)
                  }}
                >
                  ⚡ Try Live Demo
                </button>
              )}
              <Link to="/login" style={s.btnGhostLight}>
                Sign In →
              </Link>
            </div>

            <p style={s.heroHint}>
              <strong>Companies:</strong> Sign up free to create your own isolated workspace in 2 minutes
              {demoEnabled ? ' or try our live multi-role demo' : ''}.{' '}
              <strong>Employees &amp; Bank Officers:</strong> Click <em>Sign In</em> using credentials provided by your organization.
            </p>
          </div>

          {/* Live Snapshot Card */}
          <div style={s.snapshotCard}>
            <div style={s.snapshotHeader}>
              <div>
                <div style={s.snapshotEyebrow}>MONTHLY PAYROLL SNAPSHOT</div>
                <div style={s.snapshotTitle}>Habesha Tech PLC — May 2026</div>
              </div>
              <span style={s.approvedBadge}>Bank Approved</span>
            </div>

            <div style={s.metricsGrid}>
              <div style={{ ...s.metricBox, background: '#f8fafc', borderColor: '#e2e8f0' }}>
                <div style={s.metricLabel}>Total Gross Pay</div>
                <div style={{ ...s.metricValue, color: '#0f172a' }}>ETB 108,500</div>
              </div>
              <div style={{ ...s.metricBox, background: '#fff1f2', borderColor: '#ffe4e6' }}>
                <div style={{ ...s.metricLabel, color: '#be123c' }}>PAYE Withheld</div>
                <div style={{ ...s.metricValue, color: '#be123c' }}>ETB 26,655</div>
              </div>
              <div style={{ ...s.metricBox, background: '#fffbeb', borderColor: '#fef3c7' }}>
                <div style={{ ...s.metricLabel, color: '#92400e' }}>Pension (7% + 11%)</div>
                <div style={{ ...s.metricValue, color: '#92400e' }}>ETB 16,740</div>
              </div>
              <div style={{ ...s.metricBox, background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                <div style={{ ...s.metricLabel, color: '#065f46' }}>Net Disbursed</div>
                <div style={{ ...s.metricValue, color: '#065f46' }}>ETB 75,335</div>
              </div>
            </div>

            <div style={s.snapshotFooter}>
              <span>✅ SMS alerts queued · ERA Schedule A &amp; CBE CSV ready</span>
              <code style={s.txnCode}>TXN-9F42A</code>
            </div>
          </div>
        </div>
      </section>

      {/* Compliance Strip */}
      <section id="compliance" style={s.complianceStrip}>
        <div style={s.complianceGrid}>
          {[
            { title: 'Proclamation 979/2016', sub: '7-Tier Ethiopian PAYE Brackets' },
            { title: '7% + 11% Pension', sub: 'POESSA / PSSSA Ready Schedules' },
            { title: 'CBE & Awash Ready', sub: 'Bank Officer Approval & Bulk CSVs' },
            { title: 'SMS + PDF Payslips', sub: 'AfroMessage, Africa’s Talking & A4 PDF' },
          ].map((item) => (
            <div key={item.title} style={s.complianceItem}>
              <div style={s.complianceTitle}>{item.title}</div>
              <div style={s.complianceSub}>{item.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How SoloPay Works */}
      <section id="how-it-works" style={s.section}>
        <div style={s.sectionHeader}>
          <span style={s.eyebrow}>START YOUR JOURNEY</span>
          <h2 style={s.sectionTitle}>From Sign Up to Salary Disbursement in 3 Steps</h2>
          <p style={s.sectionSub}>
            Every role connects in one auditable workflow — from HR calculation to bank sign-off and employee payslip delivery.
          </p>
        </div>

        <div style={s.stepsGrid}>
          {[
            {
              num: '1',
              color: '#0f3460',
              title: 'Register & Onboard Team',
              desc: 'Sign up free with your Ethiopian TIN and bank details, then add staff individually or bulk-import via CSV. Employee portal credentials are provisioned automatically.',
            },
            {
              num: '2',
              color: '#085041',
              title: 'Preview & Submit Payroll',
              desc: 'Enter monthly overtime, bonuses, or deductions, save drafts anytime, preview exact PAYE and pension totals, and submit to your reviewing bank officer.',
            },
            {
              num: '3',
              color: '#10b981',
              title: 'Approve, Disburse & File',
              desc: 'Bank officers approve disbursement, SMS salary alerts dispatch automatically, employees download A4 PDF payslips, and HR downloads ERA & POESSA CSVs.',
            },
          ].map((step) => (
            <div key={step.num} style={s.stepCard}>
              <div style={{ ...s.stepBadge, background: step.color }}>{step.num}</div>
              <h3 style={s.cardTitle}>{step.title}</h3>
              <p style={s.cardDesc}>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Role Portals */}
      <section id="portals" style={s.portalsSection}>
        <div id="features" style={s.portalsInner}>
          <div style={s.portalsTop}>
            <div>
              <span style={s.eyebrow}>UNIFIED ACCESS</span>
              <h2 style={{ ...s.sectionTitle, textAlign: 'left', marginTop: '6px' }}>
                One Sign-In Doorway, Four Dedicated Portals
              </h2>
            </div>
            <Link to="/login" style={s.btnNavy}>
              Open Sign In UI →
            </Link>
          </div>

          <div style={s.portalsGrid}>
            {[
              {
                icon: '🏢',
                title: 'HR Manager Portal',
                desc: 'Employee CRUD, bulk CSV import, monthly drafts, payroll preview/submit, rejected-batch resubmission, and 4 statutory CSV exports.',
              },
              {
                icon: '🏦',
                title: 'Bank Officer Portal',
                desc: 'Review pending batches, approve or reject with documented reasons, retry failed transfers, and export CBE/Awash bulk schedules.',
              },
              {
                icon: '👤',
                title: 'Employee Portal',
                desc: 'View monthly payslips with full earnings and deductions breakdowns and download official A4 PDF payslips anytime.',
              },
              {
                icon: '🛡️',
                title: 'System Admin',
                desc: 'Manage bank officers, activate or suspend companies, inspect audit logs, and monitor or retry SMS and transaction logs.',
              },
            ].map((portal) => (
              <div key={portal.title} style={s.portalCard}>
                <div style={{ fontSize: '28px' }}>{portal.icon}</div>
                <h3 style={s.cardTitle}>{portal.title}</h3>
                <p style={s.cardDesc}>{portal.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section style={s.ctaWrap}>
        <div style={s.ctaBox}>
          <div style={{ maxWidth: '560px' }}>
            <h2 style={s.ctaTitle}>Ready to streamline payroll for your organization?</h2>
            <p style={s.ctaDesc}>
              Create your company workspace for free in under 2 minutes, try the multi-role live demo, or sign in to an existing account.
            </p>
          </div>
          <div style={s.ctaButtons}>
            {demoEnabled && (
              <button
                type="button"
                style={s.btnDemo}
                onClick={() => {
                  setDemoError('')
                  setShowDemoModal(true)
                }}
              >
                ⚡ Try Live Demo
              </button>
            )}
            <Link to="/login" style={s.btnGhostLight}>
              Sign In
            </Link>
            <Link to="/register" style={s.btnWhiteEmerald}>
              Sign Up Free →
            </Link>
          </div>
        </div>
      </section>

      <footer style={s.footer}>
        SoloPay — Digital Payroll Integration Platform for Ethiopia · Built with Laravel &amp; React
      </footer>

      {/* Interactive Demo Modal (Enabled via VITE_ENABLE_DEMO=true) */}
      {demoEnabled && showDemoModal && (
        <div style={s.modalOverlay} role="dialog" aria-modal="true" aria-label="Try SoloPay Live Demo">
          <div style={s.modalCard}>
            <div style={s.modalHeader}>
              <div>
                <h3 style={s.modalTitle}>⚡ Try SoloPay Live Demo</h3>
                <p style={s.modalSub}>
                  Click any role below to sign straight into the seeded sandbox workspace, or register your own company for free.
                </p>
              </div>
              <button
                type="button"
                style={s.modalClose}
                onClick={() => setShowDemoModal(false)}
                aria-label="Close demo modal"
              >
                ✕
              </button>
            </div>

            {demoError && <div style={s.demoError}>{demoError}</div>}

            <div style={s.demoGrid}>
              {DEMO_ACCOUNTS.map((acc) => {
                const isBusy = demoLoadingEmail === acc.email
                return (
                  <button
                    key={acc.email}
                    type="button"
                    style={s.demoRoleBtn}
                    disabled={Boolean(demoLoadingEmail)}
                    onClick={() => handleDemoLogin(acc)}
                  >
                    <div style={s.demoRoleTop}>
                      <span style={{ fontSize: '20px' }}>{acc.icon}</span>
                      <span style={s.demoRoleTitle}>{acc.title}</span>
                    </div>
                    <div style={s.demoRoleDesc}>{acc.desc}</div>
                    <div style={s.demoRoleAction}>
                      {isBusy ? 'Signing in…' : 'Launch Portal →'}
                    </div>
                  </button>
                )
              })}
            </div>

            <div style={s.modalFooter}>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Sandbox mode uses simulated bank transfers &amp; logged SMS.
              </span>
              <Link to="/register" style={s.modalRegisterLink} onClick={() => setShowDemoModal(false)}>
                Or Sign Up Free with your own company →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const s = {
  page: {
    minHeight: '100vh',
    background: '#f8fafc',
    color: '#0f172a',
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
  },
  navbar: {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    background: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(8px)',
    borderBottom: '1px solid #e2e8f0',
  },
  navInner: {
    maxWidth: '1140px',
    margin: '0 auto',
    padding: '14px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '16px',
    flexWrap: 'wrap',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    textDecoration: 'none',
    color: '#0f172a',
  },
  brandIcon: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '18px',
  },
  brandName: { fontSize: '18px', fontWeight: '800', lineHeight: 1.1 },
  brandTag: { fontSize: '11px', color: '#64748b' },
  navLinks: {
    display: 'flex',
    alignItems: 'center',
    gap: '22px',
    flexWrap: 'wrap',
  },
  navLink: {
    fontSize: '14px',
    fontWeight: '500',
    color: '#475569',
    textDecoration: 'none',
  },
  navActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  btnOutlineSmall: {
    padding: '8px 16px',
    borderRadius: '8px',
    border: '1.5px solid #cbd5e1',
    color: '#0f172a',
    fontSize: '13px',
    fontWeight: '600',
    textDecoration: 'none',
    background: '#fff',
  },
  btnPrimarySmall: {
    padding: '9px 16px',
    borderRadius: '8px',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    color: '#fff',
    fontSize: '13px',
    fontWeight: '700',
    textDecoration: 'none',
  },
  hero: {
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 55%, #0f3460 100%)',
    color: '#fff',
    padding: '64px 24px',
  },
  heroGrid: {
    maxWidth: '1140px',
    margin: '0 auto',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '40px',
    alignItems: 'center',
  },
  heroCopy: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  pillBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    width: 'fit-content',
    padding: '6px 14px',
    borderRadius: '999px',
    background: 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.18)',
    color: '#6ee7b7',
    fontSize: '12px',
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 'clamp(28px, 4vw, 44px)',
    fontWeight: '800',
    lineHeight: 1.15,
    margin: 0,
  },
  heroDesc: {
    fontSize: '15px',
    lineHeight: 1.7,
    color: '#cbd5e1',
    margin: 0,
  },
  heroButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px',
    marginTop: '4px',
  },
  btnEmerald: {
    padding: '13px 22px',
    borderRadius: '10px',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    color: '#fff',
    fontSize: '14px',
    fontWeight: '700',
    textDecoration: 'none',
    boxShadow: '0 10px 24px rgba(16,185,129,0.28)',
  },
  btnDemo: {
    padding: '13px 20px',
    borderRadius: '10px',
    background: 'rgba(251, 191, 36, 0.16)',
    border: '1px solid rgba(252, 211, 77, 0.45)',
    color: '#fde68a',
    fontSize: '14px',
    fontWeight: '700',
    cursor: 'pointer',
  },
  btnGhostLight: {
    padding: '13px 20px',
    borderRadius: '10px',
    background: 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.24)',
    color: '#fff',
    fontSize: '14px',
    fontWeight: '600',
    textDecoration: 'none',
  },
  heroHint: {
    fontSize: '12px',
    color: '#cbd5e1',
    lineHeight: 1.6,
    margin: 0,
  },
  snapshotCard: {
    background: '#fff',
    color: '#0f172a',
    borderRadius: '18px',
    padding: '24px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  snapshotHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #f1f5f9',
    paddingBottom: '12px',
    gap: '12px',
  },
  snapshotEyebrow: {
    fontSize: '11px',
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: '0.06em',
  },
  snapshotTitle: { fontSize: '16px', fontWeight: '700', marginTop: '2px' },
  approvedBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: '700',
    background: '#ecfdf5',
    color: '#047857',
    border: '1px solid #a7f3d0',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '12px',
  },
  metricBox: {
    padding: '12px 14px',
    borderRadius: '12px',
    border: '1px solid',
  },
  metricLabel: { fontSize: '11px', color: '#475569', fontWeight: '600' },
  metricValue: { fontSize: '18px', fontWeight: '800', marginTop: '4px' },
  snapshotFooter: {
    background: '#0f172a',
    color: '#f1f5f9',
    borderRadius: '10px',
    padding: '12px 14px',
    fontSize: '12px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
  },
  txnCode: { color: '#34d399', fontWeight: '700' },
  complianceStrip: {
    background: '#fff',
    borderBottom: '1px solid #e2e8f0',
    padding: '28px 24px',
  },
  complianceGrid: {
    maxWidth: '1140px',
    margin: '0 auto',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '20px',
    textAlign: 'center',
  },
  complianceItem: {},
  complianceTitle: { fontSize: '17px', fontWeight: '800', color: '#0f172a' },
  complianceSub: { fontSize: '12px', color: '#64748b', marginTop: '4px' },
  section: {
    maxWidth: '1140px',
    margin: '0 auto',
    padding: '56px 24px',
  },
  sectionHeader: {
    textAlign: 'center',
    maxWidth: '640px',
    margin: '0 auto 36px',
  },
  eyebrow: {
    fontSize: '11px',
    fontWeight: '800',
    color: '#059669',
    letterSpacing: '0.08em',
  },
  sectionTitle: {
    fontSize: '26px',
    fontWeight: '800',
    color: '#0f172a',
    margin: '8px 0',
  },
  sectionSub: {
    fontSize: '14px',
    color: '#64748b',
    lineHeight: 1.6,
    margin: 0,
  },
  stepsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '20px',
  },
  stepCard: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '16px',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  stepBadge: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    color: '#fff',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: '16px', fontWeight: '700', margin: 0, color: '#0f172a' },
  cardDesc: { fontSize: '13px', color: '#475569', lineHeight: 1.6, margin: 0 },
  portalsSection: {
    background: '#fff',
    borderTop: '1px solid #e2e8f0',
    borderBottom: '1px solid #e2e8f0',
    padding: '56px 24px',
  },
  portalsInner: {
    maxWidth: '1140px',
    margin: '0 auto',
  },
  portalsTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '28px',
  },
  btnNavy: {
    padding: '10px 18px',
    borderRadius: '10px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff',
    fontSize: '13px',
    fontWeight: '700',
    textDecoration: 'none',
  },
  portalsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: '16px',
  },
  portalCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  ctaWrap: {
    maxWidth: '1140px',
    margin: '0 auto',
    padding: '48px 24px',
  },
  ctaBox: {
    borderRadius: '18px',
    padding: '36px',
    background: 'linear-gradient(135deg, #085041, #0f3460)',
    color: '#fff',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '24px',
  },
  ctaTitle: { fontSize: '24px', fontWeight: '800', margin: '0 0 8px' },
  ctaDesc: { fontSize: '14px', color: '#d1fae5', margin: 0, lineHeight: 1.6 },
  ctaButtons: { display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' },
  btnWhiteEmerald: {
    padding: '13px 22px',
    borderRadius: '10px',
    background: '#fff',
    color: '#065f46',
    fontSize: '14px',
    fontWeight: '700',
    textDecoration: 'none',
  },
  footer: {
    borderTop: '1px solid #e2e8f0',
    padding: '24px',
    textAlign: 'center',
    fontSize: '12px',
    color: '#64748b',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 50,
    background: 'rgba(15, 23, 42, 0.65)',
    backdropFilter: 'blur(3px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
  },
  modalCard: {
    width: '100%',
    maxWidth: '640px',
    maxHeight: '90vh',
    overflowY: 'auto',
    background: '#fff',
    borderRadius: '18px',
    padding: '24px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    borderBottom: '1px solid #f1f5f9',
    paddingBottom: '12px',
  },
  modalTitle: { margin: 0, fontSize: '18px', fontWeight: '800', color: '#0f172a' },
  modalSub: { margin: '4px 0 0', fontSize: '12px', color: '#64748b' },
  modalClose: {
    border: 'none',
    background: '#f1f5f9',
    borderRadius: '8px',
    padding: '6px 10px',
    cursor: 'pointer',
    fontSize: '14px',
  },
  demoError: {
    background: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#991b1b',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '12px',
  },
  demoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '12px',
  },
  demoRoleBtn: {
    textAlign: 'left',
    padding: '14px',
    borderRadius: '12px',
    border: '1.5px solid #e2e8f0',
    background: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  demoRoleTop: { display: 'flex', alignItems: 'center', gap: '8px' },
  demoRoleTitle: { fontSize: '13px', fontWeight: '700', color: '#0f172a' },
  demoRoleDesc: { fontSize: '12px', color: '#475569', lineHeight: 1.5 },
  demoRoleAction: { fontSize: '12px', fontWeight: '700', color: '#059669', marginTop: '2px' },
  modalFooter: {
    borderTop: '1px solid #f1f5f9',
    paddingTop: '12px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
  },
  modalRegisterLink: {
    fontSize: '12px',
    fontWeight: '700',
    color: '#059669',
    textDecoration: 'none',
  },
}
