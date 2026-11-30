import { useState } from "react";
import { Link } from "react-router-dom";
import { api, useLoad } from "../../api";
import { formatPrice } from "../../utils";

// The stock of one album, changeable right in the list
function StockCell({ album, onSaved }) {
  const [value, setValue] = useState(String(album.stock));
  const [saving, setSaving] = useState(false);
  const changed = value !== String(album.stock);

  async function save() {
    setSaving(true);
    const result = await api(`/api/admin/albums/${album.id}/stock`, "PATCH", { stock: value });
    setSaving(false);
    onSaved(result, album);
  }

  return (
    <div className="stock-cell">
      <input
        type="number"
        min="0"
        aria-label={`Stock of ${album.title}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {changed && (
        <button type="button" className="link-btn" onClick={save} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
      )}
    </div>
  );
}

export default function AdminAlbums() {
  const { data: albums, error, reload } = useLoad("/api/admin/albums");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");

  function stockSaved(result, album) {
    setMessage(result.ok ? `Stock of ${album.title} is now ${result.data.stock}.` : result.data.error ?? "Could not change the stock.");
    reload();
  }

  async function remove(album) {
    if (!window.confirm(`Delete "${album.title}" by ${album.artist}? This cannot be undone.`)) return;
    const result = await api(`/api/admin/albums/${album.id}`, "DELETE");
    setMessage(result.ok ? `Deleted ${album.title}.` : result.data.error ?? "Could not delete the album.");
    if (result.ok) reload();
  }

  if (error) return <p>Could not load the albums. Is the server running?</p>;
  if (!albums) return <p>Loading...</p>;

  const needle = query.trim().toLowerCase();
  const shown = albums.filter(
    (album) => !needle || album.title.toLowerCase().includes(needle) || album.artist.toLowerCase().includes(needle)
  );

  return (
    <>
      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-search"
          aria-label="Search albums"
          placeholder="Search title or artist"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Link to="/admin/albums/new" className="btn btn-black">Add album</Link>
      </div>

      <p role="status" className="admin-message">{message}</p>

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Album</th>
              <th>Genre</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Section</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((album) => (
              <tr key={album.id}>
                <td>
                  <strong>{album.title}</strong>
                  <br />
                  <small>{album.artist}{album.featured ? " · featured" : ""}</small>
                </td>
                <td>{album.genre ?? "–"}</td>
                <td>{formatPrice(album.price_cents)}</td>
                <td><StockCell album={album} onSaved={stockSaved} /></td>
                <td>{album.section ?? "–"}</td>
                <td>
                  <div className="row-actions">
                    <Link to={`/admin/albums/${album.id}`}>Edit</Link>
                    <Link to={`/albums/${album.slug}`}>View</Link>
                    <button type="button" className="link-btn" onClick={() => remove(album)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <p>No albums match this search.</p>}
    </>
  );
}