import { useState } from "react";

export default function AdminLoginPage({
  googleConfigured,
  passwordAuthConfigured,
  googleButtonRef,
  error,
  onPasswordSubmit,
  onBackToUserLogin,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onPasswordSubmit({ email, password });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide" aria-labelledby="admin-login-title">
        <div className="auth-mark" aria-hidden="true">+</div>
        <p className="eyebrow">CENTRALIZED DATABASE · ADMIN PORTAL</p>
        <h1 id="admin-login-title">Admin sign in</h1>
        <p className="auth-copy">
          Sign in to manage donors, blood stock, requests, and alerts in the centralized database.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Admin email
            <input
              type="email"
              name="email"
              autoComplete="username"
              placeholder="admin.bloodbank@org.in"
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
              autoComplete="current-password"
              placeholder="Enter admin password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button type="submit" className="primary-button auth-submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in as admin"}
          </button>
        </form>

        {!passwordAuthConfigured && (
          <p className="setup-notice setup-notice-compact">
            Password sign-in will activate once your external database API (
            <code>VITE_API_BASE_URL</code>) is configured. Authorized admins can use Google Sign-In
            below right now.
          </p>
        )}

        <div className="auth-divider" role="separator">
          <span>or</span>
        </div>

        {googleConfigured ? (
          <div ref={googleButtonRef} className="google-sign-in-button google-sign-in-compact" />
        ) : (
          <p className="setup-notice setup-notice-compact">
            Google sign-in needs <code>VITE_GOOGLE_CLIENT_ID</code> in <code>.env.local</code>.
          </p>
        )}

        {error && <p className="form-error auth-error" role="alert">{error}</p>}

        <div className="auth-footer">
          <button type="button" className="auth-switch-link" onClick={onBackToUserLogin}>
            ← Back to user sign-in
          </button>
        </div>
      </section>
    </main>
  );
}
