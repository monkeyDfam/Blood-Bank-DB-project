import { useState } from "react";

export default function LoginPage({
  configured,
  error,
  googleButtonRef,
  onPasswordSubmit,
  onRegisterSubmit,
  onClearError,
  onOpenAdminLogin,
}) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [hospitalId, setHospitalId] = useState("");
  const [registrationId, setRegistrationId] = useState("");
  const [localError, setLocalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");
    if (onClearError) onClearError();

    if (mode === "register" && password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "register") {
        await onRegisterSubmit({ name, email, password, hospitalId, registrationId });
      } else {
        await onPasswordSubmit({ email, password });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMode = () => {
    setLocalError("");
    setConfirmPassword("");
    if (onClearError) onClearError();
    setMode((prev) => (prev === "login" ? "register" : "login"));
  };

  const activeError = localError || error;

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide" aria-labelledby="login-title">
        <div className="auth-mark" aria-hidden="true">+</div>
        <p className="eyebrow">BLOOD BANK ALERT SYSTEM</p>
        <h1 id="login-title">{mode === "register" ? "Create account" : "Hospital / User sign in"}</h1>
        <p className="auth-copy">
          {mode === "register"
            ? "New users only — existing accounts cannot re-register."
            : "Sign in to request blood or track your hospital requests."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label>
                Full name or Hospital contact
                <input
                  type="text"
                  name="name"
                  placeholder="e.g. City Care Hospital"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </label>
              <div className="form-row">
                <label>
                  Hospital ID <span className="optional">(optional)</span>
                  <input
                    type="text"
                    name="hospitalId"
                    placeholder="HOSP-101"
                    value={hospitalId}
                    onChange={(event) => setHospitalId(event.target.value)}
                  />
                </label>
                <label>
                  Registration ID <span className="optional">(optional)</span>
                  <input
                    type="text"
                    name="registrationId"
                    placeholder="REG-2026-001"
                    value={registrationId}
                    onChange={(event) => setRegistrationId(event.target.value)}
                  />
                </label>
              </div>
            </>
          )}

          <label>
            Email
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="hospital@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              placeholder={mode === "register" ? "At least 6 characters" : "Enter your password"}
              minLength={mode === "register" ? 6 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {mode === "register" && (
            <label>
              Confirm password
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                minLength={6}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </label>
          )}

          <button type="submit" className="primary-button auth-submit" disabled={submitting}>
            {submitting
              ? (mode === "register" ? "Creating account..." : "Signing in...")
              : (mode === "register" ? "Register new account" : "Sign in")}
          </button>
        </form>

        <p className="auth-mode-toggle">
          <button type="button" className="auth-switch-link" onClick={toggleMode}>
            {mode === "register"
              ? "Already registered? Sign in"
              : "New hospital or user? Create an account"}
          </button>
        </p>

        <div className="auth-divider" role="separator">
          <span>or</span>
        </div>

        {configured ? (
          <div ref={googleButtonRef} className="google-sign-in-button google-sign-in-compact" />
        ) : (
          <p className="setup-notice setup-notice-compact">
            Google sign-in needs <code>VITE_GOOGLE_CLIENT_ID</code> in <code>.env.local</code>.
          </p>
        )}

        {activeError && <p className="form-error auth-error" role="alert">{activeError}</p>}

        <div className="auth-footer">
          <button type="button" className="auth-switch-link" onClick={onOpenAdminLogin}>
            Admin portal · Centralized database →
          </button>
        </div>
      </section>
    </main>
  );
}
