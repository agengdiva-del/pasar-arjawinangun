import { FC } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AppstoreOutlined,
  LikeFilled,
  LikeOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Badge } from "antd";
import { useAuth, useCart } from "../hooks";

export const BottomNav: FC = () => {
  const { pathname } = useLocation();
  const { authState } = useAuth();
  const { cartState } = useCart();

  const qty = Array.isArray(cartState.cartList)
    ? cartState.cartList.reduce((acc, item) => acc + item.qty, 0)
    : 0;

  const isHome = pathname === "/";
  const isCatalog = pathname.startsWith("/search");
  const isSeller = pathname.startsWith("/toko-saya");
  const isCart = pathname.startsWith("/cart");
  const isAccount =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register");

  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi utama">
      <Link to="/" className={`bottom-nav-item ${isHome ? "active" : ""}`}>
        {isHome ? <LikeFilled /> : <LikeOutlined />}
        <span>Rekomendasi</span>
      </Link>

      <Link
        to="/search"
        className={`bottom-nav-item ${isCatalog ? "active" : ""}`}
      >
        <AppstoreOutlined />
        <span>Katalog</span>
      </Link>

      <Link
        to="/toko-saya"
        className={`bottom-nav-item ${isSeller ? "active" : ""}`}
      >
        <ShopOutlined />
        <span>{authState.auth?.hasShop ? "Toko Saya" : "Buka Toko"}</span>
      </Link>

      <Link to="/cart" className={`bottom-nav-item ${isCart ? "active" : ""}`}>
        <Badge
          count={qty}
          size="small"
          overflowCount={99}
          offset={[4, 0]}
          style={{
            backgroundColor: "#e91e63",
            color: "#ffffff",
            boxShadow: "none",
            fontSize: 10,
          }}
        >
          <ShoppingCartOutlined style={{ fontSize: 19 }} />
        </Badge>
        <span>Keranjang</span>
      </Link>

      <Link
        to={authState.auth ? "/profile" : "/login"}
        className={`bottom-nav-item ${isAccount ? "active" : ""}`}
      >
        <UserOutlined />
        <span>Saya</span>
      </Link>
    </nav>
  );
};
