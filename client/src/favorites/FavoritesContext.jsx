import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";

const FavoritesContext = createContext(null);
const KEY = "vinyl-favorites";

// Guests keep their list in sessionStorage: it stays on this device and ends with the session
function readGuest() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter((id) => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

function writeGuest(ids) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // storage can be blocked, the list then lives until the page reloads
  }
}

export function FavoritesProvider({ children }) {
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [ids, setIds] = useState(readGuest); // album ids, newest first

  // When the login changes: guests read their own list, logged-in customers load theirs
  // from the server, and a guest's list is merged into the account
  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setIds(readGuest());
      return;
    }

    let ignore = false;
    const guest = readGuest();
    const request =
      guest.length > 0
        ? fetch("/api/favorites/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ albumIds: guest }),
          })
        : fetch("/api/favorites");

    request
      .then((res) => {
        if (!res.ok) throw new Error("Request failed");
        return res.json();
      })
      .then((data) => {
        if (ignore) return;
        setIds(data.ids);
        try {
          sessionStorage.removeItem(KEY); // the guest list now lives in the account
        } catch {
          // nothing to clear
        }
      })
      .catch(() => {});

    return () => {
      ignore = true;
    };
  }, [userId, loading]);

  const has = useCallback((id) => ids.includes(id), [ids]);

  const toggle = useCallback(
    async (albumId) => {
      const saved = ids.includes(albumId);
      const next = saved ? ids.filter((id) => id !== albumId) : [albumId, ...ids];
      setIds(next); // show the change right away

      if (!userId) {
        writeGuest(next);
        return;
      }
      try {
        const res = await fetch(`/api/favorites/${albumId}`, { method: saved ? "DELETE" : "PUT" });
        if (!res.ok) throw new Error("Request failed");
      } catch {
        setIds(ids); // it did not work, put it back
      }
    },
    [ids, userId]
  );

  const value = useMemo(() => ({ ids, has, toggle }), [ids, has, toggle]);

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavorites() {
  const favorites = useContext(FavoritesContext);
  if (!favorites) throw new Error("useFavorites must be used inside a FavoritesProvider");
  return favorites;
}