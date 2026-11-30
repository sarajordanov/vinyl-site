import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Field from "../../components/Field";
import { api, useLoad } from "../../api";

const sections = [
  { value: "", label: "None" },
  { value: "new", label: "New" },
  { value: "bestseller", label: "Best seller" },
  { value: "coming_soon", label: "Coming soon" },
];

export default function AdminAlbumForm() {
  const { id } = useParams(); // no id means a new album
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { data: album, error: loadError } = useLoad(editing ? `/api/admin/albums/${id}` : null);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  if (editing && loadError) return <p>Could not load this album. <Link to="/admin/albums">Back to the list</Link></p>;
  if (editing && !album) return <p>Loading...</p>;

  const v = album ?? {};

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form); // every field, as text
    body.featured = form.get("featured") === "on";
    body.tracks = String(form.get("tracks") ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    setSaving(true);
    setMessage("");
    setErrors({});

    try {
      const result = await api(editing ? `/api/admin/albums/${id}` : "/api/admin/albums", editing ? "PUT" : "POST", body);
      if (result.ok) {
        navigate("/admin/albums");
        return;
      }
      setErrors(result.data.fields ?? {});
      setMessage(result.data.error ?? "Could not save the album.");
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form key={album?.id ?? "new"} className="admin-form" onSubmit={handleSubmit}>
      <h2>{editing ? `Edit ${v.title}` : "Add an album"}</h2>

      <div className="admin-grid">
        <Field label="Title" name="title" required maxLength={200} defaultValue={v.title ?? ""} error={errors.title} />
        <Field label="Artist" name="artist" required maxLength={200} defaultValue={v.artist ?? ""} error={errors.artist} />
        <Field label="Genre" name="genre" maxLength={60} defaultValue={v.genre ?? ""} error={errors.genre} />
        <Field label="Format" name="format" maxLength={40} defaultValue={v.format ?? "Vinyl"} error={errors.format} />
        <Field label="Price (in dollars)" name="price" type="number" step="0.01" min="0.01" required defaultValue={v.price_cents != null ? (v.price_cents / 100).toFixed(2) : ""} error={errors.price} />
        <Field label="Stock" name="stock" type="number" min="0" step="1" required defaultValue={v.stock ?? 10} error={errors.stock} />

        <label className="field">
          <span>Section on the home page</span>
          <select name="section" defaultValue={v.section ?? ""}>
            {sections.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          {errors.section && <span className="field-error">{errors.section}</span>}
        </label>

        <label className="check">
          <input type="checkbox" name="featured" defaultChecked={Boolean(v.featured)} />
          Featured (the big hero on the home page, only one at a time)
        </label>

        <label className="field admin-wide">
          <span>Description</span>
          <textarea name="description" rows="4" maxLength={2000} defaultValue={v.description ?? ""} />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </label>

        <Field label="Label" name="label" maxLength={200} defaultValue={v.label ?? ""} error={errors.label} />
        <Field label="Producers" name="producers" maxLength={200} defaultValue={v.producers ?? ""} error={errors.producers} />
        <Field label="Grammage" name="grammage" maxLength={30} defaultValue={v.grammage ?? ""} error={errors.grammage} />
        <Field label="Color" name="color" maxLength={40} defaultValue={v.color ?? ""} error={errors.color} />
        <Field label="Number of disks" name="discs" maxLength={30} defaultValue={v.discs ?? ""} error={errors.discs} />
        <Field label="Release year" name="releaseYear" type="number" min="1900" max="2100" defaultValue={v.release_year ?? ""} error={errors.releaseYear} />

        <div className="admin-wide">
          <Field label="Cover image address (https://... or /albums/...)" name="coverUrl" maxLength={500} defaultValue={v.cover_url ?? ""} error={errors.coverUrl} />
        </div>

        <label className="field admin-wide">
          <span>Tracklist (one track per line)</span>
          <textarea name="tracks" rows="8" defaultValue={(v.tracks ?? []).join("\n")} />
          {errors.tracks && <span className="field-error">{errors.tracks}</span>}
        </label>
      </div>

      {message && (
        <p role="alert" className="checkout-message">
          {message}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-black" disabled={saving}>
          {saving ? "Saving..." : editing ? "Save changes" : "Create album"}
        </button>
        <Link to="/admin/albums">Cancel</Link>
      </div>
    </form>
  );
}