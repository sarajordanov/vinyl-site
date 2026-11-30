import { useState } from "react";
import { api, useLoad } from "../../api";
import { formatPrice } from "../../utils";

const filters = [
  { value: "", label: "All" },
  { value: "pending", label: "Waiting for payment" },
  { value: "paid", label: "Paid" },
  { value: "shipped", label: "Shipped" },
  { value: "cancelled", label: "Cancelled" },
];

const labels = {
  pending: "Waiting for payment",
  paid: "Paid",
  shipped: "Shipped",
  cancelled: "Cancelled",
};

export default function AdminOrders() {
  const [filter, setFilter] = useState("");
  const { data: orders, error, reload } = useLoad(`/api/admin/orders${filter ? `?status=${filter}` : ""}`);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function setStatus(order, status) {
    const code = order.public_id.slice(0, 8).toUpperCase();
    if (status === "cancelled" && !window.confirm(`Cancel order ${code}? Its stock goes back to the shop.`)) return;

    setBusyId(order.id);
    const result = await api(`/api/admin/orders/${order.id}/status`, "PATCH", { status });
    setMessage(result.ok ? `Order ${code} updated.` : result.data.error ?? "Could not update the order.");
    setBusyId(null);
    reload();
  }

  return (
    <>
      <div className="filter-tabs" role="group" aria-label="Filter by status">
        {filters.map((item) => (
          <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
      </div>

      <p role="status" className="admin-message">{message}</p>

      {error && <p>Could not load the orders. Is the server running?</p>}
      {!error && !orders && <p>Loading...</p>}
      {orders && orders.length === 0 && <p>No orders here yet.</p>}

      {orders && orders.length > 0 && (
        <ul className="admin-orders">
          {orders.map((order) => (
            <li key={order.id}>
              <div className="orders-top">
                <span>Order {order.public_id.slice(0, 8).toUpperCase()}</span>
                <span className={`status s-${order.status}`}>{labels[order.status]}</span>
              </div>
              <span>{new Date(order.created_at).toLocaleString()} · {formatPrice(order.total_cents)}</span>
              <span>
                {order.full_name} · {order.email} · {order.has_account ? "has an account" : "guest"}
              </span>
              <span>{order.address_line}, {order.postal_code} {order.city}, {order.country}</span>
              <span>{order.items.map((item) => `${item.title} × ${item.quantity}`).join(", ")}</span>

              {(order.status === "paid" || order.status === "pending") && (
                <div className="row-actions">
                  {order.status === "paid" && (
                    <button type="button" className="btn btn-black" disabled={busyId === order.id} onClick={() => setStatus(order, "shipped")}>
                      Mark as shipped
                    </button>
                  )}
                  {order.status === "pending" && (
                    <button type="button" className="link-btn" disabled={busyId === order.id} onClick={() => setStatus(order, "cancelled")}>
                      Cancel order
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}