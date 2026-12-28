import { FC, useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  PageHeader,
  Popconfirm,
  Table,
  Tabs,
  message,
} from "antd";
import {
  CarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  PlusOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth, useProfile } from "../../hooks";
import {
  getProductListRequest,
  getUserProfileRequest,
  updateAuthShop,
} from "../../store/actions/actions";
import { Product } from "../../store/@types";
import { Loading } from "../../components/Loading";
import { useFirebase } from "../../components/FirebaseProvider";
import { SellerProductModal } from "./SellerProductModal";
import { shouldSkipBackendCalls } from "../../config/app";
import { getCustomError } from "../../utils/api-helper";
import { formatRupiah, getFallbackImage } from "../../utils/format";
import { SHOP_TYPES, ShopType } from "../../utils/roles";
import {
  SavedShopResult,
  deleteFirebaseProduct,
  fetchFirebaseDeliveryOrders,
  fetchMyFirebaseProducts,
  fetchMyFirebaseShop,
  getFriendlyFirestoreError,
  isOfflineFirestoreError,
  saveFirebaseShop,
  toggleFirebaseFlashSale,
  toggleFirebaseShopOpen,
} from "../../services/firebaseService";

const ShopTypePicker: FC<{
  value?: string;
  onChange?: (val: ShopType) => void;
}> = ({ value = "UMKM Lokal", onChange }) => (
  <div className="shop-type-grid">
    {SHOP_TYPES.map((type) => {
      const active = value === type;
      return (
        <button
          key={type}
          type="button"
          className={`shop-type-chip ${active ? "active" : ""}`}
          onClick={() => onChange?.(type)}
        >
          {type}
        </button>
      );
    })}
  </div>
);

const { TabPane } = Tabs;

interface SellerOrderRow {
  _id: string;
  buyerName: string;
  shippingCity: string;
  deliveryMethod?: "pickup" | "delivery";
  driverName?: string;
  status?: string;
  isDelivered: boolean;
  sellerItems: Array<{ name: string; qty: number; price: number }>;
  sellerTotal: number;
}

