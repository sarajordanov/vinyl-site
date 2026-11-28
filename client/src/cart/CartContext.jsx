import { createContext, useContext, useEffect, useMemo, useState } from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "vinyl-cart";
const MAX_PER_ITEM = 10;

// Read the saved cart from the browser. If it is missing or broken, start empty.
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

// The most of one album that can go in the cart: its stock, up to 10
const limitFor = (item) => Math.max(1, Math.min(item.stock ?? MAX_PER_ITEM, MAX_PER_ITEM));

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [open, setOpen] = useState(false);

  // Save the cart whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // storage can be blocked, the cart then just lives until the page closes
    }
  }, [items]);

  const value = useMemo(() => {
    function addItem(album, quantity = 1) {
      setItems((current) => {
        const entry = {
          id: album.id,
          slug: album.slug,
          title: album.title,
          artist: album.artist,
          price_cents: album.price_cents,
          cover_url: album.cover_url,
          stock: album.stock,
        };
        const existing = current.find((item) => item.id === album.id);

        if (!existing) {
          return [...current, { ...entry, quantity: Math.min(quantity, limitFor(entry)) }];
        }
        return current.map((item) =>
          item.id === album.id
            ? { ...item, ...entry, quantity: Math.min(item.quantity + quantity, limitFor(entry)) }
            : item
        );
      });
      setOpen(true);
    }

    function setQuantity(id, quantity) {
      setItems((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(1, Math.min(quantity, limitFor(item))) }
            : item
        )
      );
    }

    function removeItem(id) {
      setItems((current) => current.filter((item) => item.id !== id));
    }

    return {
      items,
      open,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalCents: items.reduce((sum, item) => sum + item.quantity * item.price_cents, 0),
      limitFor,
      openCart: () => setOpen(true),
      closeCart: () => setOpen(false),
      addItem,
      setQuantity,
            removeItem,
            clear: () => setItems((current) => (current.length ? [] : current)),
    };
  }, [items, open]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart must be used inside a CartProvider");
  return cart;
}