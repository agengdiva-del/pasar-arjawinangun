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
import { useFirebase } from "../../components/FirebaseProvider";
import { syncSampleCatalogToFirebase } from "../../services/firebaseService";
import { GoogleOutlined } from "@ant-design/icons";

export const Header: FC = () => {
  const dispatch = useDispatch();

  const { authState } = useAuth();
  const { cartState } = useCart();
  const firebase = useFirebase();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [ecoStatus, setEcoStatus] = useState<any>(null);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [syncingFirebase, setSyncingFirebase] = useState(false);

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
    if (firebase.firebaseUser) {
      firebase.signOutFirebase().catch(() => undefined);
    } else {
      dispatch(logoutUser());
      dispatch(clearUserProfile());
    }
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

  const isFirebaseLive =
    firebase.configured && firebase.connectionState === "connected";

  const handleGoogleLogin = async () => {
    try {
      const user = await firebase.signInWithGoogle();
      if (user) {
        message.success(`Terhubung ke Firebase sebagai ${user.displayName || user.email}`);
      }
    } catch (err: any) {
      message.error(err?.message || "Gagal masuk dengan Google Firebase.");
    }
  };

  const handleSyncSample = async () => {
    setSyncingFirebase(true);
    try {
      const res = await syncSampleCatalogToFirebase();
      message.success(`${res.syncedDocs} data contoh berhasil disinkronkan ke Firestore.`);
    } catch (err: any) {
      message.error(err?.message || "Gagal sinkronisasi ke Firestore.");
    } finally {
      setSyncingFirebase(false);
    }
  };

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
          title="Status Koneksi Firebase"
        >
          <DatabaseOutlined />
          <span>{isFirebaseLive ? "Firebase" : "Demo Lokal"}</span>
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
            {firebase.configured && (
              <Button
                className="nav-btn-solid desktop-only-auth"
                onClick={handleGoogleLogin}
              >
                <GoogleOutlined />
                Google
              </Button>
            )}
            <Link to="/login" className="desktop-only-auth">
              <Button className={firebase.configured ? "nav-btn-outline" : "nav-btn-solid"}>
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
        title="Status Koneksi Firebase Firestore & Auth"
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
            <Tag color={isFirebaseLive ? "green" : "magenta"}>
              {isFirebaseLive
                ? "Tersambung ke Firebase Auth & Firestore"
                : "Mode Demo Lokal (Fallback Aman)"}
            </Tag>
          </div>
          {firebase.userProfile && (
            <div style={{ fontSize: 12.5, color: "#444" }}>
              Peran Firestore aktif:{" "}
              {firebase.userProfile.roles.map((r) => (
                <Tag key={r} color={r === "admin" ? "red" : "blue"}>
                  {r}
                </Tag>
              ))}
            </div>
          )}
          {firebase.configured && (
            <div style={{ fontSize: 12.5, color: "#444", lineHeight: 1.6 }}>
              Project: <strong>{firebase.projectId}</strong> · Sumber:{" "}
              <strong>
                {firebase.configSource === "env"
                  ? "frontend/web/.env"
                  : "firebase-applet-config.json"}
              </strong>
              <br />
              Akun Firebase:{" "}
              <strong>
                {firebase.firebaseUser
                  ? firebase.firebaseUser.email || firebase.firebaseUser.displayName
                  : "Belum terhubung"}
              </strong>
            </div>
          )}
          {firebase.configured && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {firebase.firebaseUser ? (
                <>
                  <Button
                    type="primary"
                    loading={syncingFirebase}
                    onClick={handleSyncSample}
                  >
                    Sinkronkan Contoh ke Firestore
                  </Button>
                  <Button onClick={() => firebase.signOutFirebase()}>
                    Keluar Google Firebase
                  </Button>
                </>
              ) : (
                <Button type="primary" onClick={handleGoogleLogin}>
                  Masuk dengan Google (Firebase Auth)
                </Button>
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
            <strong>Konfigurasi Firebase Frontend (Opsional via .env):</strong>
            <ol style={{ paddingLeft: 18, margin: "6px 0 0", lineHeight: 1.6 }}>
              <li>
                Atur di <code>frontend/web/.env</code>:{" "}
                <code>REACT_APP_FIREBASE_API_KEY</code>,{" "}
                <code>REACT_APP_FIREBASE_PROJECT_ID</code>,{" "}
                <code>REACT_APP_FIREBASE_APP_ID</code>, dan{" "}
                <code>REACT_APP_FIREBASE_DATABASE_ID</code>.
              </li>
              <li>
                Untuk build APK/Capacitor, kosongkan atau isi{" "}
                <code>REACT_APP_PRODUCTION_API_ENDPOINT</code> dengan URL HTTPS
                backend (tanpa <code>localhost</code>). Tanpa URL backend, APK
                langsung memakai Firebase Auth &amp; Firestore.
              </li>
              <li>
                Koleksi Firestore mencakup: <code>products</code>,{" "}
                <code>shops</code>, <code>services</code>,{" "}
                <code>deliveries</code> (6 tahap), <code>feedbacks</code>,{" "}
                <code>orders</code>, <code>loyalty</code>, dan <code>users</code>.
              </li>
            </ol>
          </div>
        </div>
      </Modal>
    </div>
  );
};
