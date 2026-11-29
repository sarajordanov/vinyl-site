import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import Field from "../components/Field";
import { passwordRules } from "../passwordRules";
import "./Checkout.css";
import "./Account.css";
import "./AccountArea.css";

// Send JSON to the server with PATCH or PUT
async function save(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

// Name, phone and delivery address
function DetailsForm() {
  const { user, updateUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const body = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setSaved(false);
    setMessage("");
    setErrors({});

    try {
      const result = await save("/api/account", "PATCH", body);
      if (result.ok) {
        updateUser(result.data.user);
        setSaved(true);
      } else {
        setErrors(result.data.fields ?? {});
        setMessage(result.data.error ?? "Could not save your details.");
      }
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <section className="settings-card">
        <h2>Personal details</h2>
        <Field label="Name" name="name" autoComplete="name" required maxLength={100} defaultValue={user.name} error={errors.name} />
        <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={user.phone ?? ""} error={errors.phone} />
        <Field label="Email" name="email" value={user.email} disabled readOnly />
        <p className="checkout-note">Changing your email needs verification, which comes in a later version.</p>
      </section>

      <section className="settings-card">
        <h2>Delivery address</h2>
        <Field label="Street address" name="addressLine" autoComplete="street-address" maxLength={200} defaultValue={user.address_line ?? ""} error={errors.addressLine} />
        <div className="field-row">
          <Field label="Postal code" name="postalCode" autoComplete="postal-code" maxLength={20} defaultValue={user.postal_code ?? ""} error={errors.postalCode} />
          <Field label="City" name="city" autoComplete="address-level2" maxLength={100} defaultValue={user.city ?? ""} error={errors.city} />
        </div>
        <Field label="Country" name="country" autoComplete="country-name" maxLength={100} defaultValue={user.country ?? ""} error={errors.country} />
        <p className="checkout-note">We fill this in for you at checkout.</p>
      </section>

      {message && (
        <p role="alert" className="checkout-message">
          {message}
        </p>
      )}
      {saved && <p role="status" className="settings-saved">Saved.</p>}

      <button type="submit" className="btn btn-black settings-button" disabled={saving}>
        {saving ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}

// Change the password
function PasswordForm() {
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setSaving(true);
    setSaved(false);
    setMessage("");
    setErrors({});

    try {
      const result = await save("/api/account/password", "PUT", body);
      if (result.ok) {
        form.reset();
        setNewPassword("");
        setSaved(true);
      } else {
        setErrors(result.data.fields ?? {});
        setMessage(result.data.error ?? "Could not change the password.");
      }
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <section className="settings-card">
        <h2>Change password</h2>
        <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={72} error={errors.currentPassword} />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          error={errors.newPassword}
        />
        <ul className="rules">
          {passwordRules.map((rule) => {
            const ok = rule.test(newPassword);
            return (
              <li key={rule.label} className={ok ? "ok" : undefined}>
                <span aria-hidden="true">{ok ? "✓" : "✗"}</span>
                <span className="sr-only">{ok ? "Done: " : "Missing: "}</span>
                {rule.label}
              </li>
            );
          })}
        </ul>

        {message && (
          <p role="alert" className="checkout-message">
            {message}
          </p>
        )}
        {saved && <p role="status" className="settings-saved">Your password was changed.</p>}

        <button type="submit" className="btn btn-black settings-button" disabled={saving}>
          {saving ? "Saving..." : "Change password"}
        </button>
      </section>
    </form>
  );
}

export default function AccountSettings() {
  return (
    <div className="settings">
      <DetailsForm />
      <PasswordForm />
    </div>
  );
}