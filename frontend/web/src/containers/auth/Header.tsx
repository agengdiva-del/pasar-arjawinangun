// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";

// UI Library
import { Badge, Button, Dropdown, Menu, Modal, Tag, message } from "antd";
import {
  ShoppingCartOutlined,
  SolutionOutlined,
  LoginOutlined,
  LogoutOutlined,
  UserAddOutlined,
  UserOutlined,
  DownOutlined,
  VerifiedOutlined,
  MessageOutlined,
  BellOutlined,
  ShopOutlined,
  CompassOutlined,
  CarOutlined,
  CommentOutlined,
  ShareAltOutlined,
  ThunderboltOutlined,
  DatabaseOutlined,
} from "@ant-design/icons";
import { shareAppToFriends } from "../../utils/share";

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
import * as API from "../../services/api";

// Custom Hooks
import { useAuth, useCart } from "../../hooks";

export const Header: FC = () => {
  const dispatch = useDispatch();

  const { authState } = useAuth();
  const { cartState } = useCart();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [ecoStatus, setEcoStatus] = useState<any>(null);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const qty = Array.isArray(cartState.cartList)
    ? cartState.cartList.reduce((acc, item) => acc + item.qty, 0)
    : 0;

  useEffect(() => {
    API.fetchEcosystemStatus()
      .then((res: any) => setEcoStatus(res?.data || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!authState.auth) {
      setUnreadNotifs(0);
      return;
    }
    API.fetchNotifications()
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setUnreadNotifs(list.filter((n: any) => !n.isRead).length);
      })
      .catch(() => {});
  }, [authState.auth]);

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

  const roles: string[] = Array.isArray(authState.auth?.roles)
    ? authState.auth!.roles!
    : [];
  const isCourier = authState.auth?.isAdmin || roles.includes("courier");
  const isProvider = authState.auth?.isAdmin || roles.includes("provider");

  const menu = (
    <Menu>
      <Menu.Item key="profile">
        <Link to="/profile">
          <SolutionOutlined /> Profil, Wishlist &amp; Pesanan
        </Link>
      </Menu.Item>
      <Menu.Item key="explore">
        <Link to="/jelajah">
          <CompassOutlined /> Jelajah 14 Kategori &amp; Jasa
        </Link>
      </Menu.Item>
      <Menu.Item key="messages">
        <Link to="/pesan">
          <MessageOutlined /> Chat &amp; Notifikasi ({unreadNotifs})
        </Link>
      </Menu.Item>
      <Menu.Item key="seller">
        <Link to="/toko-saya">
          <ShopOutlined />{" "}
          {authState.auth?.hasShop ? "Toko Saya (Jual Barang)" : "Buka Toko Gratis"}
        </Link>
      </Menu.Item>
      {isCourier && (
        <Menu.Item key="courier">
          <Link to="/kurir">
            <CarOutlined /> Dashboard Kurir Lokal
          </Link>
        </Menu.Item>
      )}
      {isProvider && (
        <Menu.Item key="provider">
          <Link to="/jasa-saya">
            <ThunderboltOutlined /> Dashboard Penyedia Jasa
          </Link>
        </Menu.Item>
      )}
      {authState.auth?.isAdmin ? (
        <Menu.Item key="admin">
          <Link to="/adminpanel">
            <VerifiedOutlined /> Panel Admin Pasar
          </Link>
        </Menu.Item>
      ) : null}
      <Menu.Item key="cart">
        <Link to="/cart">
          <ShoppingCartOutlined /> Keranjang ({qty})
        </Link>
      </Menu.Item>
      <Menu.Item key="saran">
        <Link to="/kotak-saran">
          <CommentOutlined /> Kotak Saran &amp; Laporan
        </Link>
      </Menu.Item>
      <Menu.Item key="share" onClick={shareAppToFriends}>
        <ShareAltOutlined /> Bagikan Aplikasi ke Teman
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item key="logout" onClick={logout}>
        <LogoutOutlined /> Keluar
      </Menu.Item>
    </Menu>
  );

  const isSupabaseLive = ecoStatus?.mode === "supabase";

  return (
    <div className="header-inner">
      <Link to="/" className="brand-link">
        <span className="brand-mark">
          <img src="/icons/icon-192.png" alt="Pasar Arjawinangun" />
        </span>
        <span className="brand-text">Pasar Arjawinangun</span>
      </Link>

      <div className="search-wrap">
        <SearchBox />
      </div>

      <div className="appbar">
        <button
          type="button"
          className="nav-status-btn desktop-only-auth"
          onClick={() => setStatusModalOpen(true)}
          title="Status Koneksi Supabase"
        >
          <DatabaseOutlined />
          <span>{isSupabaseLive ? "Supabase" : "Demo Lokal"}</span>
        </button>

        <Link to="/jelajah" className="nav-action-link desktop-only-auth">
          <CompassOutlined />
          <span>Jelajah</span>
        </Link>

        <Link to="/cart" className="nav-icon-btn" aria-label="Keranjang Belanja">
          <Badge
            count={qty}
            overflowCount={99}
            size="small"
            style={{
              backgroundColor: "#ffffff",
              color: "#e91e63",
              fontWeight: 700,
              boxShadow: "0 0 0 1px #e91e63",
            }}
          >
            <ShoppingCartOutlined style={{ fontSize: 20, color: "#ffffff" }} />
          </Badge>
        </Link>

        <Link to="/pesan" className="nav-icon-btn" aria-label="Chat dan Nego">
          <MessageOutlined style={{ fontSize: 19, color: "#ffffff" }} />
        </Link>

        <Link
          to="/pesan?tab=notifikasi"
          className="nav-icon-btn"
          aria-label="Notifikasi"
        >
          <Badge
            count={unreadNotifs}
            overflowCount={99}
            size="small"
            style={{
              backgroundColor: "#ffffff",
              color: "#e91e63",
              fontWeight: 700,
              boxShadow: "0 0 0 1px #e91e63",
            }}
          >
            <BellOutlined style={{ fontSize: 19, color: "#ffffff" }} />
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
              <span className="nav-account-label">
                {authState.auth.name ? authState.auth.name.split(" ")[0] : "Akun"}
              </span>
              <DownOutlined
                className="nav-account-chevron"
                style={{ fontSize: 11 }}
              />
            </Button>
          </Dropdown>
        ) : (
          <>
            <Link to="/login" className="desktop-only-auth">
              <Button className="nav-btn-solid">
                <LoginOutlined />
                Masuk
              </Button>
            </Link>
            <Link to="/register" className="desktop-only-auth">
              <Button className="nav-btn-outline">
                <UserAddOutlined />
                Daftar
              </Button>
            </Link>
          </>
        )}
      </div>

      <Modal
        title="Status Koneksi Backend & Supabase"
        visible={statusModalOpen}
        onCancel={() => setStatusModalOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setStatusModalOpen(false)}>
            Tutup
          </Button>,
        ]}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div>
            Mode Aktif:{" "}
            <Tag color={isSupabaseLive ? "green" : "magenta"}>
              {isSupabaseLive ? "Tersambung ke Supabase" : "Mode Demo Lokal (Fallback Aman)"}
            </Tag>
          </div>
          {ecoStatus?.supabase?.tableError && (
            <div style={{ fontSize: 12.5, color: "#c2185b", lineHeight: 1.5 }}>
              Kode diagnostik: <strong>{ecoStatus.supabase.tableError}</strong>
              {ecoStatus?.supabase?.hint ? (
                <> — {ecoStatus.supabase.hint}</>
              ) : (
                <>
                  {" "}
                  (periksa <code>SUPABASE_SERVICE_ROLE_KEY</code> atau jalankan
                  migrasi SQL di Supabase SQL Editor).
                </>
              )}
            </div>
          )}
          <div style={{ fontSize: 13, color: "#444" }}>
            Data ekosistem aktif:{" "}
            <strong>{ecoStatus?.stats?.categories ?? 14}</strong> kategori ·{" "}
            <strong>{ecoStatus?.stats?.shops ?? 30}</strong> toko ·{" "}
            <strong>{ecoStatus?.stats?.products ?? 100}</strong> produk ·{" "}
            <strong>{ecoStatus?.stats?.services ?? 10}</strong> jasa ·{" "}
            <strong>{ecoStatus?.stats?.couriers ?? 5}</strong> kurir.
          </div>
          <div
            style={{
              background: "#fff0f5",
              border: "1px solid #f8bbd0",
              borderRadius: 6,
              padding: 12,
              fontSize: 12.5,
            }}
          >
            <strong>Panduan Konfigurasi & Migrasi Supabase:</strong>
            <ol style={{ paddingLeft: 18, margin: "6px 0 0", lineHeight: 1.6 }}>
              <li>
                Atur di Environment Variables / Secrets:{" "}
                <code>SUPABASE_URL</code>, <code>SUPABASE_PUBLISHABLE_KEY</code>,{" "}
                <code>SUPABASE_SERVICE_ROLE_KEY</code> (opsional:{" "}
                <code>DATABASE_URL</code> untuk migrasi otomatis).
              </li>
              <li>
                Jalankan{" "}
                <code>supabase/migrations/001_init_pasar_arjawinangun.sql</code>
              </li>
              <li>
                Jalankan{" "}
                <code>supabase/migrations/002_pasar_arjawinangun_ecosystem.sql</code>
              </li>
              <li>Restart server setelah memperbarui environment variables.</li>
            </ol>
          </div>
        </div>
      </Modal>
    </div>
  );
};
