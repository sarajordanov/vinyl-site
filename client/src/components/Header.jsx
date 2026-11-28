import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useCart } from "../cart/CartContext";
import "./Header.css";

export default function Header() {
  // Orange on the home page, cream on every other page
  const { pathname } = useLocation();
  const { count, openCart } = useCart();
  const { user } = useAuth();
  const tone = pathname === "/" ? "orange" : "paper";

  return (
    <header className={`header header--${tone}`}>
      <Link to="/" className="logo">VINYL.</Link>

      <nav className="nav">
        <NavLink to="/store">Shop All</NavLink>
        <Link to="/#contact">Contact</Link>
        <Link to="/#about">About</Link>
      </nav>

      <div className="header-actions">
        <NavLink to="/account">{user ? user.name.split(" ")[0] : "Account"}</NavLink>
        <button
          type="button"
          className="cart-button"
          aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}
          onClick={openCart}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M3 4h2l2.4 11h10.2L20 7H6" />
            <circle cx="9" cy="19" r="1.5" />
            <circle cx="17" cy="19" r="1.5" />
          </svg>
          {count > 0 && <span className="cart-count" aria-hidden="true">{count}</span>}
        </button>
      </div>
    </header>
  );
}