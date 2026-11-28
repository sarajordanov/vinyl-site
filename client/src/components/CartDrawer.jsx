import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../cart/CartContext";
import { formatPrice } from "../utils";
import "./CartDrawer.css";

export default function CartDrawer() {
  const { items, open, count, subtotalCents, limitFor, closeCart, setQuantity, removeItem } = useCart();
  const closeButton = useRef(null);
  const opener = useRef(null);

  // While the drawer is open: Escape closes it, the page behind does not scroll,
  // focus moves into the drawer, and goes back to where it was when it closes
  useEffect(() => {
    if (!open) return;

    opener.current = document.activeElement;
    closeButton.current?.focus();
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") closeCart();
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      opener.current?.focus?.();
    };
  }, [open, closeCart]);

  return (
    <>
      <div
        className={open ? "cart-backdrop is-open" : "cart-backdrop"}
        onClick={closeCart}
        aria-hidden="true"
      />

      <aside
        className={open ? "cart is-open" : "cart"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        inert={!open}
      >
        <header className="cart-head">
          <h2 id="cart-title">
            Cart <span>({count} {count === 1 ? "item" : "items"})</span>
          </h2>
          <button
            ref={closeButton}
            type="button"
            className="cart-close"
            aria-label="Close cart"
            onClick={closeCart}
          >
            ×
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <p>Your cart is empty.</p>
          </div>
        ) : (
          <>
            <ul className="cart-items">
              {items.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className="cart-cover">
                    {item.cover_url && <img src={item.cover_url} alt="" />}
                  </div>

                  <div className="cart-details">
                    <Link to={`/albums/${item.slug}`} onClick={closeCart}>
                      <strong>{item.title}</strong>
                    </Link>
                    <span>{item.artist}</span>
                    <span>{formatPrice(item.price_cents)}</span>

                    <div className="cart-qty" role="group" aria-label={`Quantity of ${item.title}`}>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1}
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <output>{item.quantity}</output>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= limitFor(item)}
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="cart-remove"
                    aria-label={`Remove ${item.title} from the cart`}
                    onClick={() => removeItem(item.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>

            <footer className="cart-foot">
              <div className="cart-total">
                <span>Subtotal</span>
                <span>{formatPrice(subtotalCents)}</span>
              </div>
                            <Link to="/checkout" className="btn btn-lime" onClick={closeCart}>
                Checkout
              </Link>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}