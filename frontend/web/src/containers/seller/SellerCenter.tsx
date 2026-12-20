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
  Tag,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  CoffeeOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  LaptopOutlined,
  PlusOutlined,
  RocketOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingOutlined,
  SkinOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { JastipIcon } from "../../components/JastipIcon";
import * as API from "../../services/api";
import { useAuth, useProfile } from "../../hooks";
import {
  getProductListRequest,
  getUserProfileRequest,
  updateAuthShop,
} from "../../store/actions/actions";
import { Product } from "../../store/@types";
import { Loading } from "../../components/Loading";
import { SellerProductModal } from "./SellerProductModal";
import { getCustomError } from "../../utils/api-helper";
import { formatRupiah, getFallbackImage } from "../../utils/format";

const { TabPane } = Tabs;

const SHOP_TYPE_OPTIONS = [
  { value: "UMKM Lokal", label: "UMKM Lokal", desc: "Sembako, sayur, kriya & umum", icon: <ShopOutlined /> },
  { value: "Elektronik", label: "Elektronik", desc: "HP, audio, aksesori & servis", icon: <LaptopOutlined /> },
  { value: "Kuliner", label: "Kuliner", desc: "Makanan khas, minuman & jajanan", icon: <CoffeeOutlined /> },
  { value: "Fashion", label: "Fashion", desc: "Batik, busana, sepatu & tas", icon: <SkinOutlined /> },
  { value: "Jastip", label: "Jastip", desc: "Jasa titip belanja los pasar", icon: <JastipIcon size={18} /> },
];

const ShopTypePicker: FC<{ value?: string; onChange?: (val: string) => void }> = ({
  value = "UMKM Lokal",
  onChange,
}) => (
  <div className="shop-type-grid" role="radiogroup" aria-label="Jenis Toko">
    {SHOP_TYPE_OPTIONS.map((opt) => (
      <button
        key={opt.value}
        type="button"
        role="radio"
        aria-checked={value === opt.value}
        className={`shop-type-option ${value === opt.value ? "active" : ""}`}
        onClick={() => onChange && onChange(opt.value)}
      >
        <span className="shop-type-icon">{opt.icon}</span>
        <span className="shop-type-text">
          <strong>{opt.label}</strong>
          <span>{opt.desc}</span>
        </span>
      </button>
    ))}
  </div>
);

interface SellerOrderRow {
  _id: string;
  buyerName: string;
  shippingCity: string;
  paymentMethod: string;
  isPaid: boolean;
  isDelivered: boolean;
  sellerItems: Array<{ name: string; qty: number; price: number }>;
  sellerItemsCount: number;
  sellerTotal: number;
  createdAt: string;
}

