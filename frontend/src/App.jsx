import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import HRDashboard from './pages/HRDashboard'
import BankDashboard from './pages/BankDashboard'
import EmployeePortal from './pages/EmployeePortal'

const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem('token')
  return token ? children : <Navigate to="/login" />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/hr" element={
        <PrivateRoute><HRDashboard /></PrivateRoute>
      } />
      <Route path="/bank" element={
        <PrivateRoute><BankDashboard /></PrivateRoute>
      } />
      <Route path="/employee" element={
        <PrivateRoute><EmployeePortal /></PrivateRoute>
      } />
    </Routes>
  )
}

export default App