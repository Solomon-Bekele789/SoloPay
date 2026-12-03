// src/pages/Register.jsx

import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";

const INDUSTRIES = [
  "Agriculture",
  "Banking & Finance",
  "Construction",
  "Education",
  "Healthcare",
  "Hospitality & Tourism",
  "IT & Technology",
  "Manufacturing",
  "NGO / Non-profit",
  "Retail & Trade",
  "Telecommunications",
  "Transport & Logistics",
  "Other",
];

const CITIES = [
  "Addis Ababa",
  "Dire Dawa",
  "Mekelle",
  "Gondar",
  "Bahir Dar",
  "Hawassa",
  "Adama",
  "Jimma",
  "Other",
];

export default function Register() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const [form, setForm] = useState({
    // Company fields
    company_name: "",
    tin_number: "",
    industry: "",
    city: "",
    address: "",
    phone: "",
    company_email: "",

    // HR Admin fields
    hr_name: "",
    hr_email: "",
    password: "",
    password_confirmation: "",
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    setErrors({
      ...errors,
      [e.target.name]: "",
    });
  };

  // ─────────────────────────────────────────────
  // Step 1 Validation
  // ─────────────────────────────────────────────
  const validateStep1 = () => {
    const e = {};

    if (!form.company_name.trim())
      e.company_name = "Company name is required";

    if (!form.tin_number.trim())
      e.tin_number = "TIN number is required";
    else if (!/^\d{10}$/.test(form.tin_number))
      e.tin_number = "TIN must be exactly 10 digits";

    if (!form.industry)
      e.industry = "Please select an industry";

    if (!form.city)
      e.city = "Please select a city";

    if (!form.address.trim())
      e.address = "Address is required";

    if (!form.phone.trim())
      e.phone = "Phone number is required";

    if (!form.company_email.trim())
      e.company_email = "Company email is required";
    else if (!/\S+@\S+\.\S+/.test(form.company_email))
      e.company_email = "Invalid email address";

    return e;
  };

  // ─────────────────────────────────────────────
  // Step 2 Validation
  // ─────────────────────────────────────────────
  const validateStep2 = () => {
    const e = {};

    if (!form.hr_name.trim())
      e.hr_name = "Your name is required";

    if (!form.hr_email.trim())
      e.hr_email = "Your email is required";
    else if (!/\S+@\S+\.\S+/.test(form.hr_email))
      e.hr_email = "Invalid email address";

    if (!form.password)
      e.password = "Password is required";
    else if (form.password.length < 8)
      e.password = "Password must be at least 8 characters";

    if (form.password !== form.password_confirmation)
      e.password_confirmation = "Passwords do not match";

    return e;
  };

  // ─────────────────────────────────────────────
  // Next Step
  // ─────────────────────────────────────────────
  const handleNext = () => {
    const e = validateStep1();

    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    setStep(2);
  };

  // ─────────────────────────────────────────────
  // Submit
  // ─────────────────────────────────────────────
  const handleSubmit = async () => {
    const e = validateStep2();

    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    setLoading(true);
    setServerError("");

    try {
      const res = await api.post("/register", form);

      const { token, user } = res.data
      localStorage.setItem('token', token)
      // Store company_name separately for consistency (fix 5.3)
      localStorage.setItem('user', JSON.stringify({
        ...user,
        company_name: user.company,
      }))
      navigate('/hr/dashboard')

    } catch (err) {

      if (err.response?.data?.errors) {
        const laravelErrors = {};
        Object.entries(err.response.data.errors).forEach(([key, msgs]) => {
          laravelErrors[key] = msgs[0];
        });
        setErrors(laravelErrors);

        const step1Fields = [
          "company_name",
          "tin_number",
          "industry",
          "city",
          "address",
          "phone",
          "company_email",
        ];

        if (step1Fields.some((f) => laravelErrors[f])) {
          setStep(1);
        }

        const errorMsgList = Object.values(laravelErrors).join(" · ");
        setServerError(errorMsgList || err.response.data.message || "Please correct the errors in the form.");
      } else if (err.response?.data?.message) {
        setServerError(err.response.data.message);
      } else if (err.message === "Network Error" || !err.response) {
        setServerError("Cannot connect to SoloPay backend server. Please verify that the API server is running on http://localhost:8000.");
      } else {
        setServerError("Registration failed. Please check your connection and try again.");
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.bgPattern}></div>

      <div style={styles.card}>
        <div style={{ marginBottom: '10px' }}>
          <Link to="/" style={{ ...styles.link, fontSize: '12px' }}>← Back to SoloPay Website</Link>
        </div>

        {/* Header */}
        <div style={styles.header}>
          <div style={styles.logo}>
            <span style={styles.logoIcon}>₿</span>
            <span style={styles.logoText}>SoloPay</span>
          </div>

          <h1 style={styles.title}>Register Your Company</h1>

          <p style={styles.subtitle}>
            Set up your payroll platform in under 2 minutes
          </p>
        </div>

        {/* Stepper */}
        <div style={styles.stepper}>
          {[
            { n: 1, label: "Company Details" },
            { n: 2, label: "Admin Account" },
          ].map(({ n, label }) => (
            <div key={n} style={styles.stepItem}>

              <div
                style={{
                  ...styles.stepCircle,
                  ...(step === n ? styles.stepActive : {}),
                  ...(step > n ? styles.stepDone : {}),
                }}
              >
                {step > n ? "✓" : n}
              </div>

              <span
                style={{
                  ...styles.stepLabel,
                  color: step >= n ? "#10b981" : "#6b7280",
                  fontWeight: step === n ? 600 : 400,
                }}
              >
                {label}
              </span>

              {n < 2 && (
                <div
                  style={{
                    ...styles.stepLine,
                    background: step > 1 ? "#10b981" : "#e5e7eb",
                  }}
                />
              )}
            </div>
          ))}
        </div>

        {serverError && (
          <div style={styles.serverError}>
            {serverError}
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div style={styles.form}>

            <div style={styles.sectionLabel}>
              🏢 Company Information
            </div>

            <Field label="Company Name" error={errors.company_name}>
              <input
                style={inputStyle(errors.company_name)}
                name="company_name"
                placeholder="e.g. Habesha Trading PLC"
                value={form.company_name}
                onChange={handleChange}
              />
            </Field>

            <Field label="TIN Number (10 digits)" error={errors.tin_number}>
              <input
                style={inputStyle(errors.tin_number)}
                name="tin_number"
                placeholder="0000000000"
                value={form.tin_number}
                onChange={handleChange}
                maxLength={10}
              />
            </Field>

            <div style={styles.row}>

              <Field label="Industry" error={errors.industry}>
                <select
                  style={inputStyle(errors.industry)}
                  name="industry"
                  value={form.industry}
                  onChange={handleChange}
                >
                  <option value="">Select industry</option>

                  {INDUSTRIES.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="City" error={errors.city}>
                <select
                  style={inputStyle(errors.city)}
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                >
                  <option value="">Select city</option>

                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Office Address" error={errors.address}>
              <input
                style={inputStyle(errors.address)}
                name="address"
                placeholder="Bole Road, Friendship Building"
                value={form.address}
                onChange={handleChange}
              />
            </Field>

            <div style={styles.row}>

              <Field label="Phone Number" error={errors.phone}>
                <input
                  style={inputStyle(errors.phone)}
                  name="phone"
                  placeholder="+251 9XX XXX XXXX"
                  value={form.phone}
                  onChange={handleChange}
                />
              </Field>

              <Field label="Company Email" error={errors.company_email}>
                <input
                  style={inputStyle(errors.company_email)}
                  type="email"
                  name="company_email"
                  placeholder="hr@company.com"
                  value={form.company_email}
                  onChange={handleChange}
                />
              </Field>

            </div>

            <button
              style={styles.btnPrimary}
              onClick={handleNext}
            >
              Continue to Admin Setup →
            </button>

          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div style={styles.form}>

            <div style={styles.sectionLabel}>
              👤 HR Administrator Account
            </div>

            <p style={styles.sectionHint}>
              This account will manage payroll for{" "}
              <strong>{form.company_name}</strong>
            </p>

            <Field label="Your Full Name" error={errors.hr_name}>
              <input
                style={inputStyle(errors.hr_name)}
                name="hr_name"
                placeholder="e.g. Tigist Alemu"
                value={form.hr_name}
                onChange={handleChange}
              />
            </Field>

            <Field label="Your Email Address" error={errors.hr_email}>
              <input
                style={inputStyle(errors.hr_email)}
                type="email"
                name="hr_email"
                placeholder="you@company.com"
                value={form.hr_email}
                onChange={handleChange}
              />
            </Field>

            <Field label="Password" error={errors.password}>
              <input
                style={inputStyle(errors.password)}
                type="password"
                name="password"
                placeholder="At least 8 characters"
                value={form.password}
                onChange={handleChange}
              />
            </Field>

            <Field
              label="Confirm Password"
              error={errors.password_confirmation}
            >
              <input
                style={inputStyle(errors.password_confirmation)}
                type="password"
                name="password_confirmation"
                placeholder="Repeat password"
                value={form.password_confirmation}
                onChange={handleChange}
              />
            </Field>

            <div style={styles.btnRow}>

              <button
                style={styles.btnSecondary}
                onClick={() => setStep(1)}
              >
                ← Back
              </button>

              <button
                style={{
                  ...styles.btnPrimary,
                  flex: 1,
                }}
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading
                  ? "Registering..."
                  : "🚀 Create Company & Account"}
              </button>

            </div>
          </div>
        )}

        {/* Footer */}
        <p style={styles.footer}>
          Already registered?{" "}
          <Link to="/login" style={styles.link}>
            Sign in here
          </Link>
        </p>

      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Reusable Field Component
// ─────────────────────────────────────────────
function Field({ label, error, children }) {
  return (
    <div style={{ marginBottom: 18, flex: 1 }}>
      <label style={styles.label}>
        {label}
      </label>

      {children}

      {error && (
        <span style={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// Input Style
// ─────────────────────────────────────────────
const inputStyle = (hasError) => ({
  width: "100%",
  padding: "10px 14px",
  fontSize: 14,
  border: `1.5px solid ${hasError ? "#ef4444" : "#d1d5db"}`,
  borderRadius: 8,
  outline: "none",
  background: "#fff",
  color: "#111827",
  boxSizing: "border-box",
  transition: "border-color 0.2s",
  fontFamily: "inherit",
});

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
const styles = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 50%, #f0f9ff 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "40px 16px",
    position: "relative",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },

  bgPattern: {
    position: "fixed",
    inset: 0,
    backgroundImage:
      "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.08) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(59,130,246,0.06) 0%, transparent 50%)",
    pointerEvents: "none",
  },

  card: {
    background: "#fff",
    borderRadius: 20,
    boxShadow:
      "0 20px 60px rgba(0,0,0,0.10), 0 4px 16px rgba(0,0,0,0.06)",
    padding: "40px 44px",
    width: "100%",
    maxWidth: 620,
    position: "relative",
    zIndex: 1,
  },

  header: {
    textAlign: "center",
    marginBottom: 28,
  },

  logo: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },

  logoIcon: {
    fontSize: 28,
    background: "linear-gradient(135deg, #10b981, #059669)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    fontWeight: 900,
  },

  logoText: {
    fontSize: 22,
    fontWeight: 800,
    color: "#065f46",
    letterSpacing: "-0.5px",
  },

  title: {
    fontSize: 24,
    fontWeight: 700,
    color: "#111827",
    margin: "0 0 6px",
  },

  subtitle: {
    fontSize: 14,
    color: "#6b7280",
    margin: 0,
  },

  stepper: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },

  stepItem: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },

  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: "50%",
    background: "#e5e7eb",
    color: "#9ca3af",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 700,
  },

  stepActive: {
    background: "linear-gradient(135deg, #10b981, #059669)",
    color: "#fff",
    boxShadow: "0 0 0 4px rgba(16,185,129,0.15)",
  },

  stepDone: {
    background: "#10b981",
    color: "#fff",
  },

  stepLabel: {
    fontSize: 13,
  },

  stepLine: {
    width: 60,
    height: 2,
    margin: "0 8px",
    borderRadius: 2,
  },

  form: {
    display: "flex",
    flexDirection: "column",
  },

  sectionLabel: {
    fontSize: 15,
    fontWeight: 700,
    color: "#065f46",
    borderBottom: "2px solid #d1fae5",
    paddingBottom: 10,
    marginBottom: 20,
  },

  sectionHint: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: -14,
    marginBottom: 18,
  },

  row: {
    display: "flex",
    gap: 16,
  },

  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#374151",
    marginBottom: 6,
  },

  error: {
    fontSize: 12,
    color: "#ef4444",
    display: "block",
    marginTop: 4,
  },

  serverError: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#dc2626",
    borderRadius: 8,
    padding: "10px 14px",
    fontSize: 13,
    marginBottom: 20,
  },

  btnPrimary: {
    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "13px 24px",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    marginTop: 8,
  },

  btnSecondary: {
    background: "#f3f4f6",
    color: "#374151",
    border: "none",
    borderRadius: 10,
    padding: "13px 20px",
    fontSize: 15,
    fontWeight: 600,
    cursor: "pointer",
    marginTop: 8,
  },

  btnRow: {
    display: "flex",
    gap: 12,
    marginTop: 4,
  },

  footer: {
    textAlign: "center",
    fontSize: 13,
    color: "#6b7280",
    marginTop: 24,
  },

  link: {
    color: "#10b981",
    fontWeight: 600,
    textDecoration: "none",
  },
};