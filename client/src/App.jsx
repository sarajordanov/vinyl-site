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
import AdminLayout from "./pages/admin/AdminLayout";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminAlbums from "./pages/admin/AdminAlbums";
import AdminAlbumForm from "./pages/admin/AdminAlbumForm";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminMessages from "./pages/admin/AdminMessages";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import VerifyBanner from "./components/VerifyBanner";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FavoritesProvider>
          <CartProvider>
            <ScrollToTop />
            <Header />
            <VerifyBanner />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/store" element={<Store />} />
              <Route path="/albums/:slug" element={<Album />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order/:publicId" element={<Order />} />
              <Route path="/favorites" element={<Favorites />} />
                            <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/account" element={<AccountLayout />}>
                <Route index element={<Navigate to="orders" replace />} />
                <Route path="orders" element={<AccountOrders />} />
                <Route path="settings" element={<AccountSettings />} />
              </Route>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverview />} />
                <Route path="albums" element={<AdminAlbums />} />
                <Route path="albums/new" element={<AdminAlbumForm />} />
                <Route path="albums/:id" element={<AdminAlbumForm />} />
                <Route path="orders" element={<AdminOrders />} />
                                <Route path="messages" element={<AdminMessages />} />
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