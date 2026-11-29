import { useFavorites } from "../favorites/FavoritesContext";
import HeartIcon from "./HeartIcon";
import "./FavoriteButton.css";

// A heart that saves or removes an album. With labelled it shows the word "Favorite" too.
export default function FavoriteButton({ album, labelled = false }) {
  const { has, toggle } = useFavorites();
  const active = has(album.id);

  return (
    <button
      type="button"
      className={`fav-button${labelled ? " fav-button--labelled" : ""}${active ? " is-active" : ""}`}
      aria-pressed={active}
      aria-label={`Favorite ${album.title}`}
      onClick={() => toggle(album.id)}
    >
      <HeartIcon size={labelled ? 18 : 20} />
      {labelled && <span>Favorite</span>}
    </button>
  );
}