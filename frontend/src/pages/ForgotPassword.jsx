import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'

function ForgotPassword() {
  const [email, setEmail]       = useState('')
  const [message, setMessage]   = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const res = await api.post('/forgot-password', { email })
      setMessage(res.data.message)
      setSubmitted(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.wrap}>
      <div style={s.card}>
        <div style={s.logo}>💳</div>
        <h1 style={s.title}>Forgot Password</h1>
        <p style={s.subtitle}>
          Enter your email and we'll send you a link to reset your password.
        </p>

        {submitted ? (
          <div style={s.successBox}>
            <div style={s.successIcon}>✅</div>
            <p style={s.successText}>{message}</p>
            <p style={s.successHint}>
              Check your email inbox. The link expires in 60 minutes.
            </p>
            <Link to="/login" style={s.backLink}>← Back to Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <div style={s.errorBox}>{error}</div>}

            <div style={s.field}>
              <label style={s.label}>Email Address</label>
              <input
                style={s.input}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                autoFocus
              />
            </div>

            <button style={s.btn} type="submit" disabled={loading}>
              {loading ? 'Sending...' : '📧 Send Reset Link'}
            </button>

            <div style={s.footer}>
              <Link to="/login" style={s.link}>← Back to Login</Link>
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
  subtitle: { fontSize: '14px', color: '#666', margin: '0 0 28px', lineHeight: '1.5' },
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
  successText: { fontSize: '14px', color: '#2d6a4f', fontWeight: '500', marginBottom: '8px' },
  successHint: { fontSize: '13px', color: '#666', marginBottom: '20px' },
  footer: { marginTop: '20px' },
  link: { fontSize: '13px', color: '#0f3460', textDecoration: 'none', fontWeight: '500' },
  backLink: { fontSize: '13px', color: '#0f3460', textDecoration: 'none', fontWeight: '500' },
}

export default ForgotPassword
