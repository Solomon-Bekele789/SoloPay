import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api/axios'

function Login() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/login', form)
      const { token, user } = res.data
      localStorage.setItem('token', token)
      // Store company_name separately so it stays consistent
      // even if the company name changes between sessions (fix 5.3)
      localStorage.setItem('user', JSON.stringify({
        ...user,
        company_name: user.company,  // keep both for backward compat
      }))
      const role = user.role
      if (role === 'hr') navigate('/hr/dashboard')
      else if (role === 'bank_officer') navigate('/bank/dashboard')
      else if (role === 'admin') navigate('/admin/dashboard')
      else navigate('/employee/portal')
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={{ marginBottom: '12px' }}>
          <Link to="/" style={{ ...s.link, fontSize: '12px' }}>← Back to SoloPay Website</Link>
        </div>

        {/* Logo */}
        <div style={s.logoRow}>
          <span style={s.logoIcon}>💳</span>
          <span style={s.logoText}>SoloPay</span>
        </div>
        <p style={s.subtitle}>Digital Payroll Platform</p>

        {/* Role info badges */}
        <div style={s.rolesRow}>
          {[
            { icon: '🏢', label: 'HR Manager' },
            { icon: '🏦', label: 'Bank Officer' },
            { icon: '👤', label: 'Employee' },
          ].map(r => (
            <div key={r.label} style={s.roleBadge}>
              <span>{r.icon}</span>
              <span style={s.roleLabel}>{r.label}</span>
            </div>
          ))}
        </div>
        <p style={s.rolesNote}>All users sign in from this page</p>

        {error && <div style={s.error}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={s.field}>
            <label style={s.label}>Email Address</label>
            <input
              style={s.input}
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@company.com"
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '4px' }}>
            <Link to="/forgot-password" style={{ ...s.link, fontSize: '12px' }}>Forgot password?</Link>
          </div>
          <div style={s.field}>
            <label style={s.label}>Password</label>
            <input
              style={s.input}
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
            />
          </div>
          <button style={s.btn} type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={s.divider}></div>

        <p style={s.registerNote}>
          Are you a company?{' '}
          <Link to="/register" style={s.link}>Register your company here</Link>
        </p>

      </div>
    </div>
  )
}

const s = {
  page: {
    minHeight: '100vh',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    padding: '20px',
  },
  card: {
    background: '#fff', borderRadius: '20px',
    padding: '40px', width: '100%', maxWidth: '420px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  },
  logoRow: {
    display: 'flex', alignItems: 'center',
    justifyContent: 'center', gap: '10px', marginBottom: '4px',
  },
  logoIcon: { fontSize: '36px' },
  logoText: { fontSize: '26px', fontWeight: '700', color: '#1a1a2e' },
  subtitle: { textAlign: 'center', color: '#888', fontSize: '13px', marginBottom: '20px' },
  rolesRow: {
    display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '6px',
  },
  roleBadge: {
    display: 'flex', alignItems: 'center', gap: '5px',
    background: '#f5f6fa', borderRadius: '20px',
    padding: '5px 12px', fontSize: '12px',
  },
  roleLabel: { color: '#555', fontWeight: '500' },
  rolesNote: {
    textAlign: 'center', fontSize: '11px',
    color: '#aaa', marginBottom: '20px',
  },
  error: {
    background: '#fff0f0', color: '#e53e3e',
    padding: '10px 14px', borderRadius: '8px',
    marginBottom: '16px', fontSize: '13px',
  },
  field: { marginBottom: '16px' },
  label: {
    display: 'block', fontSize: '13px',
    fontWeight: '500', marginBottom: '6px', color: '#444',
  },
  input: {
    width: '100%', padding: '11px 14px',
    border: '1.5px solid #e2e8f0', borderRadius: '8px',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  },
  btn: {
    width: '100%', padding: '12px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '15px', fontWeight: '600', cursor: 'pointer',
  },
  divider: {
    height: '1px', background: '#f0f0f0', margin: '20px 0',
  },
  registerNote: {
    textAlign: 'center', fontSize: '13px', color: '#666', margin: 0,
  },
  link: { color: '#0f3460', fontWeight: '600', textDecoration: 'none' },
}

export default Login