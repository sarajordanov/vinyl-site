import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import Field from "../components/Field";
import { api } from "../api";

export default function ForgotPassword() {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const { email } = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setMessage("");

    const result = await api("/api/auth/forgot-password", "POST", { email });
    if (result.ok) setDone(result.data.message);
    else setMessage(result.data.error ?? "Something went wrong. Please try again.");
    setSubmitting(false);
  }

  return (
    <AuthShell
      eyebrow="Account help"
      title="Forgot your password?"
      text="Enter your email and we will send you a link to choose a new one."
    >
      {done ? (
        <>
          <p role="status" className="checkout-message">{done}</p>
          <p className="auth-text">The link works for 1 hour. Check your spam folder too.</p>
        </>
      ) : (
        <form className="checkout-form" onSubmit={handleSubmit}>
          <Field label="Email address" name="email" type="email" autoComplete="email" required maxLength={254} />
          {message && <p role="alert" className="checkout-message">{message}</p>}
          <button type="submit" className="btn btn-black" disabled={submitting}>
            {submitting ? "Please wait..." : "Send reset link"}
          </button>
        </form>
      )}

      <Link to="/account" className="edit-link auth-switch">Back to log in</Link>
    </AuthShell>
  );
}