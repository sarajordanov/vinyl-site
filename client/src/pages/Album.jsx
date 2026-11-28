import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AlbumCard from "../components/AlbumCard";
import AlbumGallery from "../components/AlbumGallery";
import { formatPrice } from "../utils";
import "./Album.css";

export default function Album() {
  const { slug } = useParams();
  const [album, setAlbum] = useState(null);
  const [status, setStatus] = useState("loading"); // loading, ready, missing or error
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // Load the album whenever the address changes
  useEffect(() => {
    let ignore = false; // protects us if an older answer arrives late
    setStatus("loading");
    setQuantity(1);
    setAdded(false);

    fetch(`/api/albums/${slug}`)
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
        setAlbum(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!ignore) setStatus("error");
      });

    return () => {
      ignore = true;
    };
  }, [slug]);

  // Put the album name in the browser tab
  useEffect(() => {
    if (album) document.title = `${album.title} · VINYL.`;
    return () => {
      document.title = "VINYL.";
    };
  }, [album]);

  if (status === "loading") return <p className="album-message">Loading the record...</p>;
  if (status === "error") {
    return <p className="album-message">Could not load this album. Is the server running?</p>;
  }
  if (status === "missing") {
    return (
      <p className="album-message">
        We could not find that record. <Link to="/store">Back to the store</Link>
      </p>
    );
  }

  const soldOut = album.stock === 0;
  const maxQuantity = Math.max(1, Math.min(album.stock, 10));
  const specs = [
    ["Producers", album.producers],
    ["Format", album.format],
    ["Grammage", album.grammage],
    ["Color", album.color],
    ["Label", album.label],
    ["Number of disks", album.discs],
    ["Release", album.release_year],
    ["Genre", album.genre],
  ].filter(([, value]) => value);

  return (
    <main className="album-page">
      <nav className="album-crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <Link to="/store">All Products</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{album.title}</span>
      </nav>

      <section className="album-top">
        <AlbumGallery album={album} />

        <div className="album-info">
          <h1>{album.title}</h1>
          <p className="album-artist">{album.artist}</p>
          <p className="album-price">{formatPrice(album.price_cents)}</p>

          <p className="album-stock">
            {soldOut ? "Sold out" : album.stock <= 3 ? `Only ${album.stock} left` : "In stock"}
          </p>

          <div className="qty-block">
            <span id="qty-label">Quantity *</span>
            <div className="qty" role="group" aria-labelledby="qty-label">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity(quantity - 1)}
              >
                −
              </button>
              <output aria-live="polite">{quantity}</output>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= maxQuantity}
                onClick={() => setQuantity(quantity + 1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="album-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={soldOut}
              onClick={() => setAdded(true)}
            >
              Add to Cart
            </button>
            <button
              type="button"
              className="btn btn-lime"
              disabled={soldOut}
              onClick={() => setAdded(true)}
            >
              Buy Now
            </button>
          </div>
          {added && (
            <p role="status" className="album-note">
              The cart arrives in a later stage, so nothing was added yet.
            </p>
          )}

          {album.description && <p className="album-desc">{album.description}</p>}

          {specs.length > 0 && (
            <details className="accordion">
              <summary>Product Info</summary>
              <dl className="album-specs">
                {specs.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}

          {album.tracks.length > 0 && (
            <details className="accordion">
              <summary>Tracklist</summary>
              <ol className="album-tracks">
                {album.tracks.map((track) => (
                  <li key={track.position}>{track.position}. {track.title}</li>
                ))}
              </ol>
            </details>
          )}
        </div>
      </section>

      {album.related.length > 0 && (
        <section className="album-related">
          <h2>You may also like</h2>
          <div className="album-related-grid">
            {album.related.map((item) => (
              <AlbumCard key={item.id} album={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}