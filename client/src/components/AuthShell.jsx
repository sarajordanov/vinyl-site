import "../pages/Checkout.css";
import "../pages/Account.css";

// The same split-screen frame as the login page
export default function AuthShell({ eyebrow, title, text, children }) {
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-box">
          <p className="auth-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {text && <p className="auth-text">{text}</p>}
          {children}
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