import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice } from "../utils";
import "./Account.css";

const statusLabel = {
  pending: "Waiting for payment",
  paid: "Paid",
  shipped: "Shipped",
  cancelled: "Cancelled",
};

export default function AccountOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetch("/api/orders/mine")
      .then((res) => {
        if (!res.ok) throw new Error("Request failed");
        return res.json();
      })
      .then((data) => {
        if (!ignore) setOrders(data);
      })
      .catch(() => {
        if (!ignore) setError(true);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (error) return <p>Could not load your orders. Is the server running?</p>;
  if (orders === null) return <p>Loading your orders...</p>;
  if (orders.length === 0) {
    return (
      <p>
        No orders yet. <Link to="/store">Browse the store</Link>
      </p>
    );
  }

  return (
    <ul className="orders">
      {orders.map((order) => (
        <li key={order.id}>
          <div className="orders-top">
            <Link to={`/order/${order.id}`}>Order {order.id.slice(0, 8).toUpperCase()}</Link>
            <span>{formatPrice(order.total_cents)}</span>
          </div>
          <span>
            {new Date(order.created_at).toLocaleDateString()} · {statusLabel[order.status] ?? order.status}
          </span>
          <span>{order.items.map((item) => `${item.title} × ${item.quantity}`).join(", ")}</span>
        </li>
      ))}
    </ul>
  );
}