export const SellerCenter: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const { authState } = useAuth();
  const { profileState } = useProfile();

  const auth = authState.auth;
  const profile = profileState.profile;

  const [shopForm] = Form.useForm();
  const [editShopForm] = Form.useForm();
  const [openingShop, setOpeningShop] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalStock: 0,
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

  const hasShop = Boolean(profile?.hasShop ?? auth?.hasShop);
  const shopName = profile?.shopName || auth?.shopName || "";
  const shopDescription =
    profile?.shopDescription || auth?.shopDescription || "";
  const shopCity =
    profile?.shopCity || auth?.shopCity || "Arjawinangun, Kab. Cirebon";
  const shopTier = profile?.shopTier || auth?.shopTier || "Star";
  const shopType = profile?.shopType || auth?.shopType || "UMKM Lokal";

  useEffect(() => {
    if (auth && (!profile || profile._id !== auth._id)) {
      dispatch(getUserProfileRequest());
    }
  }, [auth, profile, dispatch]);

  const loadSellerData = useCallback(async () => {
    if (!auth || !hasShop) return;
    setLoadingData(true);
    try {
      const [prodRes, ordRes] = await Promise.all([
        API.fetchMyProducts(),
        API.fetchSellerOrders(),
      ]);
      const prodData = prodRes?.data;
      setMyProducts(Array.isArray(prodData?.products) ? prodData.products : []);
      setStats({
        totalProducts: Number(prodData?.stats?.totalProducts || 0),
        totalStock: Number(prodData?.stats?.totalStock || 0),
        totalSold: Number(prodData?.stats?.totalSold || 0),
      });
      setSellerOrders(Array.isArray(ordRes?.data) ? ordRes.data : []);
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setLoadingData(false);
    }
  }, [auth, hasShop]);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData]);

  const handleOpenOrUpdateShop = async (values: any, isEdit = false) => {
    setOpeningShop(true);
    try {
      const res = await API.openOrUpdateShop({
        shopName: String(values.shopName || "").trim(),
        shopDescription: String(values.shopDescription || "").trim(),
        shopCity: String(values.shopCity || "").trim(),
        shopType: String(values.shopType || "UMKM Lokal").trim(),
      });
      const updatedUser = res?.data?.user;
      if (updatedUser) {
        dispatch(updateAuthShop(updatedUser));
        dispatch(getUserProfileRequest());
        dispatch(getProductListRequest());
      }
      message.success(
        res?.data?.message ||
          (isEdit
            ? "Informasi toko diperbarui!"
            : "Selamat! Toko Anda kini aktif.")
      );
      if (isEdit) {
        setEditShopOpen(false);
      }
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setOpeningShop(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await API.deleteProduct(id);
      message.success("Barang berhasil dihapus dari toko.");
      dispatch(getProductListRequest());
      loadSellerData();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleRequestMall = async () => {
    setRequestingMall(true);
    try {
      const res = await API.requestMallVerificationApi();
      message.success(res?.data?.message || "Pengajuan Toko Mall terkirim ke Admin.");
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
      const res = await API.toggleFlashSaleApi(flashProduct._id, {
        active,
        ...(active ? { flashSalePrice: flashPrice } : {}),
      });
      message.success(res?.data?.message || "Status Flash Sale diperbarui.");
      setFlashProduct(null);
      dispatch(getProductListRequest());
      loadSellerData();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSavingFlash(false);
    }
  };

  if (!auth) {
    return (
      <div className="page-shell">
        <div className="marketplace-section seller-guest-box">
          <ShopOutlined style={{ fontSize: 44, color: "#e91e63" }} />
          <h2>Buka Toko Gratis di Pasar Arjawinangun</h2>
          <p>
            Masuk atau daftar akun terlebih dahulu untuk membuka toko pribadi dan
            mulai menjual barang ke seluruh pembeli di Cirebon dan sekitarnya.
          </p>
          <div className="seller-guest-actions">
            <Link to="/login">
              <Button className="btn-shopee-solid" size="large">
                Masuk ke Akun
              </Button>
            </Link>
            <Link to="/register">
              <Button className="btn-shopee-outline" size="large">
                Daftar Akun Baru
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
            title="Buka Toko Gratis"
            subTitle="Mulai berjualan di Pasar Arjawinangun"
          />

          <div className="seller-onboard-grid">
            <div className="seller-onboard-info">
              <div className="seller-onboard-badge">
                <RocketOutlined /> Pendaftaran Penjual 1 Menit
              </div>
              <h2>Jual Produk Lokal &amp; Usaha Anda Sekarang</h2>
              <p>
                Setiap pengguna Pasar Arjawinangun dapat membuka toko gratis dan
                langsung memajang produk ke etalase serta pencarian berperingkat.
              </p>
              <ul className="seller-benefit-list">
                <li>
                  <CheckCircleOutlined /> Gratis buka toko tanpa biaya bulanan
                </li>
                <li>
                  <CheckCircleOutlined /> Upload foto produk atau pilih template
                  cepat
                </li>
                <li>
                  <CheckCircleOutlined /> Pantau stok, harga, dan pesanan masuk
                  secara langsung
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
                  shopDescription: "",
                  shopType: "UMKM Lokal",
                }}
                onFinish={(vals) => handleOpenOrUpdateShop(vals, false)}
              >
                <Form.Item
                  label="Pilih Jenis Toko"
                  name="shopType"
                  rules={[{ required: true, message: "Pilih salah satu jenis toko" }]}
                >
                  <ShopTypePicker />
                </Form.Item>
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
                    placeholder="Contoh: Kios Batik Arjawinangun"
                    size="large"
                  />
                </Form.Item>

                <Form.Item
                  label="Kota / Lokasi Pengiriman"
                  name="shopCity"
                  rules={[{ required: true, message: "Lokasi toko wajib diisi" }]}
                >
                  <Input
                    prefix={<EnvironmentOutlined />}
                    placeholder="Arjawinangun, Kab. Cirebon"
                  />
                </Form.Item>

                <Form.Item
                  label="Deskripsi Singkat Toko"
                  name="shopDescription"
                >
                  <Input.TextArea
                    rows={3}
                    maxLength={500}
                    placeholder="Ceritakan produk unggulan yang Anda jual..."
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
                  <ShopOutlined /> Buka Toko &amp; Mulai Jualan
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
      title: "Produk",
      key: "product",
      render: (record: Product) => {
        const img =
          !record.image || record.image === "/images/file.jpg"
            ? getFallbackImage(record.category)
            : record.image;
        return (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img
              src={img}
              alt={record.name}
              style={{
                width: 48,
                height: 48,
                borderRadius: 4,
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
                {record.category} · {record.brand}
                {record.isPromoted && (
                  <Tag color="gold" style={{ marginLeft: 6 }}>
                    HEMAT
                  </Tag>
                )}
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
          {record.flashSaleActive && (
            <Tag color="volcano" style={{ marginLeft: 6 }}>
              FLASH -{record.flashSaleDiscountPercent || 0}%
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Stok",
      dataIndex: "count",
      render: (count: number) =>
        count > 0 ? (
          <Tag color="green">{count} unit</Tag>
        ) : (
          <Tag color="red">Habis</Tag>
        ),
    },
    {
      title: "Terjual",
      key: "soldCount",
      render: (record: Product) => (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span>{record.soldCount || 0}</span>
          {Number(record.soldCount || 0) > 100 && !record.flashSaleActive && (
            <Tag color="magenta" style={{ width: "fit-content" }}>
              <ThunderboltOutlined /> Tawaran Flash Sale
            </Tag>
          )}
        </div>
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
              type={record.flashSaleActive ? "default" : "primary"}
              icon={<ThunderboltOutlined />}
              style={
                !record.flashSaleActive
                  ? { background: "#e91e63", borderColor: "#e91e63" }
                  : undefined
              }
              onClick={() => openFlashModal(record)}
            >
              {record.flashSaleActive ? "Kelola Flash Sale" : "Aktifkan Flash Sale"}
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
            title="Hapus barang ini dari toko Anda?"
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
      title: "ID Pesanan",
      dataIndex: "_id",
      render: (id: string) => `#${String(id).slice(-6).toUpperCase()}`,
    },
    {
      title: "Pembeli & Tujuan",
      key: "buyer",
      render: (row: SellerOrderRow) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.buyerName}</div>
          <div style={{ fontSize: 12, color: "#777777" }}>{row.shippingCity}</div>
        </div>
      ),
    },
    {
      title: "Barang Toko Anda",
      key: "items",
      render: (row: SellerOrderRow) => (
        <div>
          {row.sellerItems.map((it, i) => (
            <div key={i} style={{ fontSize: 12.5 }}>
              {it.name} ({it.qty}x)
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Pendapatan",
      dataIndex: "sellerTotal",
      render: (val: number) => (
        <strong style={{ color: "#e91e63" }}>{formatRupiah(val)}</strong>
      ),
    },
    {
      title: "Status",
      key: "status",
      render: (row: SellerOrderRow) => (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <Tag color={row.isPaid ? "green" : "magenta"}>
            {row.isPaid ? "Lunas (COD)" : "COD (Bayar di Tempat)"}
          </Tag>
          <Tag color={row.isDelivered ? "blue" : "default"}>
            {row.isDelivered ? "Terkirim" : "Perlu Dikirim"}
          </Tag>
        </div>
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="seller-banner-card">
        <div className="seller-banner-main">
          <Avatar
            size={60}
            style={{
              backgroundColor: "#ffffff",
              color: "#e91e63",
              fontSize: 24,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {(shopName || "T").charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <div className="seller-banner-title-row">
              <h1>{shopName}</h1>
              <span className="seller-tier-badge">{shopTier}</span>
              <span className="seller-type-badge">{shopType}</span>
            </div>
            <div className="seller-banner-meta">
              <span>
                <EnvironmentOutlined /> {shopCity}
              </span>
              {shopDescription && <span>· {shopDescription}</span>}
            </div>
          </div>
        </div>

        <div className="seller-banner-actions">
          {shopTier !== "Mall" && (
            <Button
              loading={requestingMall}
              onClick={handleRequestMall}
              style={{ borderColor: "#ffffff", color: "#c2185b", background: "#fff" }}
            >
              Ajukan Verifikasi Toko Mall
            </Button>
          )}
          <Button
            onClick={async () => {
              try {
                const res = await API.toggleShopOpenApi();
                message.success(
                  res?.data?.isOpen ? "Status Toko: BUKA" : "Status Toko: TUTUP"
                );
              } catch (err: any) {
                message.error(getCustomError(err).message);
              }
            }}
          >
            Ubah Status Buka/Tutup
          </Button>
          {(auth.isAdmin || (auth.roles || []).includes("courier")) && (
            <Button onClick={() => history.push("/kurir")}>
              Dashboard Kurir
            </Button>
          )}
          {(auth.isAdmin || (auth.roles || []).includes("provider")) && (
            <Button onClick={() => history.push("/jasa-saya")}>
              Dashboard Jasa
            </Button>
          )}
          {auth.isAdmin && (
            <Button onClick={() => history.push("/adminpanel")}>
              Panel Admin
            </Button>
          )}
          <Button
            icon={<EyeOutlined />}
            onClick={() => history.push(`/toko/${auth._id}`)}
          >
            Lihat Etalase Toko
          </Button>
          <Button
            icon={<SettingOutlined />}
            onClick={() => {
              editShopForm.setFieldsValue({
                shopName,
                shopCity,
                shopDescription,
                shopType,
              });
              setEditShopOpen(true);
            }}
          >
            Edit Info Toko
          </Button>
          <Button
            type="primary"
            className="btn-shopee-solid"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
          >
            Jual Barang Baru
          </Button>
        </div>
      </div>

      <div className="seller-kpi-grid">
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Produk Aktif</span>
          <strong className="seller-kpi-value">{stats.totalProducts}</strong>
        </div>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Total Stok</span>
          <strong className="seller-kpi-value">{stats.totalStock}</strong>
        </div>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Barang Terjual</span>
          <strong className="seller-kpi-value">{stats.totalSold}</strong>
        </div>
        <div className="seller-kpi-card">
          <span className="seller-kpi-label">Pesanan Masuk</span>
          <strong className="seller-kpi-value">{sellerOrders.length}</strong>
        </div>
      </div>

      <div className="marketplace-section">
        <Tabs defaultActiveKey="products">
          <TabPane
            tab={`Barang Dijual (${myProducts.length})`}
            key="products"
          >
            {myProducts.some((p) => Number(p.soldCount || 0) > 100 && !p.flashSaleActive) && (
              <Alert
                type="info"
                showIcon
                icon={<ThunderboltOutlined style={{ color: "#e91e63" }} />}
                style={{
                  marginBottom: 14,
                  background: "#fff0f5",
                  borderColor: "#f8bbd0",
                }}
                message="Tawaran Flash Sale Tersedia!"
                description={`Ada ${
                  myProducts.filter((p) => Number(p.soldCount || 0) > 100 && !p.flashSaleActive).length
                } produk Anda yang telah terjual lebih dari 100 unit. Klik "Aktifkan Flash Sale" dan turunkan harga untuk masuk etalase Flash Sale!`}
              />
            )}
            {loadingData ? (
              <Loading />
            ) : myProducts.length === 0 ? (
              <Empty
                image={<ShoppingOutlined style={{ fontSize: 40, color: "#e91e63" }} />}
                description="Toko Anda belum memiliki barang jualan."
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

          <TabPane
            tab={`Pesanan Masuk (${sellerOrders.length})`}
            key="orders"
          >
            {loadingData ? (
              <Loading />
            ) : sellerOrders.length === 0 ? (
              <Empty description="Belum ada pesanan masuk untuk barang toko Anda." />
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
        title="Pengaturan Informasi Toko"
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
            label="Kota / Lokasi"
            name="shopCity"
            rules={[{ required: true, message: "Lokasi wajib diisi" }]}
          >
            <Input prefix={<EnvironmentOutlined />} />
          </Form.Item>
          <Form.Item
            label="Jenis Toko"
            name="shopType"
            rules={[{ required: true, message: "Pilih jenis toko" }]}
          >
            <ShopTypePicker />
          </Form.Item>
          <Form.Item label="Deskripsi Toko" name="shopDescription">
            <Input.TextArea rows={3} maxLength={500} />
          </Form.Item>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button onClick={() => setEditShopOpen(false)}>Batal</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={openingShop}
              className="btn-shopee-solid"
            >
              Simpan Perubahan
            </Button>
          </div>
        </Form>
      </Modal>

      <Modal
        title={
          flashProduct
            ? `Atur Flash Sale: ${flashProduct.name}`
            : "Atur Flash Sale"
        }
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
                message={`Terjual ${flashProduct.soldCount || 0} unit (Memenuhi syarat > 100)`}
                description="Flash Sale mewajibkan harga lebih rendah dari harga normal agar pembeli mendapatkan potongan nyata."
              />
              <div>
                <div style={{ fontSize: 12.5, color: "#666" }}>Harga Normal</div>
                <strong style={{ fontSize: 16 }}>{formatRupiah(basePrice)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 12.5, color: "#666", marginBottom: 4 }}>
                  Harga Flash Sale (harus &lt; {formatRupiah(basePrice)})
                </div>
                <InputNumber
                  min={1000}
                  max={Math.max(1000, basePrice - 100)}
                  step={1000}
                  value={flashPrice}
                  onChange={(v) => setFlashPrice(Number(v || 0))}
                  style={{ width: "100%" }}
                />
                {pct > 0 && (
                  <div style={{ marginTop: 6, color: "#26aa99", fontWeight: 600, fontSize: 13 }}>
                    Potongan Flash Sale: -{pct}% (Hemat {formatRupiah(basePrice - flashPrice)})
                  </div>
                )}
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                {flashProduct.flashSaleActive && (
                  <Button
                    danger
                    loading={savingFlash}
                    onClick={() => handleSaveFlashSale(false)}
                  >
                    Nonaktifkan Flash Sale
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
                  Simpan &amp; Aktifkan Flash Sale
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
