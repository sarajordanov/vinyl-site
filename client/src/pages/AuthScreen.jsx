import { useState } from "react";
import { Link, useLocation } from "react-router-dom"; 
import { useAuth } from "../auth/AuthContext";
import Field from "../components/Field";
import { passwordRules } from "../passwordRules";
import "./Checkout.css";
import "./Account.css";

// The words for each version of the form
const copy = {
  login: {
    eyebrow: "Member access",
    title: "Welcome back.",
    text: "Your next record is right where you left it.",
    button: "Log in",
    switchText: "Create account",
  },
  register: {
    eyebrow: "Join the club",
    title: "Make some room on your shelf.",
    text: "Create an account to follow your orders and save your favorites.",
    button: "Create account",
    switchText: "I already have an account",
  },
};

export default function AuthScreen() {
  const { login, register } = useAuth();
  const location = useLocation();
  // The Sign up button on the Favorites page opens this screen in "register" mode
  const [mode, setMode] = useState(location.state?.mode === "register" ? "register" : "login");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const creating = mode === "register";
  const words = copy[mode];

  function switchMode() {
    setMode(creating ? "login" : "register");
    setShowPassword(false);
    setPassword("");
    setMessage("");
    setFieldErrors({});
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const body = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setMessage("");
    setFieldErrors({});

    const result = creating ? await register(body) : await login(body);
    if (!result.ok) {
      setFieldErrors(result.data.fields ?? {});
      setMessage(result.data.error ?? "Something went wrong. Please try again.");
    }
    setSubmitting(false);
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-box">
          <p className="auth-eyebrow">{words.eyebrow}</p>
          <h1>{words.title}</h1>
          <p className="auth-text">{words.text}</p>

          <form key={mode} className="checkout-form" onSubmit={handleSubmit}>
            {creating && (
              <Field label="Name" name="name" autoComplete="name" required maxLength={100} error={fieldErrors.name} />
            )}
            <Field label="Email address" name="email" type="email" autoComplete="email" required maxLength={254} error={fieldErrors.email} />

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={creating ? "new-password" : "current-password"}
                  required
                  maxLength={72}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={fieldErrors.password ? "true" : undefined}
                  aria-describedby={
                    [creating && "password-rules", fieldErrors.password && "password-error"]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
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
              {fieldErrors.password && (
                <span id="password-error" className="field-error">
                  {fieldErrors.password}
                </span>
              )}
            </div>
            
                          {!creating && (
              <Link to="/forgot-password" className="edit-link">
                Forgot password?
              </Link>
            )}

            {creating && (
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
            )}

            {message && (
              <p role="alert" className="checkout-message">
                {message}
              </p>
            )}

            <button type="submit" className="btn btn-black" disabled={submitting}>
              {submitting ? "Please wait..." : words.button}
            </button>
          </form>

          <button type="button" className="edit-link auth-switch" onClick={switchMode}>
            {words.switchText}
          </button>

          <p className="auth-demo">Demo shop: nothing you buy here is shipped.</p>
        </div>
      </section>

      <aside className="auth-side" aria-hidden="true">
        <p className="auth-side-eyebrow">VINYL. / CLUB</p>
        <p className="auth-side-title">Spin something new.</p>
        <div className="auth-record" />
        <p className="auth-side-caption">For people who still flip the record.</p>
      </aside>
    </main>
  );
}