import { useEffect, useState } from 'react'
import api from '../api/axios'

function AdminDashboard() {
  const [officers, setOfficers] = useState([])
  const [form, setForm] = useState({ name: '', email: '' })
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    fetchOfficers()
  }, [])

  const fetchOfficers = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/admin/bank-officers')
      setOfficers(response.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load bank officers.')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setMessage('')
    setError('')

    try {
      const response = await api.post('/admin/bank-officers', form)
      setMessage(response.data.message)
      setForm({ name: '', email: '' })
      fetchOfficers()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create bank officer.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (officerId, officerEmail) => {
    const confirmed = window.confirm(`Delete bank officer ${officerEmail}? This cannot be undone.`)
    if (!confirmed) return

    setMessage('')
    setError('')

    try {
      await api.delete(`/admin/bank-officers/${officerId}`)
      setMessage('Bank officer removed successfully.')
      fetchOfficers()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to remove bank officer.')
    }
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <h1 style={s.heading}>Admin Dashboard</h1>
        <p style={s.description}>
          Manage bank officer accounts for SoloPay. Create new approval users and remove inactive officers safely.
        </p>

        {message && <div style={s.message}>{message}</div>}
        {error && <div style={s.error}>{error}</div>}

        <form onSubmit={handleSubmit} style={s.form}>
          <div style={s.formRow}>
            <label style={s.label}>Name</label>
            <input
              style={s.input}
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Bank officer name"
              required
            />
          </div>

          <div style={s.formRow}>
            <label style={s.label}>Email</label>
            <input
              style={s.input}
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="officer@example.com"
              required
            />
          </div>

          <button style={s.button} type="submit" disabled={submitting}>
            {submitting ? 'Creating officer...' : 'Create Bank Officer'}
          </button>
        </form>

        <div style={s.listSection}>
          <h2 style={s.subheading}>Existing Bank Officers</h2>
          {loading ? (
            <p>Loading officers…</p>
          ) : officers.length === 0 ? (
            <p>No bank officers found.</p>
          ) : (
            <div style={s.tableWrapper}>
              <table style={s.table}>
                <thead>
                  <tr>
                    <th style={s.th}>Name</th>
                    <th style={s.th}>Email</th>
                    <th style={s.th}>Added</th>
                    <th style={s.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {officers.map((officer) => (
                    <tr key={officer.id}>
                      <td style={s.td}>{officer.name}</td>
                      <td style={s.td}>{officer.email}</td>
                      <td style={s.td}>{new Date(officer.created_at).toLocaleString()}</td>
                      <td style={s.td}>
                        <button
                          style={s.deleteButton}
                          type="button"
                          onClick={() => handleDelete(officer.id, officer.email)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const s = {
  page: {
    minHeight: '100vh',
    padding: '20px',
    background: '#f5f7fb',
    display: 'flex',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: '920px',
    padding: '32px',
    borderRadius: '20px',
    background: '#fff',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.08)',
  },
  heading: {
    margin: 0,
    fontSize: '32px',
    color: '#111827',
  },
  description: {
    marginTop: '12px',
    marginBottom: '24px',
    color: '#4b5563',
    lineHeight: '1.6',
  },
  message: {
    marginBottom: '16px',
    padding: '14px 16px',
    borderRadius: '12px',
    background: '#ecfdf5',
    color: '#166534',
  },
  error: {
    marginBottom: '16px',
    padding: '14px 16px',
    borderRadius: '12px',
    background: '#fef2f2',
    color: '#991b1b',
  },
  form: {
    display: 'grid',
    gap: '16px',
    marginBottom: '32px',
  },
  formRow: {
    display: 'grid',
    gap: '8px',
  },
  label: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#111827',
  },
  input: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '10px',
    border: '1px solid #d1d5db',
    fontSize: '15px',
    color: '#111827',
  },
  button: {
    width: 'fit-content',
    padding: '12px 20px',
    borderRadius: '10px',
    border: 'none',
    background: '#1d4ed8',
    color: '#fff',
    fontSize: '15px',
    cursor: 'pointer',
  },
  listSection: {
    marginTop: '16px',
  },
  subheading: {
    marginBottom: '14px',
    color: '#111827',
    fontSize: '22px',
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: '620px',
  },
  th: {
    textAlign: 'left',
    padding: '12px 14px',
    borderBottom: '2px solid #e5e7eb',
    color: '#6b7280',
    fontSize: '14px',
    fontWeight: 700,
  },
  td: {
    padding: '12px 14px',
    borderBottom: '1px solid #e5e7eb',
    color: '#374151',
    fontSize: '15px',
  },
  deleteButton: {
    padding: '8px 12px',
    borderRadius: '10px',
    border: '1px solid #ef4444',
    background: '#fee2e2',
    color: '#b91c1c',
    cursor: 'pointer',
  },
}

export default AdminDashboard
