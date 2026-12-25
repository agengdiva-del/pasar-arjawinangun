// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory, useLocation } from "react-router-dom";

// UI Library
import {
  Avatar,
  Button,
  Card,
  Empty,
  Form,
  Input,
  List,
  PageHeader,
  Table,
  Tabs,
  Tag,
  message,
} from "antd";
import {
  CarOutlined,
  CommentOutlined,
  DeleteOutlined,
  HeartOutlined,
  LockOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
  ShareAltOutlined,
  ShopOutlined,
  StarOutlined,
  ThunderboltOutlined,
  UserOutlined,
  UserSwitchOutlined,
  VerifiedOutlined,
} from "@ant-design/icons";
import { shareAppToFriends } from "../../utils/share";

// Redux
import {
  clearUserError,
  getUserProfileRequest,
  ordersListRequest,
  updateUserProfileRequest,
} from "../../store/actions/actions";

// Custom Components
import { Loading } from "../../components/Loading";
import { CardItem } from "../../components/CardItem";
import { formatRupiah } from "../../utils/format";
import {
  fetchFavorites,
  toggleFavoriteApi,
} from "../../services/api";
import {
  claimFirebaseDailyCheckIn,
  fetchFirebaseLoyalty,
  fetchMyFirebaseOrders,
  getFriendlyFirestoreError,
  isOfflineFirestoreError,
  updateFirebaseUserProfileDoc,
} from "../../services/firebaseService";

// Custom Hooks
import { useAuth, useOrder, useProfile } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import { shouldSkipBackendCalls } from "../../config/app";
import { Product } from "../../store/@types";
import { getRoleLabel, getShopTypeColor } from "../../utils/roles";

const { TabPane } = Tabs;

type validationStatus = "success" | "error" | "validating";
type submitProps = {
  name?: string;
  email?: string;
  password?: string;
  password2?: string;
};

