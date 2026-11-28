import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCart } from "../cart/CartContext";
import { formatPrice } from "../utils";
import "./Checkout.css";
import { useAuth } from "../auth/AuthContext";

const statusText = {
  pending: "We are waiting for your payment to be confirmed. This usually takes a few seconds.",
  paid: "Your payment was received. We will start packing your records.",
  shipped: "Your order has shipped.",
  cancelled: "This order was cancelled.",
};

export default function Order() {
  const { publicId } = useParams();
  const [searchParams] = useSearchParams();
  const redirectStatus = searchParams.get("redirect_status"); // succeeded, processing or failed (from Stripe)
  const { clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState("loading"); // loading, ready, missing or error

  useEffect(() => {
    let ignore = false;
    let timer;
    let tries = 0;

    function load() {
      fetch(`/api/orders/${publicId}`)
        .then((res) => {
          if (res.status === 404) {
            if (!ignore) setStatus("missing");
            return null;
          }
          if (!res.ok) throw new Error("Request failed");
          return res.json();
        })
        .then((data) => {
          if (ignore || !data) return;
          setOrder(data);
          setStatus("ready");

          // Still pending after Stripe said it worked: ask again in a moment
          const waiting = redirectStatus === "succeeded" || redirectStatus === "processing";
          if (data.status === "pending" && waiting && tries < 8) {
            tries += 1;
            timer = setTimeout(load, 2000);
          }
        })
        .catch(() => {
          if (!ignore) setStatus("error");
        });
    }

    setStatus("loading");
    load();

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [publicId, redirectStatus]);

  // Empty the cart once the payment went through
  useEffect(() => {
    if (order?.status === "paid" || redirectStatus === "succeeded") clear();
  }, [order?.status, redirectStatus, clear]);

  // The payment failed: cancel this order (gives the stock back) and go back to checkout
  async function tryAgain() {
    await fetch(`/api/orders/${publicId}/cancel`, { method: "POST" }).catch(() => {});
    navigate("/checkout");
  }

  if (status === "loading") return <main className="checkout-page"><p>Loading your order...</p></main>;
  if (status === "error") {
    return <main className="checkout-page"><p>Could not load this order. Is the server running?</p></main>;
  }
  if (status === "missing") {
    return (
      <main className="checkout-page">
        <p>We could not find that order. <Link to="/store">Back to the store</Link></p>
      </main>
    );
  }

  const failed = redirectStatus === "failed" && order.status === "pending";

  return (
    <main className="checkout-page">
      <div className="thanks">
        {order.status === "paid" && (
          <span className="thanks-check" aria-hidden="true">✓</span>
        )}
        <h1>{order.status === "paid" ? "Thank you for your purchase!" : "Your order"}</h1>
        <p className="order-number">Order {order.id.slice(0, 8).toUpperCase()} · {order.email}</p>

        {failed ? (
          <>
            <p role="alert" className="checkout-message">The payment did not go through, and you were not charged.</p>
            <button type="button" className="btn btn-black" onClick={tryAgain}>Back to checkout</button>
          </>
        ) : (
          <p className="order-status" role="status">{statusText[order.status]}</p>
        )}

        <ul className="summary-items order-items">
          {order.items.map((item) => (
            <li key={item.slug}>
              <span>
                <Link to={`/albums/${item.slug}`}>{item.title}</Link> <small>by {item.artist} × {item.quantity}</small>
              </span>
              <span>{formatPrice(item.unit_price_cents * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="summary-total order-total">
          <span>Total</span>
          <span>{formatPrice(order.total_cents)}</span>
        </div>

                <p className="checkout-note">
          {user
            ? "You can find this order any time under My orders in your account."
            : "Keep this page's address: it is the link to your order."}
        </p>
        <Link to="/store" className="btn btn-lime">Keep shopping</Link>
      </div>
    </main>
  );
}