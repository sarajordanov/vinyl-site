import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useFavorites } from "../favorites/FavoritesContext";
import AccountNav from "../components/AccountNav";
import AlbumCard from "../components/AlbumCard";
import "./Checkout.css";
import "./AccountArea.css";

export default function Favorites() {
  const { user, loading } = useAuth();
  const { ids } = useFavorites();
  const [albums, setAlbums] = useState(null); // null means "still loading"
  const [error, setError] = useState(false);
  const key = ids.join(",");

  // Load the details of the saved albums
  useEffect(() => {
    if (!key) {
      setAlbums([]);
      return;
    }
    let ignore = false;
    fetch(`/api/favorites/albums?ids=${key}`)
      .then((res) => {
        if (!res.ok) throw new Error("Request failed");
        return res.json();
      })
      .then((rows) => {
        if (!ignore) setAlbums(rows);
      })
      .catch(() => {
        if (!ignore) setError(true);
      });
    return () => {
      ignore = true;
    };
  }, [key]);

  // Show them in the order they were saved, and drop a card as soon as it is un-hearted
  const byId = new Map((albums ?? []).map((album) => [album.id, album]));
  const shown = ids.map((id) => byId.get(id)).filter(Boolean);

  return (
    <main className="checkout-page">
      <h1>{user ? "My account" : "Favorites"}</h1>
      {user && <AccountNav />}

      {!loading && !user && (
        <div className="guest-note">
          <p>
            If you are not logged in, your lists are only available on this device and expire at the end of the
            session. Log in to save your items.
          </p>
          <p>
            No account? Sign up now to keep your favorites forever and get access to order history, faster checkout, and more.
          </p>
          <p>
          </p>
          <div className="guest-actions">
            <Link to="/account" className="btn btn-black">Log in</Link>
            <Link to="/account" state={{ mode: "register" }} className="btn btn-lime">Sign up</Link>
          </div>
        </div>
      )}

      {user && <h2 className="account-heading">Favorites</h2>}

      {error && <p>Could not load your favorites. Is the server running?</p>}
      {!error && albums === null && <p>Loading...</p>}

      {!error && albums !== null && shown.length === 0 && (
        <p>
          No favorites yet. Tap the heart on a record to save it here.{" "}
          <Link to="/store">Browse the store</Link>
        </p>
      )}

      {shown.length > 0 && (
        <div className="favorites-grid">
          {shown.map((album) => (
            <AlbumCard key={album.id} album={album} />
          ))}
        </div>
      )}
    </main>
  );
}