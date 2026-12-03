import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

function ChangePassword() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [form, setForm] = useState({
    current_password:      '',
    password:              '',
    password_confirmation: '',
  })
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password !== form.password_confirmation) {
      setError('New passwords do not match.')
      return
    }
    if (form.password === form.current_password) {
      setError('New password must be different from your current password.')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/change-password', form)

      // Update localStorage with must_change_password = false
      const updatedUser = { ...user, ...res.data.user, must_change_password: false }
      localStorage.setItem('user', JSON.stringify(updatedUser))

      // Redirect to the correct dashboard based on role
      const role = updatedUser.role
      if (role === 'hr')           navigate('/hr/dashboard')
      else if (role === 'bank_officer') navigate('/bank/dashboard')
      else if (role === 'admin')   navigate('/admin/dashboard')
      else                         navigate('/employee/portal')

    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.page}>
      <div style={s.card}>

        <div style={s.logoRow}>
          <span style={s.logoIcon}>💳</span>
          <span style={s.logoText}>SoloPay</span>
        </div>

        <div style={s.iconBox}>🔐</div>
        <h1 style={s.title}>Change Your Password</h1>
        <p style={s.subtitle}>
          {user.must_change_password
            ? <>Welcome, <strong>{user.name}</strong>! For your security, you must set a new password before continuing.</>
            : <>Update the password for <strong>{user.name || user.email}</strong>.</>}
        </p>

        {error && <div style={s.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={s.field}>
            <label style={s.label}>Current (Temporary) Password</label>
            <input
              style={s.input}
              type="password"
              name="current_password"
              value={form.current_password}
              onChange={handleChange}
              placeholder="Enter the password you received"
              required
              autoFocus
            />
          </div>

          <div style={s.divider} />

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

          {/* Password strength hints */}
          <ul style={s.hints}>
            {[
              { text: 'At least 8 characters',          ok: form.password.length >= 8 },
              { text: 'Different from current password', ok: form.password && form.password !== form.current_password },
              { text: 'Passwords match',                 ok: form.password && form.password === form.password_confirmation },
            ].map(hint => (
              <li key={hint.text} style={{ ...s.hint, color: hint.ok ? '#085041' : '#aaa' }}>
                <span style={s.hintIcon}>{hint.ok ? '✅' : '○'}</span>
                {hint.text}
              </li>
            ))}
          </ul>

          <button
            style={{ ...s.btn, opacity: loading ? 0.7 : 1 }}
            type="submit"
            disabled={loading}
          >
            {loading ? 'Changing Password...' : '🔐 Set New Password & Continue'}
          </button>

          {!user.must_change_password && (
            <button
              type="button"
              style={s.backBtn}
              onClick={() => {
                const role = user.role
                if (role === 'hr') navigate('/hr/dashboard')
                else if (role === 'bank_officer') navigate('/bank/dashboard')
                else if (role === 'admin') navigate('/admin/dashboard')
                else navigate('/employee/portal')
              }}
            >
              ← Back to Dashboard
            </button>
          )}
        </form>

      </div>
    </div>
  )
}

const s = {
  page: {
    minHeight: '100vh', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)',
    padding: '20px',
  },
  card: {
    background: '#fff', borderRadius: '20px',
    padding: '40px 36px', width: '100%', maxWidth: '440px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
  },
  logoRow: {
    display: 'flex', alignItems: 'center',
    justifyContent: 'center', gap: '10px', marginBottom: '20px',
  },
  logoIcon: { fontSize: '28px' },
  logoText: { fontSize: '22px', fontWeight: '700', color: '#1a1a2e' },
  iconBox:  { fontSize: '48px', textAlign: 'center', marginBottom: '8px' },
  title:    { fontSize: '20px', fontWeight: '700', color: '#1a1a2e', textAlign: 'center', margin: '0 0 8px' },
  subtitle: { fontSize: '13px', color: '#666', textAlign: 'center', lineHeight: 1.6, marginBottom: '24px' },
  errorBox: {
    background: '#fff5f5', color: '#c53030',
    border: '1px solid #fed7d7', borderRadius: '8px',
    padding: '10px 14px', fontSize: '13px', marginBottom: '16px',
  },
  field:   { marginBottom: '16px' },
  label:   { display: 'block', fontSize: '13px', fontWeight: '500', color: '#444', marginBottom: '6px' },
  input:   {
    width: '100%', padding: '11px 14px',
    border: '1.5px solid #e2e8f0', borderRadius: '8px',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  },
  divider: { height: '1px', background: '#f0f0f0', margin: '8px 0 16px' },
  hints:   { listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: '6px' },
  hint:    { fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' },
  hintIcon:{ fontSize: '14px' },
  btn: {
    width: '100%', padding: '13px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '15px', fontWeight: '600', cursor: 'pointer',
  },
  backBtn: {
    width: '100%', padding: '11px', marginTop: '10px',
    background: '#f5f6fa', color: '#374151',
    border: '1px solid #d1d5db', borderRadius: '8px',
    fontSize: '14px', fontWeight: '500', cursor: 'pointer',
  },
}

export default ChangePassword
