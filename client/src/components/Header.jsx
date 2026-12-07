import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useCart } from "../cart/CartContext";
import { useFavorites } from "../favorites/FavoritesContext";
import AccountMenu from "./AccountMenu";
import HeartIcon from "./HeartIcon";
import "./Header.css";

export default function Header() {
  // Orange on the home page, cream on every other page
  const { pathname, hash } = useLocation();
  const { count, openCart } = useCart();
  const { user } = useAuth();
  const { ids } = useFavorites();
  const [menuOpen, setMenuOpen] = useState(false);
  const tone = pathname === "/" ? "orange" : "paper";

  // Close the phone menu when the page changes
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, hash]);

  // While the phone menu is open, Escape closes it
  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <div className="header-wrapper">
      <header className={`header header--${tone}`}>
        <Link to="/" className="logo">VINYL.</Link>

        <nav id="main-nav" className={menuOpen ? "nav nav--open" : "nav"}>
          <NavLink to="/store">Shop All</NavLink>
          <Link to="/#contact">Contact</Link>
          <Link to="/#about">About</Link>
          {/* On phones the account link lives in this menu */}
          <NavLink to="/account" className="mobile-account">
            {user ? user.name.split(" ")[0] : "Account"}
          </NavLink>
        </nav>

        <div className="header-actions">
          {/* On computers the account link or menu is here */}
          <div className="desktop-account">
            {user ? <AccountMenu user={user} /> : <NavLink to="/account">Account</NavLink>}
          </div>

          <Link
            to="/favorites"
            className="cart-button"
            aria-label={`Favorites, ${ids.length} saved`}
          >
            <HeartIcon size={24} />
            {ids.length > 0 && <span className="cart-count" aria-hidden="true">{ids.length}</span>}
          </Link>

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

          {/* The hamburger button only shows on phones */}
          <button
            type="button"
            className={menuOpen ? "menu-toggle menu-toggle--open" : "menu-toggle"}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>
    </div>
  );
}