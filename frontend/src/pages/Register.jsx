import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api/axios'

function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    password_confirmation: '', role: 'hr'
  })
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
      const res = await api.post('/register', form)
      localStorage.setItem('token', res.data.token)
      localStorage.setItem('user', JSON.stringify(res.data.user))

      const role = res.data.user.role
      if (role === 'hr') navigate('/hr')
      else if (role === 'bank_officer') navigate('/bank')
      else navigate('/employee')

    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.logo}>💳</div>
        <h1 style={styles.title}>SoloPay</h1>
        <p style={styles.subtitle}>Create your account</p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={styles.field}>
            <label style={styles.label}>Full Name</label>
            <input style={styles.input} type="text" name="name"
              value={form.name} onChange={handleChange}
              placeholder="Solomon Bekele" required />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Email</label>
            <input style={styles.input} type="email" name="email"
              value={form.email} onChange={handleChange}
              placeholder="you@company.com" required />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Role</label>
            <select style={styles.input} name="role"
              value={form.role} onChange={handleChange}>
              <option value="hr">HR Manager</option>
              <option value="bank_officer">Bank Officer</option>
              <option value="employee">Employee</option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input style={styles.input} type="password" name="password"
              value={form.password} onChange={handleChange}
              placeholder="••••••••" required />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Confirm Password</label>
            <input style={styles.input} type="password"
              name="password_confirmation"
              value={form.password_confirmation} onChange={handleChange}
              placeholder="••••••••" required />
          </div>

          <button style={styles.button} type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p style={styles.link}>
          Already have an account?{' '}
          <Link to="/login" style={styles.a}>Sign in</Link>
        </p>
      </div>
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
  },
  card: {
    background: '#fff',
    borderRadius: '16px',
    padding: '40px',
    width: '100%',
    maxWidth: '420px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    textAlign: 'center',
  },
  logo: { fontSize: '48px', marginBottom: '8px' },
  title: { fontSize: '28px', fontWeight: '700', color: '#1a1a2e', margin: '0' },
  subtitle: { fontSize: '14px', color: '#888', marginBottom: '24px', marginTop: '4px' },
  error: {
    background: '#fff0f0', color: '#e53e3e',
    padding: '10px 16px', borderRadius: '8px',
    marginBottom: '16px', fontSize: '14px',
  },
  field: { marginBottom: '14px', textAlign: 'left' },
  label: { display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '6px', color: '#444' },
  input: {
    width: '100%', padding: '10px 14px',
    border: '1.5px solid #e2e8f0', borderRadius: '8px',
    fontSize: '14px', outline: 'none',
  },
  button: {
    width: '100%', padding: '12px',
    background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '15px', fontWeight: '600', cursor: 'pointer', marginTop: '8px',
  },
  link: { marginTop: '20px', fontSize: '13px', color: '#666' },
  a: { color: '#0f3460', fontWeight: '600', textDecoration: 'none' },
}

export default Register