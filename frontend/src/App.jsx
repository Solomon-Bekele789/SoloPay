import { Routes, Route, Navigate } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import ChangePassword from './pages/ChangePassword'
import HRDashboard from './pages/HRDashboard'
import BankDashboard from './pages/BankDashboard'
import AdminDashboard from './pages/AdminDashboard'
import EmployeePortal from './pages/EmployeePortal'

// Standard private route — checks token and role
const PrivateRoute = ({ children, requiredRole }) => {
  const token = localStorage.getItem('token')
  const user  = JSON.parse(localStorage.getItem('user') || '{}')
  if (!token) return <Navigate to="/login" />
  if (requiredRole && user.role !== requiredRole) return <Navigate to="/login" />
  // If user must change password, send them there first
  if (user.must_change_password) return <Navigate to="/change-password" />
  return children
}

// Change password route — requires token but ignores must_change_password
const ChangePasswordRoute = ({ children }) => {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" />
  return children
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/change-password" element={
        <ChangePasswordRoute><ChangePassword /></ChangePasswordRoute>
      } />
      <Route path="/hr/dashboard" element={
        <PrivateRoute requiredRole="hr"><HRDashboard /></PrivateRoute>
      } />
      <Route path="/bank/dashboard" element={
        <PrivateRoute requiredRole="bank_officer"><BankDashboard /></PrivateRoute>
      } />
      <Route path="/admin/dashboard" element={
        <PrivateRoute requiredRole="admin"><AdminDashboard /></PrivateRoute>
      } />
      <Route path="/employee/portal" element={
        <PrivateRoute requiredRole="employee"><EmployeePortal /></PrivateRoute>
      } />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default App