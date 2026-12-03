import { Fragment, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { PaginationBar } from '../components/PaginationBar'

function HRDashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const companyId = user.company_id

  const [activeTab, setActiveTab] = useState('employees')
  const [employees, setEmployees] = useState([])
  const [empMeta, setEmpMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [empPage, setEmpPage] = useState(1)
  const [empSearch, setEmpSearch] = useState('')
  const [empStatusFilter, setEmpStatusFilter] = useState('active')

  const [payrollEmployees, setPayrollEmployees] = useState([])
  const [batches, setBatches] = useState([])
  const [batchMeta, setBatchMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [batchPage, setBatchPage] = useState(1)
  const [batchSearch, setBatchSearch] = useState('')
  const [batchStatusFilter, setBatchStatusFilter] = useState('')
  const [resubmittingBatch, setResubmittingBatch] = useState(null)
  const [draftBatch, setDraftBatch] = useState(null)

  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // Month selection for payroll (defaults to current month YYYY-MM)
  const [targetMonth, setTargetMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })

  // Adjustments keyed by employee_id: { overtime_pay, bonus, advance_deduction, unpaid_leave_deduction }
  const [adjustments, setAdjustments] = useState({})

  // Add Employee Form State
  const [showAddEmployee, setShowAddEmployee] = useState(false)
  const [employeeForm, setEmployeeForm] = useState({
    full_name: '', email: '', phone: '',
    position: '', department: '',
    bank_name: '', bank_account_number: '',
    basic_salary: '', transport_allowance: '0',
    housing_allowance: '0', position_allowance: '0',
  })

  // Edit Employee Modal State
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [editForm, setEditForm] = useState({})

  // Batch Detail Modal State
  const [viewingBatch, setViewingBatch] = useState(null)
  const [batchLoading, setBatchLoading] = useState(false)

  // Bulk Import Modal State
  const [showImportModal, setShowImportModal] = useState(false)
  const [importFile, setImportFile] = useState(null)
  const [importLoading, setImportLoading] = useState(false)
  const [importSummary, setImportSummary] = useState(null)

  // Company Settings State
  const [companyData, setCompanyData] = useState(null)
  const [companyLoading, setCompanyLoading] = useState(false)
  const [companySaving, setCompanySaving] = useState(false)
  const [companyForm, setCompanyForm] = useState({
    name: '',
    tin_number: '',
    industry: '',
    city: '',
    address: '',
    phone: '',
    email: '',
    bank_name: '',
    bank_account_number: '',
    logo_url: '',
  })

  const fetchEmployees = async (page = empPage, search = empSearch, status = empStatusFilter) => {
    try {
      const res = await api.get('/employees', {
        params: {
          page,
          per_page: 15,
          status,
          search: search || undefined,
        },
      })
      setEmployees(res.data.data || [])
      setEmpMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      console.error(err)
    }
  }

  const fetchPayrollEmployees = async () => {
    try {
      const res = await api.get('/employees', {
        params: { status: 'active', per_page: 500 },
      })
      setPayrollEmployees(res.data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    let active = true
    api.get('/employees', { params: { page: 1, per_page: 15, status: 'active' } })
      .then((res) => {
        if (!active) return
        setEmployees(res.data.data || [])
        setEmpMeta({
          current_page: res.data.current_page || 1,
          last_page: res.data.last_page || 1,
          total: res.data.total ?? 0,
        })
      })
      .catch((err) => {
        console.error(err)
      })
    return () => { active = false }
  }, [])

  const fetchBatches = async (page = batchPage, search = batchSearch, status = batchStatusFilter) => {
    try {
      const res = await api.get('/payroll', {
        params: {
          page,
          per_page: 15,
          search: search || undefined,
          status: status || undefined,
        },
      })
      setBatches(res.data.data || [])
      setBatchMeta({
        current_page: res.data.current_page || 1,
        last_page: res.data.last_page || 1,
        total: res.data.total ?? 0,
      })
    } catch (err) {
      console.error(err)
    }
  }

  const fetchCompany = async () => {
    setCompanyLoading(true)
    try {
      const res = await api.get('/companies')
      setCompanyData(res.data)
      setCompanyForm({
        name: res.data.name || '',
        tin_number: res.data.tin_number || '',
        industry: res.data.industry || '',
        city: res.data.city || '',
        address: res.data.address || '',
        phone: res.data.phone || '',
        email: res.data.email || '',
        bank_name: res.data.bank_name || '',
        bank_account_number: res.data.bank_account_number || '',
        logo_url: res.data.logo_url || '',
      })
    } catch (err) {
      console.error(err)
      setMessage(err.response?.data?.message || 'Failed to load company profile')
    } finally {
      setCompanyLoading(false)
    }
  }

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    if (tab === 'employees') fetchEmployees()
    if (tab === 'payroll') fetchBatches()
    if (tab === 'settings') fetchCompany()
    if (tab === 'preview') {
      fetchPayrollEmployees()
    }
  }

  const handleCompanyChange = (e) => {
    setCompanyForm({ ...companyForm, [e.target.name]: e.target.value })
  }

  const handleSaveCompany = async (e) => {
    e.preventDefault()
    setCompanySaving(true)
    try {
      const targetCompanyId = companyData?.id || companyId
      const res = await api.put(`/companies/${targetCompanyId}`, companyForm)
      setCompanyData(res.data.company)
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}')
      if (currentUser.company_name !== companyForm.name) {
        currentUser.company_name = companyForm.name
        localStorage.setItem('user', JSON.stringify(currentUser))
      }
      setMessage('✅ Company profile and bank settings updated successfully!')
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update company settings')
    } finally {
      setCompanySaving(false)
    }
  }

  const handleOpenImportModal = () => {
    setShowImportModal(true)
    setImportFile(null)
    setImportSummary(null)
  }

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/employees/template', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'SoloPay_Employee_Import_Template.csv')
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setMessage('✅ Downloaded employee import CSV template.')
    } catch {
      setMessage('Failed to download CSV template.')
    }
  }

  const handleRunImport = async (e) => {
    e.preventDefault()
    if (!importFile) {
      setMessage('Please select a CSV file to import.')
      return
    }

    setImportLoading(true)
    setImportSummary(null)
    try {
      const formData = new FormData()
      formData.append('file', importFile)

      const res = await api.post('/employees/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setImportSummary(res.data)
      setMessage(`✅ ${res.data.message}`)
      fetchEmployees()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to import employee CSV'
      setMessage(`❌ ${msg}`)
      if (err.response?.data?.errors) {
        setImportSummary({
          imported_count: 0,
          skipped_count: err.response.data.errors.length,
          errors: err.response.data.errors,
        })
      }
    } finally {
      setImportLoading(false)
    }
  }

  const handleEmployeeChange = (e) => {
    setEmployeeForm({ ...employeeForm, [e.target.name]: e.target.value })
  }

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value })
  }

  const handleAddEmployee = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/employees', employeeForm)
      setMessage(`✅ Employee ${employeeForm.full_name} added successfully! Login credentials prepared.`)
      setShowAddEmployee(false)
      setEmployeeForm({
        full_name: '', email: '', phone: '',
        position: '', department: '', bank_name: '',
        bank_account_number: '', basic_salary: '',
        transport_allowance: '0', housing_allowance: '0',
        position_allowance: '0',
      })
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to add employee')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenEdit = (emp) => {
    setEditingEmployee(emp)
    setEditForm({
      full_name: emp.full_name || '',
      email: emp.email || '',
      phone: emp.phone || '',
      position: emp.position || '',
      department: emp.department || '',
      bank_name: emp.bank_name || '',
      bank_account_number: emp.bank_account_number || '',
      basic_salary: emp.basic_salary || '',
      transport_allowance: emp.transport_allowance || '0',
      housing_allowance: emp.housing_allowance || '0',
      position_allowance: emp.position_allowance || '0',
    })
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.put(`/employees/${editingEmployee.id}`, editForm)
      setMessage(`✅ Employee ${editForm.full_name} updated successfully!`)
      setEditingEmployee(null)
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update employee')
    } finally {
      setLoading(false)
    }
  }

  const handleDeactivateEmployee = async (emp) => {
    const confirmed = window.confirm(`Deactivate ${emp.full_name}? Their payroll history and read-only payslips will be preserved.`)
    if (!confirmed) return

    setLoading(true)
    try {
      const res = await api.delete(`/employees/${emp.id}`)
      setMessage(`✅ ${res.data.message || `${emp.full_name} deactivated.`}`)
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to deactivate employee')
    } finally {
      setLoading(false)
    }
  }

  const handleReactivateEmployee = async (emp) => {
    setLoading(true)
    try {
      const res = await api.post(`/employees/${emp.id}/reactivate`)
      setMessage(`✅ ${res.data.message || `${emp.full_name} reactivated.`}`)
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to reactivate employee')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleEmployeeLogin = async (emp) => {
    const actionLabel = emp.login_active ? 'revoke portal login for' : 'restore portal login for'
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${emp.full_name}?`)) return

    setLoading(true)
    try {
      const res = await api.post(`/employees/${emp.id}/toggle-login`)
      setMessage(`✅ ${res.data.message}`)
      fetchEmployees()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update login access')
    } finally {
      setLoading(false)
    }
  }

  const handleAdjustmentChange = (employeeId, field, value) => {
    setAdjustments(prev => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        [field]: value,
      }
    }))
  }

  const buildAdjustmentsPayload = () => {
    return Object.entries(adjustments)
      .filter(([, a]) => (
        Number(a?.overtime_pay) > 0 ||
        Number(a?.bonus) > 0 ||
        Number(a?.advance_deduction) > 0 ||
        Number(a?.unpaid_leave_deduction) > 0
      ))
      .map(([empId, a]) => ({
        employee_id: Number(empId),
        overtime_pay: Number(a?.overtime_pay) || 0,
        bonus: Number(a?.bonus) || 0,
        advance_deduction: Number(a?.advance_deduction) || 0,
        unpaid_leave_deduction: Number(a?.unpaid_leave_deduction) || 0,
      }))
  }

  const handlePreviewPayroll = async () => {
    setLoading(true)
    try {
      const adjustmentsPayload = buildAdjustmentsPayload()
      const res = await api.post('/payroll/preview', {
        company_id: companyId,
        adjustments: adjustmentsPayload,
      })
      setPreview(res.data)
      setActiveTab('preview')
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load payroll preview')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveDraft = async () => {
    if (!targetMonth) {
      setMessage('Please choose a valid month.')
      return
    }

    setLoading(true)
    try {
      const adjustmentsPayload = buildAdjustmentsPayload()
      const res = draftBatch
        ? await api.put(`/payroll/${draftBatch.id}`, {
            month: targetMonth,
            adjustments: adjustmentsPayload,
          })
        : await api.post('/payroll/draft', {
            month: targetMonth,
            adjustments: adjustmentsPayload,
          })

      setMessage(`💾 ${res.data.message || `Draft saved for ${formatMonth(targetMonth)}.`}`)
      setDraftBatch(res.data.batch)
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to save draft')
    } finally {
      setLoading(false)
    }
  }

  const handleResumeDraft = async (batch) => {
    setLoading(true)
    try {
      const [batchRes] = await Promise.all([
        api.get(`/payroll/${batch.id}`),
        fetchPayrollEmployees(),
      ])
      const loadedBatch = batchRes.data
      const loadedAdjustments = {}
      ;(loadedBatch.salary_records || []).forEach((rec) => {
        if (
          Number(rec.overtime_pay) > 0 ||
          Number(rec.bonus) > 0 ||
          Number(rec.advance_deduction) > 0 ||
          Number(rec.unpaid_leave_deduction) > 0
        ) {
          loadedAdjustments[rec.employee_id] = {
            overtime_pay: Number(rec.overtime_pay) || '',
            bonus: Number(rec.bonus) || '',
            advance_deduction: Number(rec.advance_deduction) || '',
            unpaid_leave_deduction: Number(rec.unpaid_leave_deduction) || '',
          }
        }
      })
      setResubmittingBatch(null)
      setDraftBatch(loadedBatch)
      setTargetMonth(loadedBatch.month)
      setAdjustments(loadedAdjustments)
      setPreview(null)
      setActiveTab('preview')
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load draft batch')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteDraft = async (batch) => {
    if (!window.confirm(`Delete the ${formatMonth(batch.month)} payroll draft?`)) return
    setLoading(true)
    try {
      const res = await api.delete(`/payroll/${batch.id}`)
      setMessage(`🗑️ ${res.data.message}`)
      if (draftBatch?.id === batch.id) {
        setDraftBatch(null)
        setAdjustments({})
      }
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to delete draft')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitPayroll = async () => {
    if (!targetMonth && !resubmittingBatch) {
      setMessage('Please choose a valid month.')
      return
    }

    setLoading(true)
    try {
      const adjustmentsPayload = buildAdjustmentsPayload()
      if (resubmittingBatch) {
        await api.post(`/payroll/${resubmittingBatch.id}/resubmit`, {
          adjustments: adjustmentsPayload,
        })
        setMessage(`✅ ${formatMonth(resubmittingBatch.month)} payroll updated and resubmitted to bank!`)
      } else {
        await api.post('/payroll/submit', {
          company_id: companyId,
          month: targetMonth,
          adjustments: adjustmentsPayload,
        })
        setMessage(`✅ Payroll for ${formatMonth(targetMonth)} submitted to bank successfully!`)
      }
      setPreview(null)
      setAdjustments({})
      setResubmittingBatch(null)
      setDraftBatch(null)
      setActiveTab('payroll')
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Submission failed')
    } finally {
      setLoading(false)
    }
  }

  const handleStartEditResubmit = async (batch) => {
    setLoading(true)
    try {
      const [batchRes] = await Promise.all([
        api.get(`/payroll/${batch.id}`),
        fetchPayrollEmployees(),
      ])
      const loadedBatch = batchRes.data
      const loadedAdjustments = {}
      ;(loadedBatch.salary_records || []).forEach((rec) => {
        if (
          Number(rec.overtime_pay) > 0 ||
          Number(rec.bonus) > 0 ||
          Number(rec.advance_deduction) > 0 ||
          Number(rec.unpaid_leave_deduction) > 0
        ) {
          loadedAdjustments[rec.employee_id] = {
            overtime_pay: Number(rec.overtime_pay) || '',
            bonus: Number(rec.bonus) || '',
            advance_deduction: Number(rec.advance_deduction) || '',
            unpaid_leave_deduction: Number(rec.unpaid_leave_deduction) || '',
          }
        }
      })
      setResubmittingBatch(loadedBatch)
      setTargetMonth(loadedBatch.month)
      setAdjustments(loadedAdjustments)
      setPreview(null)
      setActiveTab('preview')
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load rejected batch for editing')
    } finally {
      setLoading(false)
    }
  }

  const handleResubmitPayroll = async (batch) => {
    if (!window.confirm(`Resubmit the ${formatMonth(batch.month)} payroll to the bank (preserving existing adjustments)?`)) return
    setLoading(true)
    try {
      await api.post(`/payroll/${batch.id}/resubmit`)
      setMessage(`✅ ${formatMonth(batch.month)} payroll resubmitted successfully! The bank will review it again.`)
      fetchBatches()
    } catch (err) {
      setMessage(err.response?.data?.message || 'Resubmission failed')
    } finally {
      setLoading(false)
    }
  }

  const handleViewBatchDetails = async (batch) => {
    setBatchLoading(true)
    try {
      const res = await api.get(`/payroll/${batch.id}`)
      setViewingBatch(res.data)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load batch details')
    } finally {
      setBatchLoading(false)
    }
  }

  const handleDownloadReport = async (endpoint, filename) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setMessage(`✅ Report "${filename}" downloaded successfully.`)
    } catch {
      setMessage('Failed to download report. Please try again.')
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
    try {
      const [year, m] = month.split('-')
      return new Date(year, m - 1).toLocaleString('default', { month: 'long', year: 'numeric' })
    } catch {
      return month
    }
  }

  return (
    <div style={s.wrap}>
      {/* Sidebar */}
      <div style={s.sidebar}>
        <div style={s.sideTop}>
          <div style={s.logo}>💳</div>
          <div style={s.logoText}>SoloPay</div>
          <div style={s.userInfo}>
            <div style={s.userAvatar}>👤</div>
            <div>
              <div style={s.userName}>{user.name}</div>
              <div style={s.userRole}>HR Manager</div>
            </div>
          </div>
        </div>
        <nav style={s.nav}>
          {[
            { key: 'employees', icon: '👥', label: 'Employees' },
            { key: 'payroll', icon: '💰', label: 'Payroll History' },
            { key: 'preview', icon: '📋', label: 'Run Payroll' },
            { key: 'settings', icon: '🏢', label: 'Company Settings' },
          ].map(item => (
            <button
              key={item.key}
              style={{ ...s.navBtn, ...(activeTab === item.key ? s.navBtnActive : {}) }}
              onClick={() => handleTabChange(item.key)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button style={s.logoutBtn} onClick={() => navigate('/change-password')}>🔐 Change Password</button>
          <button style={s.logoutBtn} onClick={handleLogout}>🚪 Logout</button>
        </div>
      </div>

      {/* Main content */}
      <div style={s.main}>
        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.pageTitle}>
              {activeTab === 'employees' && 'Employee Management'}
              {activeTab === 'payroll' && 'Payroll History'}
              {activeTab === 'preview' && 'Run Monthly Payroll'}
              {activeTab === 'settings' && 'Company Profile & Banking Settings'}
            </h1>
            <p style={s.pageSub}>
              {activeTab === 'employees' && `${empMeta.total} ${empStatusFilter === 'all' ? '' : `${empStatusFilter} `}employee${empMeta.total !== 1 ? 's' : ''}`}
              {activeTab === 'payroll' && `${batchMeta.total} payroll batch${batchMeta.total !== 1 ? 'es' : ''}`}
              {activeTab === 'preview' && (resubmittingBatch
                ? `Editing adjustments & resubmitting rejected batch for ${formatMonth(resubmittingBatch.month)}`
                : 'Enter monthly adjustments, preview net earnings and submit to bank')}
              {activeTab === 'settings' && 'Manage legal entity information, Ethiopian TIN, and funding bank details'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            {activeTab === 'employees' && (
              <>
                <button style={s.secondaryBtn} onClick={handleOpenImportModal} title="Bulk upload employees using CSV">
                  📥 Import CSV
                </button>
                <button style={s.primaryBtn} onClick={() => setShowAddEmployee(!showAddEmployee)}>
                  {showAddEmployee ? '✕ Close Form' : '+ Add Employee'}
                </button>
              </>
            )}
            {activeTab === 'employees' && empMeta.total > 0 && (
              <button style={s.secondaryBtn} onClick={() => handleTabChange('preview')}>
                💰 Go to Run Payroll
              </button>
            )}
          </div>
        </div>

        {/* Suspended Company Warning */}
        {(companyData?.status === 'suspended' || user.company_status === 'suspended') && (
          <div style={s.warningBanner}>
            ⚠️ Your company account is currently suspended. Read-only access and compliance exports remain available, while payroll submissions and employee changes are blocked.
          </div>
        )}

        {/* Message Banner */}
        {message && (
          <div style={s.messageBox}>
            <span>{message}</span>
            <button style={s.closeMsg} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {/* ── Add Employee Form ────────────────────────────────────────── */}
        {showAddEmployee && (
          <div style={s.formCard}>
            <h3 style={s.formTitle}>Add New Employee</h3>
            <form onSubmit={handleAddEmployee}>
              <div style={s.formGrid}>
                {[
                  { name: 'full_name', label: 'Full Name', placeholder: 'Abebe Kebede' },
                  { name: 'email', label: 'Email', placeholder: 'abebe@company.com', type: 'email' },
                  { name: 'phone', label: 'Phone', placeholder: '+251 91 234 5678' },
                  { name: 'position', label: 'Position', placeholder: 'Software Engineer' },
                  { name: 'department', label: 'Department', placeholder: 'Engineering' },
                  { name: 'bank_name', label: 'Bank Name', placeholder: 'Commercial Bank of Ethiopia' },
                  { name: 'bank_account_number', label: 'Account Number', placeholder: '1000123456789' },
                  { name: 'basic_salary', label: 'Basic Salary (ETB)', placeholder: '15000', type: 'number' },
                  { name: 'transport_allowance', label: 'Transport Allowance (ETB)', placeholder: '0', type: 'number' },
                  { name: 'housing_allowance', label: 'Housing Allowance (ETB)', placeholder: '0', type: 'number' },
                  { name: 'position_allowance', label: 'Position Allowance (ETB)', placeholder: '0', type: 'number' },
                ].map(field => (
                  <div key={field.name} style={s.field}>
                    <label style={s.label}>{field.label}</label>
                    <input
                      style={s.input}
                      type={field.type || 'text'}
                      name={field.name}
                      value={employeeForm[field.name]}
                      onChange={handleEmployeeChange}
                      placeholder={field.placeholder}
                      required={!['transport_allowance', 'housing_allowance', 'position_allowance'].includes(field.name)}
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                <button style={s.primaryBtn} type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Employee'}
                </button>
                <button style={s.cancelBtn} type="button" onClick={() => setShowAddEmployee(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Employees Tab ────────────────────────────────────────────── */}
        {activeTab === 'employees' && (
          <div style={s.card}>
            <div style={s.tableToolbar}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search by name, email, position, or department..."
                value={empSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setEmpSearch(val)
                  setEmpPage(1)
                  fetchEmployees(1, val, empStatusFilter)
                }}
              />
              <select
                style={s.selectInput}
                value={empStatusFilter}
                onChange={(e) => {
                  const val = e.target.value
                  setEmpStatusFilter(val)
                  setEmpPage(1)
                  fetchEmployees(1, empSearch, val)
                }}
              >
                <option value="active">Active Employees</option>
                <option value="inactive">Inactive Employees</option>
                <option value="all">All Employees</option>
              </select>
            </div>
            {employees.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>👥</div>
                <p>No {empStatusFilter === 'all' ? '' : `${empStatusFilter} `}employees found.</p>
              </div>
            ) : (
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Name', 'Position', 'Department', 'Bank & Account', 'Basic Salary', 'Allowances', 'Status', 'Actions'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.map(emp => {
                    const totalAllowances = Number(emp.transport_allowance || 0) + Number(emp.housing_allowance || 0) + Number(emp.position_allowance || 0)
                    return (
                      <tr key={emp.id} style={s.tr}>
                        <td style={s.td}>
                          <div style={s.empName}>{emp.full_name}</div>
                          <div style={s.empEmail}>{emp.email} · {emp.phone}</div>
                        </td>
                        <td style={s.td}>{emp.position}</td>
                        <td style={s.td}>{emp.department}</td>
                        <td style={s.td}>
                          <div>{emp.bank_name}</div>
                          <div style={s.empEmail}>{emp.bank_account_number}</div>
                        </td>
                        <td style={s.td}>ETB {Number(emp.basic_salary).toLocaleString()}</td>
                        <td style={s.td}>ETB {totalAllowances.toLocaleString()}</td>
                        <td style={s.td}>
                          <span style={{
                            ...s.badge,
                            background: emp.status === 'active' ? '#e1f5ee' : '#f1f5f9',
                            color: emp.status === 'active' ? '#085041' : '#475569',
                          }}>
                            {emp.status}
                          </span>
                          {emp.login_active === false && (
                            <div style={{ fontSize: '11px', color: '#991b1b', marginTop: '4px' }}>
                              Login disabled
                            </div>
                          )}
                        </td>
                        <td style={s.td}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              style={s.actionEditBtn}
                              onClick={() => handleOpenEdit(emp)}
                              title="Edit Employee"
                            >
                              ✏️ Edit
                            </button>
                            {emp.login_active !== null && (
                              <button
                                style={s.actionViewBtn}
                                onClick={() => handleToggleEmployeeLogin(emp)}
                                title={emp.login_active ? 'Revoke portal login' : 'Restore portal login'}
                              >
                                {emp.login_active ? '🔒 Revoke Login' : '🔓 Enable Login'}
                              </button>
                            )}
                            {emp.status === 'active' ? (
                              <button
                                style={s.actionDeleteBtn}
                                onClick={() => handleDeactivateEmployee(emp)}
                                title="Deactivate Employee"
                              >
                                🛑 Deactivate
                              </button>
                            ) : (
                              <button
                                style={s.actionViewBtn}
                                onClick={() => handleReactivateEmployee(emp)}
                                title="Reactivate Employee"
                              >
                                ♻️ Reactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            <PaginationBar
              meta={empMeta}
              onPageChange={(page) => {
                setEmpPage(page)
                fetchEmployees(page, empSearch, empStatusFilter)
              }}
            />
          </div>
        )}

        {/* ── Payroll History Tab ──────────────────────────────────────── */}
        {activeTab === 'payroll' && (
          <div style={s.card}>
            <div style={s.tableToolbar}>
              <input
                style={s.searchInput}
                type="search"
                placeholder="Search by month (YYYY-MM) or bank reference..."
                value={batchSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setBatchSearch(val)
                  setBatchPage(1)
                  fetchBatches(1, val, batchStatusFilter)
                }}
              />
              <select
                style={s.selectInput}
                value={batchStatusFilter}
                onChange={(e) => {
                  const val = e.target.value
                  setBatchStatusFilter(val)
                  setBatchPage(1)
                  fetchBatches(1, batchSearch, val)
                }}
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="processed">Processed</option>
                <option value="bank_rejected">Bank Rejected</option>
              </select>
            </div>
            {batches.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>💰</div>
                <p>No payroll batches found. Go to Run Payroll to submit your first batch.</p>
              </div>
            ) : (
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Month', 'Total Gross', 'Total Tax', 'Total Net', 'Status', 'Date', 'Actions'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batches.map(batch => (
                    <Fragment key={batch.id}>
                      <tr style={s.tr}>
                        <td style={s.td}>
                          <strong>{formatMonth(batch.month)}</strong>
                        </td>
                        <td style={s.td}>ETB {Number(batch.total_gross).toLocaleString()}</td>
                        <td style={s.td}>ETB {Number(batch.total_tax).toLocaleString()}</td>
                        <td style={s.td}>
                          <strong style={{ color: '#085041' }}>
                            ETB {Number(batch.total_net).toLocaleString()}
                          </strong>
                        </td>
                        <td style={s.td}>
                          <span style={{
                            ...s.badge,
                            background: batch.status === 'processed' ? '#e1f5ee'
                              : batch.status === 'bank_rejected' ? '#fcebeb' : '#faeeda',
                            color: batch.status === 'processed' ? '#085041'
                              : batch.status === 'bank_rejected' ? '#791f1f' : '#633806',
                          }}>
                            {batch.status}
                          </span>
                        </td>
                        <td style={s.td}>{new Date(batch.created_at).toLocaleDateString()}</td>
                        <td style={s.td}>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              style={s.actionViewBtn}
                              onClick={() => handleViewBatchDetails(batch)}
                              disabled={batchLoading}
                            >
                              👁️ Details
                            </button>
                            {batch.status === 'draft' && (
                              <>
                                <button
                                  style={s.actionEditBtn}
                                  onClick={() => handleResumeDraft(batch)}
                                  disabled={loading}
                                >
                                  ✏️ Resume Draft
                                </button>
                                <button
                                  style={s.actionDeleteBtn}
                                  onClick={() => handleDeleteDraft(batch)}
                                  disabled={loading}
                                >
                                  🗑️ Delete
                                </button>
                              </>
                            )}
                            {batch.status === 'bank_rejected' && (
                              <>
                                <button
                                  style={s.actionEditBtn}
                                  onClick={() => handleStartEditResubmit(batch)}
                                  disabled={loading}
                                >
                                  ✏️ Edit & Resubmit
                                </button>
                                <button
                                  style={s.resubmitBtn}
                                  onClick={() => handleResubmitPayroll(batch)}
                                  disabled={loading}
                                >
                                  🔄 Quick Resubmit
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {batch.status === 'bank_rejected' && batch.rejection_reason && (
                        <tr key={`reject-${batch.id}`}>
                          <td colSpan={7} style={s.rejectionRow}>
                            <span style={s.rejectionIcon}>❌</span>
                            <strong>Rejection reason:</strong> {batch.rejection_reason}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            )}
            <PaginationBar
              meta={batchMeta}
              onPageChange={(page) => {
                setBatchPage(page)
                fetchBatches(page, batchSearch, batchStatusFilter)
              }}
            />
          </div>
        )}

        {/* ── Run Payroll Tab (Adjustments & Preview) ───────────────────── */}
        {activeTab === 'preview' && (
          <div>
            {resubmittingBatch && (
              <div style={s.resubmitBanner}>
                <div>
                  <strong>Editing Rejected Batch ({formatMonth(resubmittingBatch.month)})</strong>
                  {resubmittingBatch.rejection_reason && (
                    <div style={{ fontSize: '12px', marginTop: '2px' }}>
                      Bank reason: {resubmittingBatch.rejection_reason}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  style={s.cancelBtn}
                  onClick={() => {
                    setResubmittingBatch(null)
                    setAdjustments({})
                    setPreview(null)
                  }}
                >
                  Cancel Resubmit Edit
                </button>
              </div>
            )}

            {draftBatch && !resubmittingBatch && (
              <div style={s.resubmitBanner}>
                <div>
                  <strong>Editing Draft Batch ({formatMonth(draftBatch.month)})</strong>
                </div>
                <button
                  type="button"
                  style={s.cancelBtn}
                  onClick={() => {
                    setDraftBatch(null)
                    setAdjustments({})
                    setPreview(null)
                  }}
                >
                  Clear Draft Selection
                </button>
              </div>
            )}

            {/* Step 1: Adjustments & Target Month Selection */}
            {!preview ? (
              <div>
                <div style={s.filterBar}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <label style={{ fontSize: '13px', fontWeight: '600', color: '#1a1a2e' }}>
                      Payroll Month:
                    </label>
                    <input
                      type="month"
                      style={s.monthInput}
                      value={targetMonth}
                      disabled={Boolean(resubmittingBatch)}
                      onChange={(e) => setTargetMonth(e.target.value)}
                    />
                    <span style={{ fontSize: '13px', color: '#666' }}>
                      Selected: <strong>{formatMonth(targetMonth)}</strong>
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {!resubmittingBatch && (
                      <button
                        type="button"
                        style={s.secondaryBtn}
                        onClick={handleSaveDraft}
                        disabled={loading || payrollEmployees.length === 0}
                      >
                        💾 Save as Draft
                      </button>
                    )}
                    <button
                      style={s.primaryBtn}
                      onClick={handlePreviewPayroll}
                      disabled={loading || payrollEmployees.length === 0}
                    >
                      {loading ? 'Calculating...' : '📋 Calculate & Preview Payroll'}
                    </button>
                  </div>
                </div>

                <div style={s.card}>
                  <div style={{ padding: '16px 20px', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '15px', color: '#1a1a2e' }}>Monthly Adjustments (Optional)</h3>
                      <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#888' }}>
                        Enter overtime, bonuses, or deductions applicable for this month before calculating taxes and pension.
                      </p>
                    </div>
                  </div>

                  {payrollEmployees.length === 0 ? (
                    <div style={s.empty}>
                      <p>No active employees found to run payroll. Please add employees first.</p>
                    </div>
                  ) : (
                    <table style={s.table}>
                      <thead>
                        <tr>
                          {['Employee', 'Basic Salary', 'Overtime (ETB)', 'Bonus (ETB)', 'Advance Deduction (ETB)', 'Unpaid Leave (ETB)'].map(h => (
                            <th key={h} style={s.th}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {payrollEmployees.map(emp => {
                          const empAdj = adjustments[emp.id] || {}
                          return (
                            <tr key={emp.id} style={s.tr}>
                              <td style={s.td}>
                                <div style={s.empName}>{emp.full_name}</div>
                                <div style={s.empEmail}>{emp.position} · {emp.bank_name}</div>
                              </td>
                              <td style={s.td}>
                                ETB {Number(emp.basic_salary).toLocaleString()}
                              </td>
                              <td style={s.td}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  placeholder="0"
                                  style={s.adjInput}
                                  value={empAdj.overtime_pay || ''}
                                  onChange={(e) => handleAdjustmentChange(emp.id, 'overtime_pay', e.target.value)}
                                />
                              </td>
                              <td style={s.td}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  placeholder="0"
                                  style={s.adjInput}
                                  value={empAdj.bonus || ''}
                                  onChange={(e) => handleAdjustmentChange(emp.id, 'bonus', e.target.value)}
                                />
                              </td>
                              <td style={s.td}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  placeholder="0"
                                  style={s.adjInput}
                                  value={empAdj.advance_deduction || ''}
                                  onChange={(e) => handleAdjustmentChange(emp.id, 'advance_deduction', e.target.value)}
                                />
                              </td>
                              <td style={s.td}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  placeholder="0"
                                  style={s.adjInput}
                                  value={empAdj.unpaid_leave_deduction || ''}
                                  onChange={(e) => handleAdjustmentChange(emp.id, 'unpaid_leave_deduction', e.target.value)}
                                />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  )}

                  <div style={{ padding: '16px 20px', background: '#fafafa', borderTop: '1px solid #f0f0f0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    {!resubmittingBatch && (
                      <button
                        type="button"
                        style={s.secondaryBtn}
                        onClick={handleSaveDraft}
                        disabled={loading || payrollEmployees.length === 0}
                      >
                        💾 Save as Draft
                      </button>
                    )}
                    <button
                      style={s.primaryBtn}
                      onClick={handlePreviewPayroll}
                      disabled={loading || payrollEmployees.length === 0}
                    >
                      {loading ? 'Calculating...' : '📋 Calculate & Preview Payroll'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Step 2: Payroll Preview Results */
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div>
                    <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1a1a2e', margin: 0 }}>
                      Previewing {resubmittingBatch ? 'Resubmission' : 'Payroll'} for {formatMonth(targetMonth)}
                    </h2>
                    <p style={{ fontSize: '12px', color: '#666', margin: '4px 0 0 0' }}>
                      Review calculated taxes (Ethiopian PAYE), pension contributions, and net payouts.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button style={s.cancelBtn} onClick={() => setPreview(null)}>
                      ✏️ Edit Adjustments
                    </button>
                    <button
                      style={{ ...s.primaryBtn, opacity: preview.has_negative_net ? 0.5 : 1 }}
                      onClick={handleSubmitPayroll}
                      disabled={loading || preview.has_negative_net}
                    >
                      {loading ? 'Submitting...' : (resubmittingBatch ? '🔄 Resubmit to Bank' : '🚀 Submit to Bank')}
                    </button>
                  </div>
                </div>

                {preview.has_negative_net && (
                  <div style={s.warningBanner}>
                    ⚠️ One or more employees have negative net pay because deductions exceed earnings. Reduce deductions before submitting.
                  </div>
                )}

                {/* Summary Cards */}
                <div style={s.statsRow}>
                  {[
                    { label: 'Total Gross Pay', value: `ETB ${Number(preview.total_gross).toLocaleString()}`, color: '#0f3460' },
                    { label: 'Total Income Tax (PAYE)', value: `ETB ${Number(preview.total_tax).toLocaleString()}`, color: '#e53e3e' },
                    { label: 'Employee Pension (7%)', value: `ETB ${Number(preview.total_pension).toLocaleString()}`, color: '#BA7517' },
                    { label: 'Total Net Payout', value: `ETB ${Number(preview.total_net).toLocaleString()}`, color: '#085041' },
                  ].map(stat => (
                    <div key={stat.label} style={s.statCard}>
                      <div style={{ ...s.statValue, color: stat.color }}>{stat.value}</div>
                      <div style={s.statLabel}>{stat.label}</div>
                    </div>
                  ))}
                </div>

                {/* Employee Breakdown Table */}
                <div style={s.card}>
                  <table style={s.table}>
                    <thead>
                      <tr>
                        {['Employee', 'Bank Info', 'Gross', 'Taxable Inc.', 'Income Tax', 'Pension (7%)', 'Deductions', 'Net Payout'].map(h => (
                          <th key={h} style={s.th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.employees.map(emp => (
                        <tr
                          key={emp.employee_id}
                          style={{
                            ...s.tr,
                            background: emp.has_negative_net ? '#fff5f5' : undefined,
                          }}
                        >
                          <td style={s.td}>
                            <div style={s.empName}>{emp.full_name}</div>
                          </td>
                          <td style={s.td}>
                            <div>{emp.bank_name}</div>
                            <div style={s.empEmail}>{emp.bank_account}</div>
                          </td>
                          <td style={s.td}>ETB {Number(emp.gross_salary).toLocaleString()}</td>
                          <td style={s.td}>ETB {Number(emp.taxable_income).toLocaleString()}</td>
                          <td style={{ ...s.td, color: '#e53e3e' }}>ETB {Number(emp.income_tax).toLocaleString()}</td>
                          <td style={{ ...s.td, color: '#BA7517' }}>ETB {Number(emp.employee_pension).toLocaleString()}</td>
                          <td style={s.td}>ETB {Number(emp.total_deductions).toLocaleString()}</td>
                          <td style={s.td}>
                            <strong style={{ color: emp.has_negative_net ? '#b91c1c' : '#085041' }}>
                              ETB {Number(emp.net_salary).toLocaleString()}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ padding: '16px 20px', borderTop: '1px solid #f0f0f0', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button style={s.cancelBtn} onClick={() => setPreview(null)}>
                      ✏️ Edit Adjustments
                    </button>
                    <button
                      style={{ ...s.primaryBtn, opacity: preview.has_negative_net ? 0.5 : 1 }}
                      onClick={handleSubmitPayroll}
                      disabled={loading || preview.has_negative_net}
                    >
                      {loading ? 'Submitting...' : (resubmittingBatch ? '🔄 Resubmit to Bank' : '🚀 Submit to Bank')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Company Settings Tab ─────────────────────────────────────── */}
        {activeTab === 'settings' && (
          <div style={{ maxWidth: '880px' }}>
            {companyLoading ? (
              <div style={s.card}>
                <div style={s.empty}>⏳ Loading company settings...</div>
              </div>
            ) : (
              <form onSubmit={handleSaveCompany}>
                {/* Section 1: Entity & Tax Information */}
                <div style={{ ...s.card, padding: '24px', marginBottom: '20px' }}>
                  <div style={{ borderBottom: '1px solid #f0f0f0', paddingBottom: '12px', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1a1a2e', margin: 0 }}>
                      🏢 Legal Entity & Tax Information
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>
                      Registered organization identity used on Ethiopian Tax (ERA) and Pension (POESSA) returns.
                    </p>
                  </div>

                  <div style={s.formGrid}>
                    <div style={s.field}>
                      <label style={s.label}>Company Legal Name *</label>
                      <input
                        style={s.input}
                        name="name"
                        value={companyForm.name}
                        onChange={handleCompanyChange}
                        placeholder="e.g. Acme Tech Ethiopia PLC"
                        required
                      />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>Tax Identification Number (TIN) *</label>
                      <input
                        style={s.input}
                        name="tin_number"
                        value={companyForm.tin_number}
                        onChange={handleCompanyChange}
                        placeholder="10-digit Ethiopian TIN e.g. 0012345678"
                        required
                      />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>Industry / Sector *</label>
                      <input
                        style={s.input}
                        name="industry"
                        value={companyForm.industry}
                        onChange={handleCompanyChange}
                        placeholder="e.g. Information Technology"
                        required
                      />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>City *</label>
                      <input
                        style={s.input}
                        name="city"
                        value={companyForm.city}
                        onChange={handleCompanyChange}
                        placeholder="e.g. Addis Ababa"
                        required
                      />
                    </div>
                    <div style={{ ...s.field, gridColumn: 'span 2' }}>
                      <label style={s.label}>Physical Address *</label>
                      <input
                        style={s.input}
                        name="address"
                        value={companyForm.address}
                        onChange={handleCompanyChange}
                        placeholder="e.g. Bole Sub-City, Woreda 03, House 452"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Official Contact Information */}
                <div style={{ ...s.card, padding: '24px', marginBottom: '20px' }}>
                  <div style={{ borderBottom: '1px solid #f0f0f0', paddingBottom: '12px', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1a1a2e', margin: 0 }}>
                      📞 Official Contact Details
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>
                      Primary point of contact for banking partner notifications and compliance notices.
                    </p>
                  </div>

                  <div style={s.formGrid}>
                    <div style={s.field}>
                      <label style={s.label}>Official Phone *</label>
                      <input
                        style={s.input}
                        name="phone"
                        value={companyForm.phone}
                        onChange={handleCompanyChange}
                        placeholder="+251 11 123 4567"
                        required
                      />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>Official Email *</label>
                      <input
                        style={s.input}
                        type="email"
                        name="email"
                        value={companyForm.email}
                        onChange={handleCompanyChange}
                        placeholder="finance@company.com"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Payroll Funding Bank Account */}
                <div style={{ ...s.card, padding: '24px', marginBottom: '20px' }}>
                  <div style={{ borderBottom: '1px solid #f0f0f0', paddingBottom: '12px', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1a1a2e', margin: 0 }}>
                      🏦 Payroll Funding Bank Account
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>
                      The commercial bank account debited by partner banks during bulk payroll disbursement.
                    </p>
                  </div>

                  <div style={{
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '8px',
                    padding: '12px 16px',
                    marginBottom: '16px',
                    fontSize: '13px',
                    color: '#1e40af',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}>
                    <span style={{ fontSize: '18px' }}>🔒</span>
                    <span>
                      Account details are encrypted in storage. Only authorized bank processing officers can verify funds against this account.
                    </span>
                  </div>

                  <div style={s.formGrid}>
                    <div style={s.field}>
                      <label style={s.label}>Disbursement Bank Name *</label>
                      <input
                        style={s.input}
                        name="bank_name"
                        value={companyForm.bank_name}
                        onChange={handleCompanyChange}
                        placeholder="e.g. Commercial Bank of Ethiopia"
                        required
                      />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>Bank Account Number *</label>
                      <input
                        style={s.input}
                        name="bank_account_number"
                        value={companyForm.bank_account_number}
                        onChange={handleCompanyChange}
                        placeholder="e.g. 1000123456789"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Section 4: Branding */}
                <div style={{ ...s.card, padding: '24px', marginBottom: '20px' }}>
                  <div style={{ borderBottom: '1px solid #f0f0f0', paddingBottom: '12px', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1a1a2e', margin: 0 }}>
                      🎨 Branding & Logo
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>
                      Displayed on employee payslips and system correspondence.
                    </p>
                  </div>

                  <div style={s.formGrid}>
                    <div style={{ ...s.field, gridColumn: 'span 2' }}>
                      <label style={s.label}>Company Logo URL (optional)</label>
                      <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                        <input
                          style={{ ...s.input, flex: 1 }}
                          type="url"
                          name="logo_url"
                          value={companyForm.logo_url}
                          onChange={handleCompanyChange}
                          placeholder="https://example.com/logo.png"
                        />
                        {companyForm.logo_url && (
                          <div style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#fafafa',
                            flexShrink: 0,
                          }}>
                            <img
                              src={companyForm.logo_url}
                              alt="Logo preview"
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                              onError={(e) => { e.currentTarget.style.display = 'none' }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <button
                    type="submit"
                    style={{ ...s.primaryBtn, padding: '12px 24px', fontSize: '14px' }}
                    disabled={companySaving}
                  >
                    {companySaving ? '⏳ Saving Changes...' : '💾 Save Company Settings'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* ── Bulk Employee Import Modal ──────────────────────────────────── */}
      {showImportModal && (
        <div style={s.modalOverlay}>
          <div style={{ ...s.modalDialog, maxWidth: '680px' }}>
            <div style={s.modalHeader}>
              <div>
                <h3 style={s.modalTitle}>📥 Bulk Import Employees</h3>
                <div style={{ fontSize: '12px', color: '#666', marginTop: '2px' }}>
                  Upload a CSV file to create employee profiles and provision login accounts automatically.
                </div>
              </div>
              <button style={s.modalClose} onClick={() => setShowImportModal(false)}>✕</button>
            </div>

            {/* Template Download Card */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
            }}>
              <div>
                <div style={{ fontWeight: '600', fontSize: '13px', color: '#1a1a2e' }}>
                  Need the spreadsheet template?
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Download the official template with Ethiopian payroll columns and sample data.
                </div>
              </div>
              <button
                type="button"
                style={{ ...s.secondaryBtn, flexShrink: 0 }}
                onClick={handleDownloadTemplate}
              >
                📥 Download Template
              </button>
            </div>

            <form onSubmit={handleRunImport}>
              {/* File Drop / Select Area */}
              <div style={{
                border: '2px dashed #cbd5e1',
                borderRadius: '10px',
                padding: '24px',
                textAlign: 'center',
                background: importFile ? '#f0fdf4' : '#fafafa',
                borderColor: importFile ? '#22c55e' : '#cbd5e1',
                cursor: 'pointer',
                marginBottom: '20px',
              }}>
                <input
                  type="file"
                  id="csvFileInput"
                  accept=".csv,text/csv"
                  onChange={(e) => setImportFile(e.target.files[0] || null)}
                  style={{ display: 'none' }}
                />
                <label htmlFor="csvFileInput" style={{ cursor: 'pointer', display: 'block' }}>
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>
                    {importFile ? '📄' : '📁'}
                  </div>
                  {importFile ? (
                    <div>
                      <div style={{ fontWeight: '600', color: '#15803d', fontSize: '14px' }}>
                        {importFile.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        {(importFile.size / 1024).toFixed(1)} KB · Ready to import
                      </div>
                      <div style={{ fontSize: '11px', color: '#166534', marginTop: '6px', textDecoration: 'underline' }}>
                        Click to change file
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontWeight: '600', color: '#1a1a2e', fontSize: '14px' }}>
                        Click to browse or drop CSV file here
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                        Supports UTF-8 CSV up to 5 MB
                      </div>
                    </div>
                  )}
                </label>
              </div>

              {/* Import Results Summary (if import was attempted) */}
              {importSummary && (
                <div style={{
                  marginBottom: '20px',
                  padding: '14px',
                  borderRadius: '8px',
                  background: importSummary.imported_count > 0 ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${importSummary.imported_count > 0 ? '#bbf7d0' : '#fecaca'}`,
                }}>
                  <div style={{
                    fontWeight: '600',
                    fontSize: '13px',
                    color: importSummary.imported_count > 0 ? '#166534' : '#991b1b',
                    marginBottom: '6px',
                  }}>
                    {importSummary.message || `Import Results: ${importSummary.imported_count} imported, ${importSummary.skipped_count} skipped.`}
                  </div>

                  {importSummary.errors && importSummary.errors.length > 0 && (
                    <div style={{ marginTop: '10px' }}>
                      <div style={{ fontSize: '12px', fontWeight: '600', color: '#991b1b', marginBottom: '4px' }}>
                        Skipped Rows ({importSummary.errors.length}):
                      </div>
                      <div style={{ maxHeight: '160px', overflowY: 'auto', fontSize: '12px', background: '#fff', padding: '8px', borderRadius: '6px', border: '1px solid #fee2e2' }}>
                        {importSummary.errors.map((err, i) => (
                          <div key={i} style={{ padding: '4px 0', borderBottom: i < importSummary.errors.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                            <span style={{ fontWeight: '600', color: '#b91c1c' }}>Row {err.row}:</span> {err.name || err.email || ''} — <span style={{ color: '#4b5563' }}>{err.reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  style={s.cancelBtn}
                  onClick={() => setShowImportModal(false)}
                >
                  {importSummary ? 'Close' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  style={s.primaryBtn}
                  disabled={importLoading || !importFile}
                >
                  {importLoading ? '⏳ Processing CSV...' : '🚀 Start Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Employee Modal ────────────────────────────────────────── */}
      {editingEmployee && (
        <div style={s.modalOverlay}>
          <div style={s.modalDialog}>
            <div style={s.modalHeader}>
              <h3 style={s.modalTitle}>Edit Employee: {editingEmployee.full_name}</h3>
              <button style={s.modalClose} onClick={() => setEditingEmployee(null)}>✕</button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div style={s.formGrid}>
                {[
                  { name: 'full_name', label: 'Full Name' },
                  { name: 'email', label: 'Email', type: 'email' },
                  { name: 'phone', label: 'Phone' },
                  { name: 'position', label: 'Position' },
                  { name: 'department', label: 'Department' },
                  { name: 'bank_name', label: 'Bank Name' },
                  { name: 'bank_account_number', label: 'Account Number' },
                  { name: 'basic_salary', label: 'Basic Salary (ETB)', type: 'number' },
                  { name: 'transport_allowance', label: 'Transport Allowance (ETB)', type: 'number' },
                  { name: 'housing_allowance', label: 'Housing Allowance (ETB)', type: 'number' },
                  { name: 'position_allowance', label: 'Position Allowance (ETB)', type: 'number' },
                ].map(field => (
                  <div key={field.name} style={s.field}>
                    <label style={s.label}>{field.label}</label>
                    <input
                      style={s.input}
                      type={field.type || 'text'}
                      name={field.name}
                      value={editForm[field.name] || ''}
                      onChange={handleEditChange}
                      required={!['transport_allowance', 'housing_allowance', 'position_allowance'].includes(field.name)}
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '20px', justifyContent: 'flex-end' }}>
                <button style={s.cancelBtn} type="button" onClick={() => setEditingEmployee(null)}>
                  Cancel
                </button>
                <button style={s.primaryBtn} type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Batch Detail Modal ─────────────────────────────────────────── */}
      {viewingBatch && (
        <div style={s.modalOverlay}>
          <div style={{ ...s.modalDialog, maxWidth: '960px' }}>
            <div style={s.modalHeader}>
              <div>
                <h3 style={s.modalTitle}>Payroll Batch Details: {formatMonth(viewingBatch.month)}</h3>
                <div style={{ fontSize: '12px', color: '#888', marginTop: '2px' }}>
                  Batch #{viewingBatch.id} · Status: <strong style={{ textTransform: 'uppercase' }}>{viewingBatch.status}</strong>
                  {viewingBatch.bank_reference && ` · Bank Ref: ${viewingBatch.bank_reference}`}
                </div>
              </div>
              <button style={s.modalClose} onClick={() => setViewingBatch(null)}>✕</button>
            </div>

            {/* Batch Totals */}
            <div style={{ ...s.statsRow, marginBottom: '16px' }}>
              <div style={s.statCard}>
                <div style={{ ...s.statValue, color: '#0f3460' }}>
                  ETB {Number(viewingBatch.total_gross).toLocaleString()}
                </div>
                <div style={s.statLabel}>Total Gross</div>
              </div>
              <div style={s.statCard}>
                <div style={{ ...s.statValue, color: '#e53e3e' }}>
                  ETB {Number(viewingBatch.total_tax).toLocaleString()}
                </div>
                <div style={s.statLabel}>Total PAYE Tax</div>
              </div>
              <div style={s.statCard}>
                <div style={{ ...s.statValue, color: '#BA7517' }}>
                  ETB {Number(viewingBatch.total_pension).toLocaleString()}
                </div>
                <div style={s.statLabel}>Total Pension</div>
              </div>
              <div style={s.statCard}>
                <div style={{ ...s.statValue, color: '#085041' }}>
                  ETB {Number(viewingBatch.total_net).toLocaleString()}
                </div>
                <div style={s.statLabel}>Total Net Paid</div>
              </div>
            </div>

            {/* Compliance & Financial Exports Bar (Phase 2) */}
            <div style={s.exportsBar}>
              <div style={{ fontSize: '13px', fontWeight: '600', color: '#1a1a2e' }}>
                📥 Download Compliance & Financial Reports:
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/payroll/${viewingBatch.id}/export/register`,
                    `SoloPay_Payroll_Register_${viewingBatch.month}.csv`
                  )}
                  title="Full salary register with allowances, deductions, and tax"
                >
                  📊 Payroll Register (CSV)
                </button>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/payroll/${viewingBatch.id}/export/era-tax`,
                    `SoloPay_ERA_Tax_ScheduleA_${viewingBatch.month}.csv`
                  )}
                  title="Ethiopian Revenues Authority Schedule A tax return"
                >
                  🏛️ ERA Tax Return (Schedule A)
                </button>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/payroll/${viewingBatch.id}/export/pension`,
                    `SoloPay_POESSA_Pension_${viewingBatch.month}.csv`
                  )}
                  title="POESSA / PSSSA 7% + 11% pension declaration"
                >
                  🏢 POESSA Pension (18%)
                </button>
                <button
                  style={s.exportBtn}
                  onClick={() => handleDownloadReport(
                    `/payroll/${viewingBatch.id}/export/bank-disbursement`,
                    `SoloPay_Bank_Disbursement_${viewingBatch.month}.csv`
                  )}
                  title="Commercial bank bulk disbursement schedule"
                >
                  🏦 Bank Bulk Disbursement
                </button>
              </div>
            </div>

            {/* Line items */}
            <div style={{ maxHeight: '420px', overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: '8px' }}>
              <table style={s.table}>
                <thead>
                  <tr>
                    {['Employee', 'Bank Info', 'Gross', 'Income Tax', 'Pension', 'Net Pay', 'Payment Status', 'Reference'].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {viewingBatch.salary_records?.map(rec => (
                    <tr key={rec.id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.empName}>{rec.employee?.full_name || 'Employee'}</div>
                        <div style={s.empEmail}>{rec.employee?.position}</div>
                      </td>
                      <td style={s.td}>
                        <div>{rec.employee?.bank_name}</div>
                        <div style={s.empEmail}>{rec.employee?.bank_account_number}</div>
                      </td>
                      <td style={s.td}>ETB {Number(rec.gross_salary).toLocaleString()}</td>
                      <td style={{ ...s.td, color: '#e53e3e' }}>ETB {Number(rec.income_tax).toLocaleString()}</td>
                      <td style={{ ...s.td, color: '#BA7517' }}>ETB {Number(rec.employee_pension).toLocaleString()}</td>
                      <td style={s.td}>
                        <strong style={{ color: '#085041' }}>
                          ETB {Number(rec.net_salary).toLocaleString()}
                        </strong>
                      </td>
                      <td style={s.td}>
                        <span style={{
                          ...s.badge,
                          background: rec.payment_status === 'paid' ? '#e1f5ee' : '#faeeda',
                          color: rec.payment_status === 'paid' ? '#085041' : '#633806',
                        }}>
                          {rec.payment_status}
                        </span>
                      </td>
                      <td style={s.td}>
                        <code>{rec.transaction_reference || '—'}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button style={s.primaryBtn} onClick={() => setViewingBatch(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const s = {
  wrap: { display: 'flex', minHeight: '100vh', background: '#f5f6fa' },
  sidebar: {
    width: '240px', background: 'linear-gradient(180deg, #1a1a2e 0%, #0f3460 100%)',
    display: 'flex', flexDirection: 'column', padding: '24px 16px', flexShrink: 0,
  },
  sideTop: { marginBottom: '32px' },
  logo: { fontSize: '32px', textAlign: 'center' },
  logoText: { fontSize: '20px', fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: '24px' },
  userInfo: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '10px' },
  userAvatar: { fontSize: '24px' },
  userName: { fontSize: '13px', fontWeight: '600', color: '#fff' },
  userRole: { fontSize: '11px', color: 'rgba(255,255,255,0.6)' },
  nav: { display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 },
  navBtn: {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '10px 14px', borderRadius: '8px', border: 'none',
    background: 'transparent', color: 'rgba(255,255,255,0.7)',
    fontSize: '14px', cursor: 'pointer', textAlign: 'left', width: '100%',
  },
  navBtnActive: { background: 'rgba(255,255,255,0.15)', color: '#fff', fontWeight: '600' },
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
  primaryBtn: {
    padding: '9px 18px', background: 'linear-gradient(135deg, #0f3460, #1a1a2e)',
    color: '#fff', border: 'none', borderRadius: '8px',
    fontSize: '13px', fontWeight: '600', cursor: 'pointer',
  },
  secondaryBtn: {
    padding: '9px 18px', background: '#e1f5ee', color: '#085041',
    border: 'none', borderRadius: '8px', fontSize: '13px',
    fontWeight: '600', cursor: 'pointer',
  },
  cancelBtn: {
    padding: '9px 18px', background: '#f5f6fa', color: '#555',
    border: '1px solid #d2d6dc', borderRadius: '8px',
    fontSize: '13px', cursor: 'pointer', fontWeight: '500',
  },
  actionEditBtn: {
    padding: '4px 10px', background: '#eef2ff', color: '#3730a3',
    border: '1px solid #c7d2fe', borderRadius: '6px',
    fontSize: '12px', fontWeight: '500', cursor: 'pointer',
  },
  actionDeleteBtn: {
    padding: '4px 10px', background: '#fff1f2', color: '#9f1239',
    border: '1px solid #fecdd3', borderRadius: '6px',
    fontSize: '12px', fontWeight: '500', cursor: 'pointer',
  },
  actionViewBtn: {
    padding: '5px 12px', background: '#f0fdf4', color: '#166534',
    border: '1px solid #bbf7d0', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
  },
  resubmitBtn: {
    padding: '5px 12px', background: '#fff3cd', color: '#856404',
    border: '1px solid #ffc107', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
  },
  messageBox: {
    background: '#e1f5ee', color: '#085041', padding: '12px 16px',
    borderRadius: '8px', marginBottom: '20px', display: 'flex',
    justifyContent: 'space-between', alignItems: 'center', fontSize: '14px',
  },
  closeMsg: { background: 'none', border: 'none', cursor: 'pointer', color: '#085041', fontSize: '16px' },
  formCard: { background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' },
  formTitle: { fontSize: '16px', fontWeight: '600', color: '#1a1a2e', marginBottom: '16px' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' },
  field: {},
  label: { display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '5px', color: '#555' },
  input: { width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: '7px', fontSize: '13px', outline: 'none' },
  card: { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', overflow: 'hidden' },
  empty: { padding: '60px 24px', textAlign: 'center', color: '#888', fontSize: '14px' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '12px 16px', background: '#f8f9fa', fontSize: '12px', fontWeight: '600', color: '#555', textAlign: 'left', borderBottom: '1px solid #f0f0f0' },
  tr: { borderBottom: '1px solid #f8f9fa' },
  td: { padding: '12px 16px', fontSize: '13px', color: '#333' },
  empName: { fontWeight: '500', color: '#1a1a2e' },
  empEmail: { fontSize: '12px', color: '#888', marginTop: '2px' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '500', background: '#e1f5ee', color: '#085041' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' },
  statCard: { background: '#fff', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center' },
  statValue: { fontSize: '18px', fontWeight: '700', marginBottom: '4px' },
  statLabel: { fontSize: '12px', color: '#888' },
  rejectionRow: {
    padding: '10px 16px',
    background: '#fff5f5',
    color: '#791f1f',
    fontSize: '13px',
    borderBottom: '1px solid #fcebeb',
  },
  rejectionIcon: { marginRight: '6px' },
  filterBar: {
    background: '#fff', padding: '16px 20px', borderRadius: '12px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.08)', marginBottom: '20px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px',
  },
  monthInput: {
    padding: '7px 12px', border: '1.5px solid #cbd5e1', borderRadius: '6px',
    fontSize: '13px', outline: 'none', fontWeight: '500',
  },
  adjInput: {
    width: '100px', padding: '6px 8px', border: '1px solid #cbd5e1',
    borderRadius: '6px', fontSize: '12px', textAlign: 'right', outline: 'none',
  },
  modalOverlay: {
    position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 1000, padding: '20px', backdropFilter: 'blur(2px)',
  },
  modalDialog: {
    background: '#fff', borderRadius: '14px', padding: '24px',
    width: '100%', maxWidth: '720px', maxHeight: '90vh',
    overflowY: 'auto', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2)',
  },
  modalHeader: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: '20px', borderBottom: '1px solid #f0f0f0', paddingBottom: '12px',
  },
  modalTitle: { margin: 0, fontSize: '17px', fontWeight: '700', color: '#1a1a2e' },
  modalClose: {
    background: 'none', border: 'none', fontSize: '18px',
    cursor: 'pointer', color: '#888', padding: '4px',
  },
  exportsBar: {
    background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px',
    padding: '14px 18px', marginBottom: '18px', display: 'flex',
    flexDirection: 'column', gap: '10px',
  },
  exportBtn: {
    padding: '7px 14px', background: '#fff', color: '#0f3460',
    border: '1px solid #cbd5e1', borderRadius: '6px',
    fontSize: '12px', fontWeight: '600', cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  tableToolbar: {
    display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap',
    padding: '14px 16px', borderBottom: '1px solid #f0f0f0', background: '#fafafa',
  },
  searchInput: {
    flex: 1, minWidth: '220px', padding: '8px 12px', border: '1px solid #d1d5db',
    borderRadius: '8px', fontSize: '13px', outline: 'none', background: '#fff',
  },
  selectInput: {
    padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '8px',
    fontSize: '13px', outline: 'none', background: '#fff',
  },
  resubmitBanner: {
    background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e',
    padding: '12px 16px', borderRadius: '10px', marginBottom: '16px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px',
  },
  warningBanner: {
    background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b',
    padding: '12px 16px', borderRadius: '10px', marginBottom: '16px', fontSize: '13px', fontWeight: '600',
  },
}

export default HRDashboard