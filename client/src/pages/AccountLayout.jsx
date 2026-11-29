import { Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AccountNav from "../components/AccountNav";
import AuthScreen from "./AuthScreen";
import "./Checkout.css";
import "./AccountArea.css";

// Everything under /account: the login screen for guests, the tabs for customers
export default function AccountLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="checkout-page">
        <p>Loading...</p>
      </main>
    );
  }
  if (!user) return <AuthScreen />;

  return (
    <main className="checkout-page">
      <h1>My account</h1>
      <AccountNav />
      <Outlet />
    </main>
  );
}