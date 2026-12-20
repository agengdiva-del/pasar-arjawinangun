import { FC } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AppstoreOutlined,
  CarOutlined,
  LikeFilled,
  LikeOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  ThunderboltOutlined,
  UserOutlined,
  VerifiedOutlined,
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

  const user = authState.auth;
  const role = user?.role || "";
  const roles = Array.isArray(user?.roles) ? user!.roles! : [];

  let middleTab = {
    to: "/toko-saya",
    label: user?.hasShop ? "Toko Saya" : "Buka Toko",
    icon: <ShopOutlined />,
    active: pathname.startsWith("/toko-saya"),
  };
  if (user?.isAdmin || role === "admin") {
    middleTab = {
      to: "/adminpanel",
      label: "Admin",
      icon: <VerifiedOutlined />,
      active: pathname.startsWith("/adminpanel"),
    };
  } else if (role === "courier" || (roles.includes("courier") && !user?.hasShop)) {
    middleTab = {
      to: "/kurir",
      label: "Kurir",
      icon: <CarOutlined />,
      active: pathname.startsWith("/kurir"),
    };
  } else if (role === "provider" || (roles.includes("provider") && !user?.hasShop)) {
    middleTab = {
      to: "/jasa-saya",
      label: "Jasa Saya",
      icon: <ThunderboltOutlined />,
      active: pathname.startsWith("/jasa-saya"),
    };
  }

  const isHome = pathname === "/";
  const isCatalog = pathname.startsWith("/search");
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
        to={middleTab.to}
        className={`bottom-nav-item ${middleTab.active ? "active" : ""}`}
      >
        {middleTab.icon}
        <span>{middleTab.label}</span>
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
