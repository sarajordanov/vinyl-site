import { useState } from "react";
import { Link } from "react-router-dom";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useCart } from "../cart/CartContext";
import { formatPrice } from "../utils";
import "./Checkout.css";
import { useAuth } from "../auth/AuthContext";



// Stripe loads once, with the publishable key (it can only start payments, so it is safe here)
const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

// How Stripe's payment form looks, to match our site
const appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#1a0089",
    colorText: "#0d0624",
    fontFamily: "Montserrat, sans-serif",
    borderRadius: "8px",
  },
};

// The three steps at the top
function Steps({ current }) {
  const steps = ["Customer information", "Payment", "Confirmation"];
  return (
    <ol className="steps" aria-label="Checkout steps">
      {steps.map((label, index) => (
        <li
          key={label}
          aria-current={index === current ? "step" : undefined}
          className={index < current ? "done" : undefined}
        >
          <span>{index + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}

// One labelled input, with its error message underneath
function Field({ label, name, error, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        {...props}
      />
      {error && (
        <span id={`${name}-error`} className="field-error">
          {error}
        </span>
      )}
    </label>
  );
}

// The order summary card on the right
function Summary({ items, totalCents }) {
  return (
    <aside className="summary">
      <h2>Your order summary</h2>
      <ul className="summary-items">
        {items.map((item) => (
          <li key={item.id}>
            <span>
              {item.title} <small>× {item.quantity}</small>
            </span>
            <span>{formatPrice(item.price_cents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="summary-total">
        <span>Total</span>
        <span>{formatPrice(totalCents)}</span>
      </div>
    </aside>
  );
}

// Step 2: Stripe's payment form and the Pay button
function PayForm({ orderId, totalCents, onEdit }) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  async function handlePay(event) {
    event.preventDefault();
    if (!stripe || !elements || paying) return;

    setPaying(true);
    setError("");

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/order/${orderId}` },
    });

    // When the payment works, the browser is sent to the order page.
    // So we only get here when something went wrong.
    setError(result.error?.message ?? "The payment did not go through. Please try again.");
    setPaying(false);
  }

  return (
    <form className="pay-form" onSubmit={handlePay} >
      <h2>Payment information</h2>
      <PaymentElement />

      {error && (
        <p role="alert" className="checkout-message">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-black" disabled={!stripe || paying}>
        {paying ? "Processing..." : `Pay ${formatPrice(totalCents)}`}
      </button>
      <p className="secure-note">Payment secured by Stripe. Your card details never reach our server.</p>
      <button type="button" className="edit-link" onClick={onEdit}>
        Edit my details
      </button>
    </form>
  );
}

export default function Checkout() {
  const { items, subtotalCents } = useCart();
  const { user } = useAuth();
  const [payment, setPayment] = useState(null); // { orderId, clientSecret, totalCents }
  const [details, setDetails] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // Step 1 -> step 2: create the order and start the payment
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const form = new FormData(event.currentTarget);
    const typed = {
      email: form.get("email"),
      fullName: form.get("fullName"),
      addressLine: form.get("addressLine"),
      city: form.get("city"),
      postalCode: form.get("postalCode"),
      country: form.get("country"),
    };
    setDetails(typed);
    setSubmitting(true);
    setMessage("");
    setFieldErrors({});

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...typed,
          // Only ids and quantities. The server decides the prices.
          items: items.map((item) => ({ albumId: item.id, quantity: item.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 201) {
        setPayment({ orderId: data.orderId, clientSecret: data.clientSecret, totalCents: data.totalCents });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setFieldErrors(data.fields ?? {});
      setMessage(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // Back to step 1: cancel the pending order, which gives the stock back
  async function editDetails() {
    await fetch(`/api/orders/${payment.orderId}/cancel`, { method: "POST" }).catch(() => {});
    setPayment(null);
  }

  if (items.length === 0 && !payment) {
    return (
      <main className="checkout-page">
        <h1>Checkout</h1>
        <p>
          Your cart is empty. <Link to="/store">Browse the store</Link>
        </p>
      </main>
    );
  }

  // Step 2: payment
  if (payment) {
    return (
      <main className="checkout-page">
        <h1>Checkout</h1>
        <Steps current={1} />

        <div className="checkout-layout">
          {stripePromise ? (
            <Elements stripe={stripePromise} options={{ clientSecret: payment.clientSecret, appearance }}>
              <PayForm orderId={payment.orderId} totalCents={payment.totalCents} onEdit={editDetails} />
            </Elements>
          ) : (
            <div className="pay-form">
              <p role="alert" className="checkout-message">
                Payments are not set up. Add VITE_STRIPE_PUBLISHABLE_KEY to client/.env and restart the client.
              </p>
              <button type="button" className="edit-link" onClick={editDetails}>
                Back
              </button>
            </div>
          )}
          <Summary items={items} totalCents={payment.totalCents} />
        </div>
      </main>
    );
  }

  // Step 1: customer information
  return (
    <main className="checkout-page">
      <h1>Checkout</h1>
      <Steps current={0} />

      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit} key={user?.id ?? "guest"}>
          <h2>Customer information</h2>

          <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={details.email ?? user?.email ?? ""} error={fieldErrors.email} />
          <Field label="Full name" name="fullName" autoComplete="name" required maxLength={100} defaultValue={details.fullName ?? user?.name ?? ""} error={fieldErrors.fullName} />
          <Field label="Street address" name="addressLine" autoComplete="street-address" required maxLength={200} defaultValue={details.addressLine ?? user?.address_line ?? ""} error={fieldErrors.addressLine} />

          <div className="field-row">
            <Field label="Postal code" name="postalCode" autoComplete="postal-code" required maxLength={20} defaultValue={details.postalCode ?? user?.postal_code ?? ""} error={fieldErrors.postalCode} />
            <Field label="City" name="city" autoComplete="address-level2" required maxLength={100} defaultValue={details.city ?? user?.city ?? ""} error={fieldErrors.city} />
          </div>

          <Field label="Country" name="country" autoComplete="country-name" required maxLength={100} defaultValue={details.country ?? user?.country ?? ""} error={fieldErrors.country} />

          {message && (
            <p role="alert" className="checkout-message">
              {message}
            </p>
          )}
          {fieldErrors.items && !message && (
            <p role="alert" className="checkout-message">
              {fieldErrors.items}
            </p>
          )}

          <button type="submit" className="btn btn-black" disabled={submitting}>
            {submitting ? "Please wait..." : "Continue to payment"}
          </button>
        </form>

        <Summary items={items} totalCents={subtotalCents} />
      </div>
    </main>
  );
}