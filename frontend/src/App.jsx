// src/App.jsx

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Register";
import Login from "./pages/Login";
import HRDashboard from "./pages/HRDashboard";
import BankDashboard from "./pages/BankDashboard";
import EmployeePortal from "./pages/EmployeePortal";

function PrivateRoute({ children, role }) {
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!user || !localStorage.getItem("token")) {
    return <Navigate to="/login" />;
  }

  if (role && user.role !== role) {
    return <Navigate to="/login" />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public Routes */}
        <Route
          path="/"
          element={<Navigate to="/register" />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        {/* Protected HR Route */}
        <Route
          path="/hr/dashboard"
          element={
            <PrivateRoute role="hr">
              <HRDashboard />
            </PrivateRoute>
          }
        />

        {/* Protected Bank Route */}
        <Route
          path="/bank/dashboard"
          element={
            <PrivateRoute role="bank_officer">
              <BankDashboard />
            </PrivateRoute>
          }
        />

        {/* Protected Employee Route */}
        <Route
          path="/employee/portal"
          element={
            <PrivateRoute role="employee">
              <EmployeePortal />
            </PrivateRoute>
          }
        />

      </Routes>
    </BrowserRouter>
  );
}