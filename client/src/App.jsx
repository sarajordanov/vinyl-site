import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { CartProvider } from "./cart/CartContext";
import { FavoritesProvider } from "./favorites/FavoritesContext";
import Header from "./components/Header";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import ScrollToTop from "./components/ScrollToTop";
import Home from "./pages/Home";
import Store from "./pages/Store";
import Album from "./pages/Album";
import Checkout from "./pages/Checkout";
import Order from "./pages/Order";
import AccountLayout from "./pages/AccountLayout";
import AccountOrders from "./pages/AccountOrders";
import AccountSettings from "./pages/AccountSettings";
import Favorites from "./pages/Favorites";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FavoritesProvider>
          <CartProvider>
            <ScrollToTop />
            <Header />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/store" element={<Store />} />
              <Route path="/albums/:slug" element={<Album />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order/:publicId" element={<Order />} />
              <Route path="/favorites" element={<Favorites />} />
              <Route path="/account" element={<AccountLayout />}>
                <Route index element={<Navigate to="orders" replace />} />
                <Route path="orders" element={<AccountOrders />} />
                <Route path="settings" element={<AccountSettings />} />
              </Route>
            </Routes>
            <Footer />
            <CartDrawer />
          </CartProvider>
        </FavoritesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}