import { useState } from "react";
import { api, useLoad } from "../../api";

const filters = [
  { value: "new", label: "New" },
  { value: "handled", label: "Handled" },
  { value: "", label: "All" },
];

export default function AdminMessages() {
  const [filter, setFilter] = useState("new");
  const { data: messages, error, reload } = useLoad(`/api/admin/messages${filter ? `?status=${filter}` : ""}`);
  const [notice, setNotice] = useState("");

  async function mark(message, handled) {
    const result = await api(`/api/admin/messages/${message.id}`, "PATCH", { handled });
    setNotice(result.ok ? (handled ? "Marked as handled." : "Moved back to new.") : result.data.error ?? "Could not update the message.");
    reload();
  }

  async function remove(message) {
    if (!window.confirm(`Delete the message from ${message.first_name}? This cannot be undone.`)) return;
    const result = await api(`/api/admin/messages/${message.id}`, "DELETE");
    setNotice(result.ok ? "Message deleted." : result.data.error ?? "Could not delete the message.");
    reload();
  }

  return (
    <>
      <div className="filter-tabs" role="group" aria-label="Filter messages">
        {filters.map((item) => (
          <button key={item.label} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
      </div>

      <p role="status" className="admin-message">{notice}</p>

      {error && <p>Could not load the messages. Is the server running?</p>}
      {!error && !messages && <p>Loading...</p>}
      {messages && messages.length === 0 && <p>No messages here.</p>}

      {messages && messages.length > 0 && (
        <ul className="admin-orders">
          {messages.map((message) => (
            <li key={message.id}>
              <div className="orders-top">
                <span>{message.first_name} {message.last_name ?? ""}</span>
                <span className={message.handled ? "status s-shipped" : "status s-paid"}>
                  {message.handled ? "Handled" : "New"}
                </span>
              </div>
              <span>
                <a href={`mailto:${message.email}`}>{message.email}</a>
                {message.phone ? ` · ${message.phone}` : ""} · {new Date(message.created_at).toLocaleString()}
              </span>
              <p className="message-body">{message.body}</p>

              <div className="row-actions">
                <button type="button" className="btn btn-black" onClick={() => mark(message, !message.handled)}>
                  {message.handled ? "Move back to new" : "Mark as handled"}
                </button>
                <button type="button" className="link-btn" onClick={() => remove(message)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}