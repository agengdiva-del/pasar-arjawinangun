// React
import { FC } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";

// UI Library
import { Badge, Button, Dropdown, Menu, message } from "antd";
import {
  ShoppingFilled,
  ShoppingCartOutlined,
  SolutionOutlined,
  LoginOutlined,
  LogoutOutlined,
  UserAddOutlined,
  UserOutlined,
  DownOutlined,
  VerifiedOutlined,
} from "@ant-design/icons";

// Redux
import {
  clearUserProfile,
  logoutUser,
  clearCart,
  clearOrders,
  clearAdminState,
} from "../../store/actions/actions";

// Custom Component
import { SearchBox } from "../product/SearchBox";

// Custom Hooks
import { useAuth, useCart } from "../../hooks";

export const Header: FC = () => {
  const dispatch = useDispatch();

  const { authState } = useAuth();
  const { cartState } = useCart();

  const qty = Array.isArray(cartState.cartList)
    ? cartState.cartList.reduce((acc, item) => acc + item.qty, 0)
    : 0;

  const logout = () => {
    message.success("Anda berhasil keluar dari akun.");
    dispatch(logoutUser());
    dispatch(clearUserProfile());
    dispatch(clearCart());
    dispatch(clearOrders());
    if (authState.auth?.isAdmin) {
      dispatch(clearAdminState());
    }
  };

  const menu = (
    <Menu>
      <Menu.Item key="profile">
        <Link to="/profile">
          <SolutionOutlined /> Profil &amp; Pesanan Saya
        </Link>
      </Menu.Item>
      {authState.auth?.isAdmin ? (
        <Menu.Item key="admin">
          <Link to="/adminpanel">
            <VerifiedOutlined /> Panel Admin Toko
          </Link>
        </Menu.Item>
      ) : null}
      <Menu.Item key="cart">
        <Link to="/cart">
          <ShoppingCartOutlined /> Keranjang ({qty})
        </Link>
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item key="logout" onClick={logout}>
        <LogoutOutlined /> Keluar
      </Menu.Item>
    </Menu>
  );

  return (
    <div className="header-inner">
      <Link to="/" className="brand-link">
        <span className="brand-mark">
          <ShoppingFilled />
        </span>
        <span>Pasar Arjawinangun</span>
      </Link>

      <div className="search-wrap">
        <SearchBox />
      </div>

      <div className="appbar">
        <Link to="/cart" className="nav-action-link" aria-label="Keranjang Belanja">
          <Badge
            count={qty}
            overflowCount={99}
            style={{
              backgroundColor: "#ffffff",
              color: "#ee4d2d",
              fontWeight: 700,
              boxShadow: "none",
            }}
          >
            <ShoppingCartOutlined style={{ fontSize: 19, color: "#ffffff" }} />
          </Badge>
        </Link>

        {authState.auth ? (
          <Dropdown overlay={menu} trigger={["click"]}>
            <Button
              type="text"
              className="nav-action-link"
              onClick={(e) => e.preventDefault()}
            >
              <UserOutlined />
              <span>Akun</span>
              <DownOutlined style={{ fontSize: 11 }} />
            </Button>
          </Dropdown>
        ) : (
          <>
            <Link to="/login">
              <Button className="nav-btn-solid">
                <LoginOutlined />
                Masuk
              </Button>
            </Link>
            <Link to="/register">
              <Button className="nav-btn-outline">
                <UserAddOutlined />
                Daftar
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
};
