import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./AccountMenu.css";

// Your name in the header, with a menu under it
export default function AccountMenu({ user }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  // While the menu is open: close it on a click outside or Escape
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event) {
      if (!rootRef.current.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate("/");
  }

  const close = () => setOpen(false);

  return (
    <div className="menu-wrap" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="cart-button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        {user.name.split(" ")[0]}
        <span className="menu-arrow" aria-hidden="true" />
      </button>

      {open && (
        <div id={menuId} className="menu-panel">
          <p className="menu-email">{user.email}</p>
          <Link to="/account/orders" onClick={close}>My orders</Link>
          <Link to="/favorites" onClick={close}>Favorites</Link>
          <Link to="/account/settings" onClick={close}>Settings</Link>
                    {user.role === "admin" && <Link to="/admin" onClick={close}>Admin</Link>}
          <button type="button" onClick={handleLogout}>Log out</button>
        </div>
      )}
    </div>
  );
}