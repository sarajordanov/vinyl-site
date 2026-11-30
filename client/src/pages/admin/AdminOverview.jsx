import { Link } from "react-router-dom";
import { useLoad } from "../../api";
import { formatPrice } from "../../utils";

export default function AdminOverview() {
  const { data, error } = useLoad("/api/admin/stats");

  if (error) return <p>Could not load the overview. Is the server running?</p>;
  if (!data) return <p>Loading...</p>;

  const cards = [
    { label: "Revenue", value: formatPrice(data.revenue_cents), note: "paid and shipped orders" },
    { label: "To ship", value: data.orders.paid, note: "paid, waiting to be shipped", to: "/admin/orders" },
    { label: "Waiting for payment", value: data.orders.pending, note: "pending orders hold stock" },
        { label: "New messages", value: data.new_messages, note: "waiting to be read", to: "/admin/messages" },
    { label: "Albums", value: data.albums, note: "in the shop", to: "/admin/albums" },
    { label: "Customers", value: data.customers, note: "with an account" },
  ];

  return (
    <>
      <div className="admin-cards">
        {cards.map((card) => (
          <div key={card.label} className="admin-card">
            <span>{card.label}</span>
            <strong>{card.value}</strong>
            <small>{card.to ? <Link to={card.to}>{card.note}</Link> : card.note}</small>
          </div>
        ))}
      </div>

      <h2 className="admin-heading">Low stock</h2>
      {data.low_stock.length === 0 ? (
        <p>Every album has more than 3 copies.</p>
      ) : (
        <ul className="low-stock">
          {data.low_stock.map((album) => (
            <li key={album.id}>
              <Link to={`/admin/albums/${album.id}`}>
                {album.title} <small>by {album.artist}</small>
              </Link>
              <span>{album.stock === 0 ? "Sold out" : `${album.stock} left`}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}