export const Profile: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const location = useLocation();

  const initialTab =
    new URLSearchParams(location.search).get("tab") || "profil";

  const [validationStatus, setValidationStatus] =
    useState<validationStatus>("success");
  const [feedback, setFeedback] = useState(false);
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [firestoreOrders, setFirestoreOrders] = useState<any[]>([]);

  const { authState } = useAuth();
  const { profileState } = useProfile();
  const { orderState } = useOrder();
  const firebase = useFirebase();

  const { auth } = authState;
  const { profile, isLoading, errors } = profileState;
  const { orders } = orderState;

  const isFirebaseSession = Boolean(
    auth &&
      (auth.verificationMethod === "google-firebase" ||
        auth.verificationMethod === "email-firebase")
  );
  const fallbackProfile =
    auth && (isFirebaseSession || shouldSkipBackendCalls() || errors.results)
      ? {
          _id: auth._id,
          name: firebase.userProfile?.name || auth.name,
          email: firebase.userProfile?.email || auth.email,
          phone: firebase.userProfile?.phone || auth.phone,
          role: firebase.userProfile?.role || auth.role || "buyer",
          roles: firebase.userProfile?.roles || auth.roles || ["buyer"],
          isAdmin: Boolean(firebase.userProfile?.isAdmin ?? auth.isAdmin),
          hasShop: Boolean(firebase.userProfile?.hasShop ?? auth.hasShop),
          shopName: firebase.userProfile?.shopName || auth.shopName || "",
          shopType: firebase.userProfile?.shopType || auth.shopType,
          isVerified: Boolean(auth.isVerified),
          verificationMethod: auth.verificationMethod,
        }
      : null;
  const activeProfile: any = profile?.name ? profile : fallbackProfile;

  useEffect(() => {
    if (errors.results) {
      const isSoftFallback =
        shouldSkipBackendCalls() ||
        isFirebaseSession ||
        Boolean((errors.results as any)?.isBackendUnavailable);
      if (!isSoftFallback) {
        message.error(errors.results.message);
      }
      dispatch(clearUserError());
      setValidationStatus(isSoftFallback ? "success" : "error");
      setFeedback(!isSoftFallback);
    }
  }, [dispatch, errors.results, isFirebaseSession]);

  useEffect(() => {
    if (!auth) {
      history.push("/login");
    } else if (!shouldSkipBackendCalls() && (!profile || profile._id !== auth._id)) {
      dispatch(getUserProfileRequest());
    }
  }, [history, auth, dispatch, profile]);

  useEffect(() => {
    if (isLoading) {
      setValidationStatus("validating");
      setFeedback(true);
    } else {
      setValidationStatus("success");
      setFeedback(true);
      const timer = setTimeout(() => {
        setFeedback(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  useEffect(() => {
    if (auth) {
      if (!shouldSkipBackendCalls()) {
        dispatch(ordersListRequest());
        fetchFavorites()
          .then((res: any) =>
            setFavorites(Array.isArray(res?.data?.products) ? res.data.products : [])
          )
          .catch(() => {});
      }
      if (firebase.firebaseUser) {
        fetchMyFirebaseOrders()
          .then((list) => setFirestoreOrders(list))
          .catch(() => setFirestoreOrders([]));
        fetchFirebaseLoyalty()
          .then((res) => setWallet(res))
          .catch(() => setWallet({ coins: 0, lastCheckInDate: null, transactions: [] }));
      }
    }
  }, [auth, dispatch, firebase.firebaseUser]);

  const handleToggleFavorite = async (productId: string) => {
    if (shouldSkipBackendCalls()) {
      message.info("Fitur wishlist sinkron server tidak aktif pada mode APK standalone.");
      return;
    }
    try {
      await toggleFavoriteApi(productId);
      setFavorites((prev) => prev.filter((p) => p._id !== productId));
      message.success("Dihapus dari wishlist.");
    } catch {
      message.error("Gagal memperbarui wishlist.");
    }
  };

  const handleCheckIn = async () => {
    if (!firebase.firebaseUser) {
      message.info("Silakan masuk dengan akun Firebase terlebih dahulu.");
      return;
    }
    try {
      const res = await claimFirebaseDailyCheckIn();
      const today = new Date().toISOString().slice(0, 10);
      setWallet({
        coins: res.coins,
        lastCheckInDate: today,
        transactions: [
          { label: `Check-in Harian (${today})`, coinsDelta: 10 },
        ],
      });
      if (res.alreadyClaimed) {
        message.info("Anda sudah melakukan check-in hari ini.");
      } else {
        message.success("Check-in berhasil! +10 Poin Saya ditambahkan.");
      }
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal melakukan check-in harian."
      );
      if (isOfflineFirestoreError(err)) {
        message.info(msg);
      } else {
        message.error(msg);
      }
    }
  };

  const onFinish = async ({ name, email, password, password2 }: submitProps) => {
    if (password !== password2) {
      message.error("Kata sandi tidak cocok!");
      return;
    }
    if (shouldSkipBackendCalls() || isFirebaseSession) {
      try {
        await updateFirebaseUserProfileDoc({ name });
        if (password) {
          message.info(
            "Nama profil diperbarui di Firestore. Untuk ubah kata sandi Firebase, gunakan fitur Lupa Kata Sandi email."
          );
        } else {
          message.success("Profil berhasil diperbarui di Firestore!");
        }
      } catch (err: any) {
        const msg = getFriendlyFirestoreError(
          err,
          err?.message || "Gagal memperbarui profil."
        );
        if (isOfflineFirestoreError(err)) {
          message.info(msg);
        } else {
          message.error(msg);
        }
      }
      return;
    }
    dispatch(updateUserProfileRequest({ name, email, password }));
    message.success("Profil diperbarui");
  };

  const displayOrders =
    firestoreOrders.length > 0 || shouldSkipBackendCalls()
      ? firestoreOrders
      : Array.isArray(orders)
      ? orders
      : [];

  const columns = [
    {
      title: "ID Pesanan",
      dataIndex: "_id",
      render: (id: string) => `#${id.slice(-6).toUpperCase()}`,
    },
    {
      title: "Sistem Transaksi",
      dataIndex: "isDelivered",
      render: (isDelivered: boolean) =>
        isDelivered ? (
          <Tag color="green">COD Selesai</Tag>
        ) : (
          <Tag color="magenta">COD Langsung</Tag>
        ),
    },
    {
      title: "Pengiriman",
      dataIndex: "isDelivered",
      key: "delivery",
      render: (isDelivered: boolean) =>
        isDelivered ? (
          <Tag color="green">Terkirim</Tag>
        ) : (
          <Tag color="blue">Diproses</Tag>
        ),
    },
    {
      title: "Jumlah",
      dataIndex: "totalItems",
      render: (n: number) => `${n} barang`,
    },
    {
      title: "Total",
      dataIndex: "totalPrice",
      render: (val: number) => (
        <span className="tabular-nums" style={{ fontWeight: 700, color: "#e91e63" }}>
          {formatRupiah(val)}
        </span>
      ),
    },
    {
      title: "Detail",
      render: ({ _id }: any) => (
        <Button onClick={() => history.push(`/orders/${_id}`)}>Lihat Detail</Button>
      ),
    },
  ];

  const roles: string[] = Array.isArray(auth?.roles) ? auth!.roles! : [];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        {errors.results && !activeProfile ? (
          <div className="empty">
            <Empty description="Gagal memuat profil" />
          </div>
        ) : activeProfile?.name ? (
          <>
            <PageHeader
              style={{ padding: "0 0 12px" }}
              onBack={() => history.goBack()}
              title="Akun Saya"
              subTitle="Pasar Arjawinangun"
              tags={[
                <Tag key="primary-role" color="magenta">
                  {getRoleLabel(activeProfile.role || auth?.role)}
                </Tag>,
                ...(activeProfile.isVerified
                  ? [
                      <Tag key="verified" color="green">
                        <SafetyCertificateOutlined /> Terverifikasi{" "}
                        {activeProfile.verificationMethod
                          ? `(${String(activeProfile.verificationMethod).toUpperCase()})`
                          : ""}
                      </Tag>,
                    ]
                  : []),
                ...(activeProfile.hasShop && activeProfile.shopType
                  ? [
                      <Tag key="shop-type" color={getShopTypeColor(activeProfile.shopType)}>
                        {activeProfile.shopType}
                      </Tag>,
                    ]
                  : []),
              ]}
            />

            <Card
              style={{
                marginBottom: 16,
                borderColor: "#f8bbd0",
                background: "#fff0f5",
              }}
              bodyStyle={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <ShopOutlined style={{ fontSize: 28, color: "#e91e63" }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "#222" }}>
                    {activeProfile.hasShop
                      ? activeProfile.shopName || "Toko Saya"
                      : `Peran Utama: ${getRoleLabel(activeProfile.role || auth?.role)}`}
                  </div>
                  <div style={{ fontSize: 12.5, color: "#666" }}>
                    {activeProfile.phone ? `No. HP: ${activeProfile.phone} · ` : ""}
                    Transaksi COD langsung — aplikasi tidak menyimpan saldo pembayaran.
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link to="/toko-saya">
                  <Button type="primary" className="btn-shopee-solid">
                    <ShopOutlined /> {activeProfile.hasShop ? "Toko Saya" : "Buka Toko"}
                  </Button>
                </Link>
                {(auth?.isAdmin || roles.includes("courier")) && (
                  <Link to="/kurir">
                    <Button>
                      <CarOutlined /> Dashboard Kurir
                    </Button>
                  </Link>
                )}
                {(auth?.isAdmin || roles.includes("provider")) && (
                  <Link to="/jasa-saya">
                    <Button>
                      <ThunderboltOutlined /> Dashboard Jasa
                    </Button>
                  </Link>
                )}
                {auth?.isAdmin && (
                  <Link to="/adminpanel">
                    <Button>
                      <VerifiedOutlined /> Panel Admin
                    </Button>
                  </Link>
                )}
                <Link to="/kotak-saran">
                  <Button>
                    <CommentOutlined /> Kotak Saran
                  </Button>
                </Link>
                <Button onClick={shareAppToFriends}>
                  <ShareAltOutlined /> Bagikan
                </Button>
                <Link to="/hapus-akun">
                  <Button danger>
                    <DeleteOutlined /> Hapus Akun
                  </Button>
                </Link>
              </div>
            </Card>

            <Tabs defaultActiveKey={initialTab}>
              <TabPane tab="Profil & Pesanan" key="profil">
                <Form
                  className="profile"
                  name="profile_form"
                  initialValues={{
                    name: activeProfile.name,
                    email: activeProfile.email,
                  }}
                  onFinish={onFinish}
                >
                  <div style={{ textAlign: "center", marginBottom: 16 }}>
                    <Avatar
                      style={{ backgroundColor: "#e91e63", fontSize: 26 }}
                      size={70}
                    >
                      {activeProfile.name.charAt(0).toUpperCase()}
                    </Avatar>
                  </div>
                  <Form.Item
                    name="name"
                    hasFeedback={feedback}
                    validateStatus={validationStatus as any}
                  >
                    <Input prefix={<UserOutlined />} placeholder="Nama Lengkap" />
                  </Form.Item>
                  <Form.Item
                    name="email"
                    hasFeedback={feedback}
                    validateStatus={validationStatus as any}
                  >
                    <Input prefix={<MailOutlined />} placeholder="Email" />
                  </Form.Item>
                  <Form.Item name="password">
                    <Input.Password
                      prefix={<LockOutlined />}
                      placeholder="Kata Sandi Baru (opsional)"
                    />
                  </Form.Item>
                  <Form.Item name="password2">
                    <Input.Password
                      prefix={<LockOutlined />}
                      placeholder="Konfirmasi Kata Sandi Baru"
                    />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" block size="large">
                      <UserSwitchOutlined /> Simpan Perubahan Profil
                    </Button>
                  </Form.Item>
                </Form>

                <Card title="Riwayat Pesanan Saya" bordered style={{ marginTop: 18 }}>
                  {Array.isArray(displayOrders) && displayOrders.length > 0 ? (
                    <Table
                      columns={columns}
                      dataSource={displayOrders}
                      rowKey={(order) => order._id}
                      scroll={{ x: true }}
                    />
                  ) : (
                    <Empty description="Belum ada pesanan" />
                  )}
                </Card>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <HeartOutlined /> Wishlist ({favorites.length})
                  </span>
                }
                key="wishlist"
              >
                {favorites.length === 0 ? (
                  <Empty description="Belum ada produk favorit di wishlist." />
                ) : (
                  <div className="product-grid">
                    {favorites.map((p) => (
                      <CardItem
                        key={p._id}
                        product={p}
                        isFavorite
                        onToggleFavorite={handleToggleFavorite}
                      />
                    ))}
                  </div>
                )}
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <StarOutlined /> Poin Saya (COD)
                  </span>
                }
                key="wallet"
              >
                <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
                  <div className="seller-kpi-card">
                    <span className="seller-kpi-label">Nilai Tukar Poin (COD)</span>
                    <strong className="seller-kpi-value">
                      {formatRupiah((wallet?.coins ?? 0) * 100)}
                    </strong>
                  </div>
                  <div className="seller-kpi-card">
                    <span className="seller-kpi-label">Poin Tersedia (1 = Rp 100)</span>
                    <strong className="seller-kpi-value">
                      <StarOutlined style={{ color: "#e5a013" }} />{" "}
                      {wallet?.coins ?? 0}
                    </strong>
                  </div>
                  <div
                    className="seller-kpi-card"
                    style={{ justifyContent: "center", alignItems: "center" }}
                  >
                    <Button
                      type="primary"
                      className="btn-shopee-solid"
                      onClick={handleCheckIn}
                    >
                      Check-in Harian (+10 Poin)
                    </Button>
                  </div>
                </div>
                <Card title="Riwayat Poin Saya" size="small">
                  <List
                    dataSource={wallet?.transactions || []}
                    renderItem={(t: any) => (
                      <List.Item>
                        <span>{t.label}</span>
                        <Tag color={t.coinsDelta >= 0 ? "green" : "red"}>
                          {t.coinsDelta >= 0 ? `+${t.coinsDelta}` : t.coinsDelta} Koin
                        </Tag>
                      </List.Item>
                    )}
                  />
                </Card>
              </TabPane>
            </Tabs>
          </>
        ) : (
          <Loading />
        )}
      </div>
    </div>
  );
};
