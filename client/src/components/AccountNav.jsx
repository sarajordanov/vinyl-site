import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function AccountNav() {
  const { logout } = useAuth();

  return (
    <nav className="subnav" aria-label="Account">
      <NavLink to="/account/orders">Orders</NavLink>
      <NavLink to="/favorites">Favorites</NavLink>
      <NavLink to="/account/settings">Settings</NavLink>
      <button type="button" className="subnav-logout" onClick={logout}>
        Log out
      </button>
    </nav>
  );
}