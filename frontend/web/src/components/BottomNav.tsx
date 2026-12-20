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

  const auth = authState.auth;
  const roles: string[] = Array.isArray(auth?.roles) ? auth!.roles! : [];

  const qty = Array.isArray(cartState.cartList)
    ? cartState.cartList.reduce((acc, item) => acc + item.qty, 0)
    : 0;

  let roleTab = {
    to: "/toko-saya",
    label: auth?.hasShop ? "Toko Saya" : "Buka Toko",
    icon: <ShopOutlined />,
    active: pathname.startsWith("/toko-saya"),
  };

  if (auth?.isAdmin || roles.includes("admin")) {
    roleTab = {
      to: "/adminpanel",
      label: "Admin",
      icon: <VerifiedOutlined />,
      active: pathname.startsWith("/adminpanel"),
    };
  } else if (roles.includes("courier")) {
    roleTab = {
      to: "/kurir",
      label: "Kurir",
      icon: <CarOutlined />,
      active: pathname.startsWith("/kurir"),
    };
  } else if (roles.includes("provider")) {
    roleTab = {
      to: "/jasa-saya",
      label: "Jasa",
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
        to={roleTab.to}
        className={`bottom-nav-item ${roleTab.active ? "active" : ""}`}
      >
        {roleTab.icon}
        <span>{roleTab.label}</span>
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
        to={auth ? "/profile" : "/login"}
        className={`bottom-nav-item ${isAccount ? "active" : ""}`}
      >
        <UserOutlined />
        <span>Saya</span>
      </Link>
    </nav>
  );
};
