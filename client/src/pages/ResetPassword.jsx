import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import { passwordRules } from "../passwordRules";
import { api } from "../api";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setMessage("");
    setFieldError("");

    const result = await api("/api/auth/reset-password", "POST", { token, password });
    if (result.ok) setDone(true);
    else {
      setFieldError(result.data.fields?.password ?? "");
      setMessage(result.data.error ?? "Something went wrong. Please try again.");
    }
    setSubmitting(false);
  }

  if (done) {
    return (
      <AuthShell eyebrow="All done" title="Password changed.">
        <p role="status" className="checkout-message">Your password was changed. You can log in now.</p>
        <Link to="/account" className="btn btn-black">Log in</Link>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell eyebrow="Account help" title="This link is not complete.">
        <p className="auth-text">Open the link from your email again, or ask for a new one.</p>
        <Link to="/forgot-password" className="btn btn-black">Ask for a new link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell eyebrow="Account help" title="Choose a new password." text="Pick something you have not used before.">
      <form className="checkout-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="new-password">New password</label>
          <div className="password-wrap">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={fieldError ? "true" : undefined}
              aria-describedby="password-rules"
            />
            <button
              type="button"
              className="password-toggle"
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <ul id="password-rules" className="rules">
          {passwordRules.map((rule) => {
            const ok = rule.test(password);
            return (
              <li key={rule.label} className={ok ? "ok" : undefined}>
                <span aria-hidden="true">{ok ? "✓" : "✗"}</span>
                <span className="sr-only">{ok ? "Done: " : "Missing: "}</span>
                {rule.label}
              </li>
            );
          })}
        </ul>

        {message && <p role="alert" className="checkout-message">{message}</p>}

        <button type="submit" className="btn btn-black" disabled={submitting}>
          {submitting ? "Please wait..." : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
}