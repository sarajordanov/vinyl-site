import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import AuthScreen from "../AuthScreen";
import "../Checkout.css";
import "../AccountArea.css";
import "./Admin.css";

// Everything under /admin. The server checks the role too, this only decides what to show.
export default function AdminLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="checkout-page">
        <p>Loading...</p>
      </main>
    );
  }
  if (!user) return <AuthScreen />;
  if (user.role !== "admin") {
    return (
      <main className="checkout-page">
        <h1>Admin</h1>
        <p>This area is only for shop administrators.</p>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <h1>Admin</h1>
      <nav className="subnav" aria-label="Admin">
        <NavLink to="/admin" end>Overview</NavLink>
        <NavLink to="/admin/albums">Albums</NavLink>
        <NavLink to="/admin/orders">Orders</NavLink>
                <NavLink to="/admin/messages">Messages</NavLink>
      </nav>
      <Outlet />
    </main>
  );
}