export const SellerCenter: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const { authState } = useAuth();
  const { profileState } = useProfile();
  const firebase = useFirebase();

  const auth = authState.auth;
  const profile = profileState.profile;

  const [shopForm] = Form.useForm();
  const [editShopForm] = Form.useForm();
  const [openingShop, setOpeningShop] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [myShop, setMyShop] = useState<SavedShopResult | null>(null);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalSold: 0,
  });
  const [sellerOrders, setSellerOrders] = useState<SellerOrderRow[]>([]);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editShopOpen, setEditShopOpen] = useState(false);
  const [flashProduct, setFlashProduct] = useState<Product | null>(null);
  const [flashPrice, setFlashPrice] = useState<number>(0);
  const [savingFlash, setSavingFlash] = useState(false);
  const [requestingMall, setRequestingMall] = useState(false);
  const [togglingOpen, setTogglingOpen] = useState(false);

  const hasShop = Boolean(
    myShop?.id ||
      firebase.userProfile?.hasShop ||
      profile?.hasShop ||
      auth?.hasShop
  );
  const shopName =
    myShop?.name ||
    firebase.userProfile?.shopName ||
    profile?.shopName ||
    auth?.shopName ||
    "";
  const shopDescription =
    myShop?.description ||
    firebase.userProfile?.shopDescription ||
    profile?.shopDescription ||
    auth?.shopDescription ||
    "";
  const shopCity =
    myShop?.city ||
    firebase.userProfile?.shopCity ||
    profile?.shopCity ||
    auth?.shopCity ||
    "Arjawinangun, Kab. Cirebon";
  const shopTier = myShop?.tier || profile?.shopTier || auth?.shopTier || "Reguler";
  const shopType = (
    myShop?.shopType ||
    firebase.userProfile?.shopType ||
    profile?.shopType ||
    auth?.shopType ||
    "UMKM Lokal"
  ) as ShopType;

  useEffect(() => {
    if (auth && !shouldSkipBackendCalls() && (!profile || profile._id !== auth._id)) {
      dispatch(getUserProfileRequest());
    }
  }, [auth, profile, dispatch]);

  const loadSellerData = useCallback(async () => {
    if (!auth || !firebase.firebaseUser) return;
    setLoadingData(true);
    try {
      const [shopDoc, prods] = await Promise.all([
        fetchMyFirebaseShop(),
        fetchMyFirebaseProducts(),
      ]);

      if (shopDoc) {
        setMyShop(shopDoc);
        if (
          !auth.hasShop ||
          auth.shopId !== shopDoc.id ||
          auth.shopName !== shopDoc.name ||
          auth.shopType !== shopDoc.shopType
        ) {
          dispatch(
            updateAuthShop({
              role: auth.isAdmin ? "admin" : "seller",
              roles: Array.from(new Set([...(auth.roles || ["buyer"]), "buyer", "seller"])),
              hasShop: true,
              shopId: shopDoc.id,
              shopName: shopDoc.name,
              shopDescription: shopDoc.description,
              shopCity: shopDoc.city,
              shopTier: shopDoc.tier,
              shopType: shopDoc.shopType,
            })
          );
        }
      }

      const safeProds = Array.isArray(prods) ? prods : [];
      setMyProducts(safeProds);
      setStats({
        totalProducts: safeProds.length,
        totalSold: safeProds.reduce((sum, p) => sum + Number(p.soldCount || 0), 0),
      });

      if (shopDoc || hasShop) {
        let rows: SellerOrderRow[] = [];
        if (!shouldSkipBackendCalls()) {
          try {
            const ordRes = await API.fetchSellerOrders();
            if (Array.isArray(ordRes?.data)) {
              rows = ordRes.data;
            }
          } catch {
            rows = [];
          }
        }
        if (rows.length === 0) {
          const fbOrders = await fetchFirebaseDeliveryOrders();
          const currentShopId = shopDoc?.id || auth.shopId || "";
          const currentShopName = (shopDoc?.name || auth.shopName || "").toLowerCase();
          rows = fbOrders
            .filter(
              (o: any) =>
                !currentShopId ||
                o.shopId === currentShopId ||
                (currentShopName &&
                  String(o.shopName || "").toLowerCase() === currentShopName)
            )
            .map((o: any) => ({
              _id: o._id,
              buyerName: o.buyerName || "Pembeli",
              shippingCity: o.shippingCity || "Arjawinangun",
              deliveryMethod: o.deliveryMethod || "delivery",
              driverName: o.driverName || "",
              status: o.status || "menunggu",
              isDelivered: Boolean(o.isDelivered || o.status === "selesai"),
              sellerItems: [],
              sellerTotal: Number(o.itemsPrice || o.totalPrice || 0),
            }));
        }
        setSellerOrders(rows);
      } else {
        setSellerOrders([]);
      }
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        "Gagal memuat data toko."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setLoadingData(false);
    }
  }, [auth, dispatch, firebase.firebaseUser, hasShop]);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData]);

  const handleOpenOrUpdateShop = async (values: any, isEdit = false) => {
    if (!firebase.firebaseUser) {
      message.info("Silakan masuk terlebih dahulu untuk membuka toko.");
      history.push("/login");
      return;
    }
    setOpeningShop(true);
    try {
      const saved = await saveFirebaseShop({
        id: myShop?.id || auth?.shopId,
        name: String(values.shopName || "").trim(),
        description: String(values.shopDescription || "").trim(),
        city: String(values.shopCity || "").trim() || "Arjawinangun, Kab. Cirebon",
        shopType: values.shopType || "UMKM Lokal",
      });

      setMyShop(saved);
      dispatch(
        updateAuthShop({
          role: auth?.isAdmin ? "admin" : "seller",
          roles: Array.from(new Set([...(auth?.roles || ["buyer"]), "buyer", "seller"])),
          hasShop: true,
          shopId: saved.id,
          shopName: saved.name,
          shopDescription: saved.description,
          shopCity: saved.city,
          shopTier: saved.tier,
          shopType: saved.shopType,
        })
      );
      dispatch(getProductListRequest());
      message.success(
        isEdit ? "Informasi toko diperbarui." : "Toko Anda sekarang aktif."
      );
      if (isEdit) {
        setEditShopOpen(false);
      }
      loadSellerData();
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal menyimpan data toko."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setOpeningShop(false);
    }
  };

  const handleToggleShopOpen = async () => {
    if (!firebase.firebaseUser) {
      message.info("Silakan masuk terlebih dahulu.");
      return;
    }
    setTogglingOpen(true);
    try {
      const nextState = await toggleFirebaseShopOpen(
        myShop?.id || auth?.shopId,
        myShop ? !myShop.isOpen : false
      );
      setMyShop((prev) => (prev ? { ...prev, isOpen: nextState } : prev));
      message.success(nextState ? "Toko dibuka." : "Toko ditutup sementara.");
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal mengubah status toko."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setTogglingOpen(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteFirebaseProduct(id);
      message.success("Barang berhasil dihapus.");
      dispatch(getProductListRequest());
      loadSellerData();
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal menghapus barang."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    }
  };

  const handleRequestMall = async () => {
    if (shouldSkipBackendCalls()) {
      message.info(
        "Ajukan verifikasi Toko Mall melalui Kotak Saran untuk ditinjau admin."
      );
      return;
    }
    setRequestingMall(true);
    try {
      const res = await API.requestMallVerificationApi();
      message.success(res?.data?.message || "Pengajuan Toko Mall terkirim.");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setRequestingMall(false);
    }
  };

  const openFlashModal = (record: Product) => {
    const base =
      record.flashSaleActive && record.originalPrice
        ? record.originalPrice
        : record.price;
    const suggested = Math.max(1000, Math.round((base * 0.85) / 100) * 100);
    setFlashProduct(record);
    setFlashPrice(record.flashSaleActive ? record.price : suggested);
  };

  const handleSaveFlashSale = async (active: boolean) => {
    if (!flashProduct?._id) return;
    setSavingFlash(true);
    try {
      await toggleFirebaseFlashSale(
        flashProduct._id,
        active,
        active ? flashPrice : undefined
      );
      message.success(active ? "Flash Sale aktif." : "Flash Sale dimatikan.");
      setFlashProduct(null);
      dispatch(getProductListRequest());
      loadSellerData();
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal memperbarui Flash Sale."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setSavingFlash(false);
    }
  };

  if (!auth) {
    return (
      <div className="page-shell">
        <div className="marketplace-section seller-guest-box">
          <ShopOutlined style={{ fontSize: 42, color: "#e91e63" }} />
          <h2>Buka Toko di Pasar Arjawinangun</h2>
          <p>
            Masuk terlebih dahulu untuk membuat toko gratis dan memajang barang
            jualan Anda ke pembeli lokal.
          </p>
          <div className="seller-guest-actions">
            <Link to="/login">
              <Button className="btn-shopee-solid" size="large">
                Masuk
              </Button>
            </Link>
            <Link to="/register">
              <Button className="btn-shopee-outline" size="large">
                Daftar Akun
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!hasShop) {
    return (
      <div className="page-shell">
        <div className="marketplace-section">
          <PageHeader
            style={{ padding: "0 0 12px" }}
            onBack={() => history.goBack()}
            title="Buka Toko"
            subTitle="Gratis tanpa biaya bulanan"
          />

          <div className="seller-onboard-grid">
            <div className="seller-onboard-info">
              <h2>Siapkan Toko Anda</h2>
              <p>
                Cukup isi nama toko, pilih kategori usaha, dan tentukan lokasi.
                Setelah aktif, Anda bisa langsung menambahkan barang jualan.
              </p>
              <ul className="seller-benefit-list">
                <li>
                  <CheckCircleOutlined />
                  <span>Tambah barang simpel: foto (&lt; 1 MB), nama, kategori, harga, deskripsi</span>
                </li>
                <li>
                  <CheckCircleOutlined />
                  <span>Pembeli bisa pilih Ambil Sendiri atau Dikirim pengantar</span>
                </li>
                <li>
                  <CheckCircleOutlined />
                  <span>Transaksi COD langsung tanpa potongan komisi</span>
                </li>
              </ul>
            </div>

            <Card className="seller-onboard-card" bordered>
              <Form
                form={shopForm}
                layout="vertical"
                initialValues={{
                  shopName: auth.name ? `Toko ${auth.name.split(" ")[0]}` : "",
                  shopCity: "Arjawinangun, Kab. Cirebon",
                  shopType: "UMKM Lokal",
                  shopDescription: "",
                }}
                onFinish={(vals) => handleOpenOrUpdateShop(vals, false)}
              >
                <Form.Item
                  label="Nama Toko"
                  name="shopName"
                  rules={[
                    { required: true, message: "Nama toko wajib diisi" },
                    { min: 3, message: "Minimal 3 karakter" },
                    { max: 60, message: "Maksimal 60 karakter" },
                  ]}
                >
                  <Input
                    prefix={<ShopOutlined />}
                    placeholder="Contoh: Warung Berkah Arjawinangun"
                    size="large"
                  />
                </Form.Item>

                <Form.Item
                  label="Jenis Usaha"
                  name="shopType"
                  rules={[{ required: true, message: "Pilih jenis usaha" }]}
                >
                  <ShopTypePicker />
                </Form.Item>

                <Form.Item
                  label="Lokasi Toko"
                  name="shopCity"
                  rules={[{ required: true, message: "Lokasi toko wajib diisi" }]}
                >
                  <Input
                    prefix={<EnvironmentOutlined />}
                    placeholder="Arjawinangun, Kab. Cirebon"
                  />
                </Form.Item>

                <Form.Item label="Deskripsi Singkat (Opsional)" name="shopDescription">
                  <Input.TextArea
                    rows={3}
                    maxLength={500}
                    placeholder="Contoh: Sedia sembako, kue basah, dan jajanan pasar segar setiap pagi."
                  />
                </Form.Item>

                <Button
                  type="primary"
                  htmlType="submit"
                  size="large"
                  block
                  loading={openingShop}
                  className="btn-shopee-solid"
                >
                  Buka Toko Sekarang
                </Button>
              </Form>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  const productColumns = [
    {
      title: "Barang",
      key: "product",
      render: (record: Product) => {
        const img =
          !record.image || record.image === "/images/file.jpg"
            ? getFallbackImage(record.category)
            : record.image;
        return (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src={img}
              alt={record.name}
              style={{
                width: 48,
                height: 48,
                borderRadius: 6,
                objectFit: "cover",
                border: "1px solid #eeeeee",
                flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontWeight: 600, color: "#222222" }}>
                {record.name}
              </div>
              <div style={{ fontSize: 12, color: "#777777" }}>
                {record.category}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: "Harga",
      key: "price",
      render: (record: Product) => (
        <div>
          {record.flashSaleActive && record.originalPrice && (
            <div style={{ fontSize: 11, color: "#999", textDecoration: "line-through" }}>
              {formatRupiah(record.originalPrice)}
            </div>
          )}
          <span className="tabular-nums" style={{ fontWeight: 700, color: "#e91e63" }}>
            {formatRupiah(record.price)}
          </span>
        </div>
      ),
    },
    {
      title: "Terjual",
      dataIndex: "soldCount",
      render: (sold: number) => (
        <span className="tabular-nums">{sold || 0}</span>
      ),
    },
    {
      title: "Aksi",
      key: "actions",
      render: (record: Product) => (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(Number(record.soldCount || 0) > 100 || record.flashSaleActive) && (
            <Button
              size="small"
              icon={<ThunderboltOutlined />}
              onClick={() => openFlashModal(record)}
            >
              {record.flashSaleActive ? "Flash Aktif" : "Flash Sale"}
            </Button>
          )}
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingProduct(record);
              setProductModalOpen(true);
            }}
          >
            Edit
          </Button>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => history.push(`/product/${record._id}`)}
          >
            Lihat
          </Button>
          <Popconfirm
            title="Hapus barang ini?"
            onConfirm={() => record._id && handleDeleteProduct(record._id)}
            okText="Hapus"
            cancelText="Batal"
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const orderColumns = [
    {
      title: "Pesanan",
      dataIndex: "_id",
      render: (id: string) => (
        <Link to={`/orders/${id}`} style={{ fontWeight: 600, color: "#c2185b" }}>
          #{String(id).slice(-6).toUpperCase()}
        </Link>
      ),
    },
    {
      title: "Pembeli",
      key: "buyer",
      render: (row: SellerOrderRow) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.buyerName}</div>
          <div style={{ fontSize: 12, color: "#777777" }}>{row.shippingCity}</div>
        </div>
      ),
    },
    {
      title: "Pengiriman",
      key: "delivery",
      render: (row: SellerOrderRow) => (
        <div style={{ fontSize: 12.5 }}>
          <div>{row.deliveryMethod === "pickup" ? "Ambil Sendiri" : "Dikirim Pengantar"}</div>
          {row.driverName && (
            <div style={{ color: "#777777" }}>Driver: {row.driverName}</div>
          )}
        </div>
      ),
    },
    {
      title: "Total",
      dataIndex: "sellerTotal",
      render: (val: number) => (
        <strong className="tabular-nums" style={{ color: "#e91e63" }}>
          {formatRupiah(val)}
        </strong>
      ),
    },
    {
      title: "Status",
      key: "status",
      render: (row: SellerOrderRow) => (
        <span style={{ fontWeight: 600, color: row.isDelivered ? "#2e7d32" : "#c2185b" }}>
          {row.isDelivered
            ? "Terkirim"
            : row.status === "diantar"
            ? "Sedang Diantar"
            : "Menunggu"}
        </span>
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="seller-banner-card">
        <div className="seller-banner-main">
          <Avatar
            size={56}
            style={{
              backgroundColor: "#ffffff",
              color: "#c2185b",
              fontSize: 22,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {(shopName || "T").charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <h1 className="seller-banner-title">{shopName}</h1>
            <div className="seller-banner-meta">
              {shopTier} · {shopType} · {shopCity} ·{" "}
              {myShop && !myShop.isOpen ? "Tutup Sementara" : "Buka"}
            </div>
            {shopDescription && (
              <p className="seller-banner-desc">{shopDescription}</p>
            )}
          </div>
        </div>

        <Button
          type="primary"
          size="large"
          className="seller-primary-cta"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingProduct(null);
            setProductModalOpen(true);
          }}
        >
          Tambah Barang
        </Button>
      </div>

      <div className="seller-quick-bar">
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => history.push(`/toko/${myShop?.id || auth.shopId || auth._id}`)}
        >
          Lihat Etalase
        </Button>
        <Button
          size="small"
          icon={<SettingOutlined />}
          onClick={() => {
            editShopForm.setFieldsValue({
              shopName,
              shopCity,
              shopType,
              shopDescription,
            });
            setEditShopOpen(true);
          }}
        >
          Edit Toko
        </Button>
        <Button
          size="small"
          loading={togglingOpen}
          onClick={handleToggleShopOpen}
        >
          {myShop && !myShop.isOpen ? "Buka Toko" : "Tutup Sementara"}
        </Button>
        <Button
          size="small"
          icon={<CarOutlined />}
          onClick={() => history.push("/kurir")}
        >
          Pengantar (Driver)
        </Button>
        {(auth.isAdmin || (auth.roles || []).includes("provider")) && (
          <Button size="small" onClick={() => history.push("/jasa-saya")}>
            Jasa Saya
          </Button>
        )}
        {shopTier !== "Mall" && (
          <Button
            size="small"
            loading={requestingMall}
            onClick={handleRequestMall}
          >
            Ajukan Mall
          </Button>
        )}
        {auth.isAdmin && (
          <Button size="small" onClick={() => history.push("/adminpanel")}>
            Admin
          </Button>
        )}
      </div>

      <div className="seller-kpi-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Barang Aktif</span>
          <strong className="seller-kpi-value">{stats.totalProducts}</strong>
        </div>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Terjual</span>
          <strong className="seller-kpi-value">{stats.totalSold}</strong>
        </div>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Pesanan</span>
          <strong className="seller-kpi-value">{sellerOrders.length}</strong>
        </div>
      </div>

      <div className="marketplace-section">
        <Tabs defaultActiveKey="products">
          <TabPane tab={`Barang (${myProducts.length})`} key="products">
            {loadingData ? (
              <Loading />
            ) : myProducts.length === 0 ? (
              <Empty
                image={<ShoppingOutlined style={{ fontSize: 40, color: "#e91e63" }} />}
                description="Belum ada barang di toko Anda."
              >
                <Button
                  type="primary"
                  className="btn-shopee-solid"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                >
                  Tambah Barang Pertama
                </Button>
              </Empty>
            ) : (
              <Table
                columns={productColumns}
                dataSource={myProducts}
                rowKey={(item) => item._id || item.name}
                scroll={{ x: true }}
                pagination={{ pageSize: 10 }}
              />
            )}
          </TabPane>

          <TabPane tab={`Pesanan (${sellerOrders.length})`} key="orders">
            {loadingData ? (
              <Loading />
            ) : sellerOrders.length === 0 ? (
              <Empty description="Belum ada pesanan masuk." />
            ) : (
              <Table
                columns={orderColumns}
                dataSource={sellerOrders}
                rowKey={(row) => row._id}
                scroll={{ x: true }}
                pagination={{ pageSize: 10 }}
              />
            )}
          </TabPane>
        </Tabs>
      </div>

      <SellerProductModal
        visible={productModalOpen}
        editingProduct={editingProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={() => {
          dispatch(getProductListRequest());
          loadSellerData();
        }}
      />

      <Modal
        title="Edit Informasi Toko"
        visible={editShopOpen}
        onCancel={() => setEditShopOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={editShopForm}
          layout="vertical"
          onFinish={(vals) => handleOpenOrUpdateShop(vals, true)}
        >
          <Form.Item
            label="Nama Toko"
            name="shopName"
            rules={[
              { required: true, message: "Nama toko wajib diisi" },
              { min: 3, message: "Minimal 3 karakter" },
            ]}
          >
            <Input prefix={<ShopOutlined />} />
          </Form.Item>
          <Form.Item
            label="Jenis Usaha"
            name="shopType"
            rules={[{ required: true, message: "Pilih jenis usaha" }]}
          >
            <ShopTypePicker />
          </Form.Item>
          <Form.Item
            label="Lokasi Toko"
            name="shopCity"
            rules={[{ required: true, message: "Lokasi wajib diisi" }]}
          >
            <Input prefix={<EnvironmentOutlined />} />
          </Form.Item>
          <Form.Item label="Deskripsi Toko" name="shopDescription">
            <Input.TextArea rows={3} maxLength={500} />
          </Form.Item>
          <div className="modal-footer-actions">
            <Button onClick={() => setEditShopOpen(false)}>Batal</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={openingShop}
              className="btn-shopee-solid"
            >
              Simpan
            </Button>
          </div>
        </Form>
      </Modal>

      <Modal
        title={flashProduct ? `Flash Sale: ${flashProduct.name}` : "Flash Sale"}
        visible={Boolean(flashProduct)}
        onCancel={() => setFlashProduct(null)}
        footer={null}
      >
        {flashProduct && (() => {
          const basePrice =
            flashProduct.flashSaleActive && flashProduct.originalPrice
              ? flashProduct.originalPrice
              : flashProduct.price;
          const pct =
            flashPrice > 0 && flashPrice < basePrice
              ? Math.round(((basePrice - flashPrice) / basePrice) * 100)
              : 0;
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Alert
                type="info"
                showIcon
                style={{ background: "#fff0f5", borderColor: "#f8bbd0" }}
                message={`Harga normal: ${formatRupiah(basePrice)}`}
                description="Masukkan harga Flash Sale yang lebih rendah dari harga normal."
              />
              <InputNumber
                min={500}
                max={Math.max(500, basePrice - 100)}
                step={1000}
                value={flashPrice}
                onChange={(v) => setFlashPrice(Number(v || 0))}
                style={{ width: "100%" }}
              />
              {pct > 0 && (
                <div style={{ color: "#2e7d32", fontWeight: 600, fontSize: 13 }}>
                  Diskon -{pct}% (Hemat {formatRupiah(basePrice - flashPrice)})
                </div>
              )}
              <div className="modal-footer-actions">
                {flashProduct.flashSaleActive && (
                  <Button
                    danger
                    loading={savingFlash}
                    onClick={() => handleSaveFlashSale(false)}
                  >
                    Matikan
                  </Button>
                )}
                <Button onClick={() => setFlashProduct(null)}>Batal</Button>
                <Button
                  type="primary"
                  loading={savingFlash}
                  disabled={flashPrice <= 0 || flashPrice >= basePrice}
                  className="btn-shopee-solid"
                  onClick={() => handleSaveFlashSale(true)}
                >
                  Simpan
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
