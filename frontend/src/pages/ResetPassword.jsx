import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import api from '../api/axios'

function ResetPassword() {
  const [searchParams]  = useSearchParams()
  const navigate        = useNavigate()

  const [form, setForm] = useState({
    token:                 searchParams.get('token') || '',
    // decodeURIComponent handles %40 → @ and other encoded chars in the URL
    email:                 decodeURIComponent(searchParams.get('email') || ''),
    password:              '',
    password_confirmation: '',
  })
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    // If no token in URL, the link is invalid
    if (!form.token || !form.email) {
      setError('Invalid or missing reset link. Please request a new one.')
    }
  }, [])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password !== form.password_confirmation) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await api.post('/reset-password', form)
      setSuccess(true)
      // Redirect to login after 3 seconds
      setTimeout(() => navigate('/login'), 3000)
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed. The link may have expired.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.wrap}>
      <div style={s.card}>
        <div style={s.logo}>🔐</div>
        <h1 style={s.title}>Reset Password</h1>
        <p style={s.subtitle}>Enter your new password below.</p>

        {success ? (
          <div style={s.successBox}>
            <div style={s.successIcon}>✅</div>
            <p style={s.successText}>Password reset successfully!</p>
            <p style={s.successHint}>Redirecting you to login in 3 seconds...</p>
            <Link to="/login" style={s.link}>Go to Login now →</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <div style={s.errorBox}>{error}</div>}

            <div style={s.field}>
              <label style={s.label}>Email Address</label>
              <input
                style={s.input}
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="your@email.com"
                required
                autoFocus={!form.email}
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>New Password</label>
              <input
                style={s.input}
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Min. 8 characters"
                required
                autoFocus
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>Confirm New Password</label>
              <input
                style={s.input}
                type="password"
                name="password_confirmation"
                value={form.password_confirmation}
                onChange={handleChange}
                placeholder="Repeat your new password"
                required
              />
            </div>

            <button
              style={{ ...s.btn, opacity: (!form.token || !form.email) ? 0.5 : 1 }}
              type="submit"
              disabled={loading || !form.token || !form.email}
            >
              {loading ? 'Resetting...' : '🔐 Reset Password'}
            </button>

            <div style={s.footer}>
              <Link to="/forgot-password" style={s.link}>Request a new link</Link>
              {' · '}
              <Link to="/login" style={s.link}>Back to Login</Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

const s = {
  wrap: {
    minHeight: '100vh', display: 'flex', alignItems: 'center',
    justifyContent: 'center', background: 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)',
    padding: '20px',
  },
  card: {
    background: '#fff', borderRadius: '16px', padding: '40px 36px',
    width: '100%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    textAlign: 'center',
  },
  logo: { fontSize: '40px', marginBottom: '12px' },
  title: { fontSize: '22px', fontWeight: '700', color: '#1a1a2e', margin: '0 0 8px' },
  subtitle: { fontSize: '14px', color: '#666', margin: '0 0 28px' },
  field: { marginBottom: '16px', textAlign: 'left' },
  label: { display: 'block', fontSize: '13px', fontWeight: '500', color: '#555', marginBottom: '6px' },
  input: {
    width: '100%', padding: '11px 14px', border: '1.5px solid #e2e8f0',
    borderRadius: '8px', fontSize: '14px', outline: 'none',
    boxSizing: 'border-box',
  },
  btn: {
    width: '100%', padding: '12px', marginTop: '4px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '15px', fontWeight: '600', cursor: 'pointer',
  },
  errorBox: {
    background: '#fff5f5', color: '#c53030', border: '1px solid #fed7d7',
    borderRadius: '8px', padding: '10px 14px', fontSize: '13px',
    marginBottom: '16px', textAlign: 'left',
  },
  successBox: { textAlign: 'center', padding: '8px 0' },
  successIcon: { fontSize: '48px', marginBottom: '12px' },
  successText: { fontSize: '15px', color: '#2d6a4f', fontWeight: '600', marginBottom: '8px' },
  successHint: { fontSize: '13px', color: '#666', marginBottom: '20px' },
  footer: { marginTop: '20px', fontSize: '13px', color: '#888' },
  link: { color: '#0f3460', textDecoration: 'none', fontWeight: '500' },
}

export default ResetPassword
