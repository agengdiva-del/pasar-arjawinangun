import { FC, useCallback, useEffect, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  PageHeader,
  Row,
  Select,
  Tabs,
  Tag,
  message,
} from "antd";
import {
  EnvironmentOutlined,
  LinkOutlined,
  MessageOutlined,
  PlusOutlined,
  ShopOutlined,
  StarFilled,
  TagOutlined,
  ThunderboltOutlined,
  VideoCameraOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { shouldSkipBackendCalls } from "../../config/app";
import {
  DEFAULT_MARKETPLACE_CATEGORIES,
  DEFAULT_SERVICE_SKILLS,
  fetchFirebaseServices,
  fetchFirebaseShops,
} from "../../services/firebaseService";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";
import { getShopTypeColor, SHOP_TYPES } from "../../utils/roles";
import { buildSafeWhatsAppUrl } from "../../utils/share";
import { JastipIcon } from "../../components/JastipIcon";

const { TabPane } = Tabs;

const INITIAL_CATEGORIES = DEFAULT_MARKETPLACE_CATEGORIES.map((c) => ({
  ...c,
  productCount: 0,
  shopCount: 0,
}));

function getSafeSocialUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtu.be",
      "tiktok.com",
      "www.tiktok.com",
      "vt.tiktok.com",
      "vm.tiktok.com",
    ];
    return allowed.includes(host) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function extractYouTubeVideoId(raw?: string): string | null {
  const safe = getSafeSocialUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    let id = "";
    if (host === "youtu.be") {
      id = parsed.pathname.replace("/", "").trim();
    } else if (host.includes("youtube.com")) {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v") || "";
      } else if (parsed.pathname.startsWith("/live/")) {
        id = parsed.pathname.split("/live/")[1]?.split("/")[0] || "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        id = parsed.pathname.split("/shorts/")[1]?.split("/")[0] || "";
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const EcosystemHub: FC = () => {
  const history = useHistory();
  const location = useLocation();
  const { authState } = useAuth();

  const initialTab = new URLSearchParams(location.search).get("tab") || "kategori";
  const isCourierOrAdmin = Boolean(
    authState.auth?.isAdmin || (authState.auth?.roles || []).includes("courier")
  );

  const [categories] = useState<any[]>(INITIAL_CATEGORIES);
  const [shops, setShops] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [feed, setFeed] = useState<any[]>([]);
  const [jastipList, setJastipList] = useState<any[]>([]);
  const [shopQuery, setShopQuery] = useState("");
  const [shopCat, setShopCat] = useState("");
  const [shopType, setShopType] = useState("");
  const [jastipShops, setJastipShops] = useState<any[]>([]);
  const [serviceSkillFilter, setServiceSkillFilter] = useState("");
  const [serviceSkills] = useState<string[]>(DEFAULT_SERVICE_SKILLS);

  const [bookingService, setBookingService] = useState<any>(null);
  const [bookingForm] = Form.useForm();
  const [jastipForm] = Form.useForm();
  const [postOpen, setPostOpen] = useState(false);
  const [postForm] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const loadJastip = useCallback(() => {
    if (!authState.auth || shouldSkipBackendCalls()) {
      setJastipList([]);
      return;
    }
    API.fetchJastipApi()
      .then((r: any) => setJastipList(Array.isArray(r?.data) ? r.data : []))
      .catch(() => setJastipList([]));
  }, [authState.auth]);

  const loadAll = useCallback(() => {
    fetchFirebaseShops(50, { q: shopQuery, shopType })
      .then((list) => setShops(list))
      .catch(() => setShops([]));
    fetchFirebaseShops(50, { shopType: "Jastip" })
      .then((list) => setJastipShops(list))
      .catch(() => setJastipShops([]));
    fetchFirebaseServices(50)
      .then((list) => setServices(list))
      .catch(() => setServices([]));

    if (!shouldSkipBackendCalls()) {
      API.fetchVouchers()
        .then((r: any) => setVouchers(Array.isArray(r?.data) ? r.data : []))
        .catch(() => setVouchers([]));
      API.fetchFeed()
        .then((r: any) => setFeed(Array.isArray(r?.data) ? r.data : []))
        .catch(() => setFeed([]));
    } else {
      setVouchers([]);
      setFeed([]);
    }
    loadJastip();
  }, [loadJastip, shopQuery, shopType]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadJastip();
  }, [loadJastip]);

  useEffect(() => {
    fetchFirebaseShops(50, { q: shopQuery, shopType })
      .then((list) => setShops(list))
      .catch(() => setShops([]));
  }, [shopQuery, shopType]);

  const handleBookService = async (vals: any) => {
    if (!authState.auth) {
      message.warning("Silakan masuk terlebih dahulu untuk memesan jasa.");
      history.push("/login");
      return;
    }
    if (shouldSkipBackendCalls()) {
      message.info(
        "Pada mode standalone APK, silakan hubungi penyedia jasa langsung melalui tombol WhatsApp atau Chat."
      );
      setBookingService(null);
      return;
    }
    setSubmitting(true);
    try {
      await API.createBookingApi({
        serviceId: bookingService._id,
        scheduledDate: vals.scheduledDate,
        address: vals.address,
        notes: vals.notes,
      });
      message.success("Booking jasa berhasil dikirim! Menunggu konfirmasi penyedia.");
      setBookingService(null);
      bookingForm.resetFields();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateJastip = async (vals: any) => {
    if (!authState.auth) {
      message.warning("Silakan masuk terlebih dahulu untuk memesan Jastip.");
      history.push("/login");
      return;
    }
    if (shouldSkipBackendCalls()) {
      message.info(
        "Pengiriman permintaan Jastip otomatis memerlukan koneksi server API. Silakan hubungi mitra Jastip langsung."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.createJastipApi({
        itemsNote: vals.itemsNote,
        pickupStore: vals.pickupStore,
        deliveryAddress: vals.deliveryAddress,
        estimatedBudget: Number(vals.estimatedBudget || 50000),
      });
      setJastipList((prev) => [res.data, ...prev]);
      jastipForm.resetFields();
      message.success("Permintaan Jastip berhasil dibuat (Bayar COD saat tiba)!");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateJastip = async (id: string, status: string) => {
    if (shouldSkipBackendCalls()) {
      message.info("Pembaruan status Jastip memerlukan koneksi server API.");
      return;
    }
    try {
      const res = await API.updateJastipStatusApi(id, status);
      setJastipList((prev) => prev.map((j) => (j._id === id ? res.data : j)));
      message.success(`Status jastip diperbarui ke ${status.toUpperCase()}`);
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleCreatePost = async (vals: any) => {
    if (!authState.auth) {
      message.warning("Silakan masuk untuk berbagi di Komunitas UMKM.");
      history.push("/login");
      return;
    }
    if (shouldSkipBackendCalls()) {
      message.info(
        "Publikasi feed komunitas & siaran live memerlukan koneksi server API."
      );
      setPostOpen(false);
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.createFeedPostApi({
        type: vals.type,
        title: vals.title,
        body: vals.body,
        videoUrl: vals.videoUrl ? String(vals.videoUrl).trim() : undefined,
      });
      setFeed((prev) => [res.data, ...prev]);
      setPostOpen(false);
      postForm.resetFields();
      message.success("Kiriman berhasil dipublikasikan!");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.push("/")}
          title="Jelajah Ekosistem Pasar Arjawinangun"
          subTitle="Pasar Dekat, Belanja Mudah, Warga Sejahtera."
        />

        <Tabs defaultActiveKey={initialTab}>
          <TabPane tab={`14 Kategori (${categories.length})`} key="kategori">
            <Row gutter={[12, 12]}>
              {categories.map((cat) => (
                <Col xs={12} sm={8} md={6} lg={4} key={cat.slug}>
                  <Card
                    hoverable
                    size="small"
                    className="eco-card"
                    onClick={() => history.push(`/search/${encodeURIComponent(cat.name)}`)}
                  >
                    <div style={{ fontWeight: 700, color: "#c2185b", fontSize: 13.5 }}>
                      {cat.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#666", marginTop: 4 }}>
                      {cat.productCount} produk · {cat.shopCount} toko
                    </div>
                    <div style={{ fontSize: 11, color: "#888", marginTop: 6 }}>
                      {(cat.subcategories || []).join(" · ")}
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </TabPane>

          <TabPane tab={`Toko & Pedagang (${shops.length})`} key="toko">
            <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <Input
                placeholder="Cari nama toko atau blok kios..."
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                style={{ maxWidth: 280 }}
                allowClear
              />
              <Select
                value={shopCat}
                onChange={setShopCat}
                style={{ width: 200 }}
                placeholder="Semua Kategori"
              >
                <Select.Option value="">Semua Kategori</Select.Option>
                {categories.map((c) => (
                  <Select.Option key={c.slug} value={c.slug}>
                    {c.name}
                  </Select.Option>
                ))}
              </Select>
            </div>
            <div className="shop-type-grid" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`shop-type-chip ${shopType === "" ? "active" : ""}`}
                onClick={() => setShopType("")}
              >
                Semua Jenis
              </button>
              {SHOP_TYPES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`shop-type-chip ${shopType === st ? "active" : ""}`}
                  onClick={() => setShopType(st)}
                >
                  {st}
                </button>
              ))}
            </div>
            {shops.length === 0 ? (
              <Empty description="Toko tidak ditemukan" />
            ) : (
              <Row gutter={[12, 12]}>
                {shops.map((s) => (
                  <Col xs={24} sm={12} md={8} key={s._id}>
                    <Card size="small" className="eco-card">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                        <strong style={{ color: "#222" }}>
                          <ShopOutlined style={{ color: "#e91e63", marginRight: 5 }} />
                          {s.name}
                        </strong>
                        <Tag color={s.isOpen ? "green" : "default"}>
                          {s.isOpen ? "Buka" : "Tutup"}
                        </Tag>
                      </div>
                      <div style={{ margin: "6px 0", display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {s.isVerified && s.tier === "Mall" ? (
                          <Tag color="blue">Toko Mall Terverifikasi</Tag>
                        ) : (
                          <Tag>{s.tier || "Reguler"}</Tag>
                        )}
                        <Tag color={getShopTypeColor(s.shopType)}>
                          {s.shopType || "UMKM Lokal"}
                        </Tag>
                        <Tag color="magenta">{s.categoryName}</Tag>
                      </div>
                      <div style={{ fontSize: 12, color: "#666" }}>
                        <EnvironmentOutlined /> {s.blockLocation}, {s.city}
                      </div>
                      <div
                        style={{
                          marginTop: 8,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: 12,
                        }}
                      >
                        <span>
                          <StarFilled style={{ color: "#f5b400" }} /> {s.rating} · {s.totalSold} terjual
                        </span>
                        <Button
                          size="small"
                          onClick={() =>
                            history.push(
                              `/pesan?shop=${encodeURIComponent(s._id)}&shopName=${encodeURIComponent(s.name)}`
                            )
                          }
                        >
                          Chat
                        </Button>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </TabPane>

          <TabPane tab="Jastip" key="jastip">
            {jastipShops.length > 0 && (
              <Card
                size="small"
                title={
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <JastipIcon size={18} />
                    Mitra Toko Jastip Terdaftar ({jastipShops.length})
                  </span>
                }
                style={{ marginBottom: 14, borderColor: "#f8bbd0", background: "#fffafb" }}
              >
                <Row gutter={[10, 10]}>
                  {jastipShops.map((js) => (
                    <Col xs={24} sm={12} md={8} key={js._id}>
                      <div className="eco-card" style={{ padding: 10, background: "#fff", borderRadius: 6, border: "1px solid #f0e4e8" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                          <strong style={{ fontSize: 13 }}>{js.name}</strong>
                          <Tag color="gold">Jastip</Tag>
                        </div>
                        <div style={{ fontSize: 11.5, color: "#666", marginTop: 4 }}>
                          <EnvironmentOutlined /> {js.blockLocation}, {js.city}
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </Card>
            )}
            <Row gutter={[16, 16]}>
              <Col xs={24} md={10}>
                <Card
                  size="small"
                  title={
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <JastipIcon size={20} />
                      Pesan Jastip Pasar Arjawinangun
                    </span>
                  }
                  style={{ borderColor: "#f8bbd0" }}
                >
                  <Alert
                    type="info"
                    showIcon
                    style={{
                      marginBottom: 12,
                      background: "#fff0f5",
                      borderColor: "#f8bbd0",
                    }}
                    message="Transaksi COD Langsung (Tanpa Payment Gateway)"
                    description="Jasa titip Rp 10.000 (atau Rp 15.000 untuk belanja ≥ Rp 150.000), dibayar tunai langsung ke kurir saat barang tiba."
                  />
                  <Form form={jastipForm} layout="vertical" onFinish={handleCreateJastip}>
                    <Form.Item
                      label="Daftar Barang Titipan"
                      name="itemsNote"
                      rules={[{ required: true, min: 5, message: "Tulis daftar titipan (min 5 karakter)" }]}
                    >
                      <Input.TextArea
                        rows={3}
                        placeholder="Contoh: Empal Gentong 2 porsi, Cabai merah 500g..."
                      />
                    </Form.Item>
                    <Form.Item
                      label="Lokasi / Toko / Los Pasar"
                      name="pickupStore"
                      rules={[{ required: true, min: 3, message: "Masukkan lokasi pembelian" }]}
                    >
                      <Input placeholder="Contoh: Los Sayur Pasar Arjawinangun" />
                    </Form.Item>
                    <Form.Item
                      label="Alamat Pengantaran"
                      name="deliveryAddress"
                      rules={[{ required: true, min: 5, message: "Masukkan alamat pengantaran" }]}
                    >
                      <Input placeholder="Contoh: Jl. Pahlawan No. 18, Arjawinangun" />
                    </Form.Item>
                    <Form.Item
                      label="Perkiraan Budget Belanja (Rp)"
                      name="estimatedBudget"
                      initialValue={50000}
                      rules={[{ required: true, message: "Masukkan perkiraan budget" }]}
                    >
                      <InputNumber min={5000} step={10000} style={{ width: "100%" }} />
                    </Form.Item>
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={submitting}
                      className="btn-shopee-solid"
                      block
                    >
                      Kirim Permintaan Jastip (COD)
                    </Button>
                  </Form>
                </Card>
              </Col>

              <Col xs={24} md={14}>
                <Card size="small" title={`Daftar Jastip (${jastipList.length})`}>
                  {!authState.auth ? (
                    <Empty description="Masuk terlebih dahulu untuk melihat riwayat jastip Anda.">
                      <Button type="primary" onClick={() => history.push("/login")}>
                        Masuk Akun
                      </Button>
                    </Empty>
                  ) : jastipList.length === 0 ? (
                    <Empty description="Belum ada permintaan jastip." />
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {jastipList.map((j) => (
                        <Card key={j._id} size="small" className="eco-card">
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                            <strong style={{ color: "#222" }}>{j.pickupStore}</strong>
                            <Tag color={j.status === "selesai" ? "green" : "magenta"}>
                              {String(j.status).toUpperCase()}
                            </Tag>
                          </div>
                          <div style={{ fontSize: 13, color: "#444", marginTop: 4 }}>
                            {j.itemsNote}
                          </div>
                          <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                            <EnvironmentOutlined /> Antar ke: {j.deliveryAddress} · {j.buyerName}
                          </div>
                          <div style={{ fontSize: 12, color: "#c2185b", marginTop: 4, fontWeight: 600 }}>
                            Est. {formatRupiah(j.estimatedBudget)} + Jasa {formatRupiah(j.serviceFee)} · COD
                          </div>
                          {isCourierOrAdmin && j.status !== "selesai" && (
                            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                              {["diproses", "dibeli", "diantar", "selesai"].map((st) => (
                                <Button
                                  key={st}
                                  size="small"
                                  type={st === "selesai" ? "primary" : "default"}
                                  onClick={() => handleUpdateJastip(j._id, st)}
                                >
                                  {st}
                                </Button>
                              ))}
                            </div>
                          )}
                        </Card>
                      ))}
                    </div>
                  )}
                </Card>
              </Col>
            </Row>
          </TabPane>

          <TabPane tab={`Booking Jasa (${services.length})`} key="jasa">
            <Alert
              type="info"
              showIcon
              style={{
                marginBottom: 12,
                background: "#fff0f5",
                borderColor: "#f8bbd0",
              }}
              message="Katalog Jasa Warga — 1 Kategori Keahlian per Penyedia"
              description="Setiap penyedia jasa fokus pada 1 kategori keahlian utama. Hubungi langsung melalui Chat aplikasi atau WhatsApp sebelum melakukan pemesanan."
            />
            <div className="shop-type-grid" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`shop-type-chip ${serviceSkillFilter === "" ? "active" : ""}`}
                onClick={() => setServiceSkillFilter("")}
              >
                Semua Keahlian
              </button>
              {serviceSkills.map((sk) => (
                <button
                  key={sk}
                  type="button"
                  className={`shop-type-chip ${serviceSkillFilter === sk ? "active" : ""}`}
                  onClick={() => setServiceSkillFilter(sk)}
                >
                  {sk}
                </button>
              ))}
            </div>
            <Row gutter={[12, 12]}>
              {services
                .filter(
                  (svc) =>
                    !serviceSkillFilter || svc.skillCategory === serviceSkillFilter
                )
                .map((svc) => {
                  const waHref = buildSafeWhatsAppUrl(
                    svc.phone,
                    `Halo ${svc.providerName}, saya tertarik dengan jasa "${svc.title}" di Pasar Arjawinangun.`
                  );
                  return (
                    <Col xs={24} sm={12} md={8} key={svc._id}>
                      <Card size="small" className="eco-card">
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "flex-start" }}>
                          <div style={{ fontWeight: 700, color: "#222" }}>
                            <ThunderboltOutlined style={{ color: "#e91e63", marginRight: 5 }} />
                            {svc.title}
                          </div>
                        </div>
                        <div style={{ margin: "6px 0 4px", display: "flex", gap: 4, flexWrap: "wrap" }}>
                          <Tag color="magenta">{svc.skillCategory || "Jasa Lainnya"}</Tag>
                          <Tag color="gold">
                            <StarFilled /> {svc.rating}
                          </Tag>
                        </div>
                        <div style={{ fontSize: 12, color: "#c2185b" }}>
                          {svc.providerName} · {svc.city}
                        </div>
                        <p style={{ fontSize: 12.5, color: "#555", margin: "8px 0" }}>
                          {svc.description}
                        </p>
                        <div style={{ marginBottom: 8 }}>
                          <strong style={{ color: "#e91e63" }}>
                            {formatRupiah(svc.basePrice)}
                          </strong>
                          <span style={{ fontSize: 11, color: "#777" }}> / {svc.unitLabel}</span>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <Button
                            size="small"
                            icon={<MessageOutlined />}
                            onClick={() =>
                              history.push(
                                `/pesan?shop=${encodeURIComponent(svc.providerId)}&shopName=${encodeURIComponent(svc.providerName)}`
                              )
                            }
                          >
                            Chat
                          </Button>
                          {waHref && (
                            <a href={waHref} target="_blank" rel="noopener noreferrer">
                              <Button
                                size="small"
                                icon={<WhatsAppOutlined />}
                                style={{
                                  background: "#25D366",
                                  borderColor: "#25D366",
                                  color: "#fff",
                                }}
                              >
                                WhatsApp
                              </Button>
                            </a>
                          )}
                          <Button
                            size="small"
                            type="primary"
                            className="btn-shopee-solid"
                            onClick={() => {
                              setBookingService(svc);
                              bookingForm.setFieldsValue({
                                scheduledDate: new Date(Date.now() + 86400000)
                                  .toISOString()
                                  .slice(0, 10),
                              });
                            }}
                          >
                            Booking
                          </Button>
                        </div>
                      </Card>
                    </Col>
                  );
                })}
            </Row>
          </TabPane>

          <TabPane tab={`Voucher Promo (${vouchers.length})`} key="voucher">
            <Row gutter={[12, 12]}>
              {vouchers.map((v) => (
                <Col xs={24} sm={12} md={8} key={v._id}>
                  <Card
                    size="small"
                    style={{ borderColor: "#f8bbd0", background: "#fff0f5" }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <Tag color="magenta" style={{ fontWeight: 700 }}>
                        <TagOutlined /> {v.code}
                      </Tag>
                      <span style={{ fontSize: 11.5, color: "#666" }}>
                        Terpakai {v.usedCount}/{v.quota}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, marginTop: 8 }}>{v.title}</div>
                    <div style={{ fontSize: 12, color: "#555", marginTop: 4 }}>
                      Min. belanja {formatRupiah(v.minSpend)} · Maks. diskon{" "}
                      {formatRupiah(v.maxDiscount)}
                    </div>
                    <Button
                      size="small"
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        navigator.clipboard?.writeText(v.code).catch(() => {});
                        message.success(`Kode ${v.code} disalin! Gunakan saat Checkout.`);
                      }}
                    >
                      Salin Kode
                    </Button>
                  </Card>
                </Col>
              ))}
            </Row>
          </TabPane>

          <TabPane tab={`Live, Video & Komunitas (${feed.length})`} key="feed">
            <div style={{ marginBottom: 12, textAlign: "right" }}>
              <Button
                type="primary"
                className="btn-shopee-solid"
                icon={<PlusOutlined />}
                onClick={() => setPostOpen(true)}
              >
                Tulis Kabar / Link Live YouTube &amp; TikTok
              </Button>
            </div>
            <Row gutter={[12, 12]}>
              {feed.map((f) => {
                const safeUrl = getSafeSocialUrl(f.videoUrl);
                const ytId = extractYouTubeVideoId(f.videoUrl);
                const isTikTok = f.videoPlatform === "tiktok" || (safeUrl || "").includes("tiktok.com");

                return (
                  <Col xs={24} sm={12} md={8} key={f._id}>
                    <Card
                      size="small"
                      className="eco-card"
                      cover={
                        ytId ? (
                          <div style={{ position: "relative", paddingTop: "56.25%", background: "#000" }}>
                            <iframe
                              title={f.title}
                              src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                              style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                width: "100%",
                                height: "100%",
                                border: 0,
                              }}
                            />
                          </div>
                        ) : (
                          <img
                            src={f.image}
                            alt={f.title}
                            style={{ height: 155, objectFit: "cover" }}
                          />
                        )
                      }
                    >
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Tag color={f.type === "live" ? "red" : "magenta"}>
                          <VideoCameraOutlined /> {String(f.type).toUpperCase()}
                        </Tag>
                        {safeUrl && (
                          <Tag color={isTikTok ? "default" : "volcano"}>
                            {isTikTok ? "TikTok Live" : "YouTube"}
                          </Tag>
                        )}
                      </div>
                      <div style={{ fontWeight: 700, marginTop: 6, color: "#222" }}>
                        {f.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: "#c2185b", marginTop: 2 }}>
                        {f.author}
                      </div>
                      <p style={{ fontSize: 12.5, color: "#555", marginTop: 6 }}>
                        {f.body}
                      </p>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button
                            size="small"
                            type="primary"
                            className="btn-shopee-solid"
                            icon={<LinkOutlined />}
                          >
                            {isTikTok ? "Tonton di TikTok Live" : "Buka di YouTube"}
                          </Button>
                        </a>
                      )}
                    </Card>
                  </Col>
                );
              })}
            </Row>
          </TabPane>
        </Tabs>
      </div>

      <Modal
        title={bookingService ? `Booking: ${bookingService.title}` : "Booking Jasa"}
        visible={Boolean(bookingService)}
        onCancel={() => setBookingService(null)}
        footer={null}
      >
        <Form form={bookingForm} layout="vertical" onFinish={handleBookService}>
          <Form.Item
            label="Tanggal Jadwal"
            name="scheduledDate"
            rules={[{ required: true, message: "Pilih tanggal jadwal" }]}
          >
            <Input type="date" />
          </Form.Item>
          <Form.Item
            label="Alamat Lengkap"
            name="address"
            rules={[{ required: true, min: 5, message: "Masukkan alamat lengkap" }]}
          >
            <Input placeholder="Contoh: Jl. Pahlawan No. 12, Arjawinangun" />
          </Form.Item>
          <Form.Item label="Catatan Keluhan / Kebutuhan" name="notes">
            <Input.TextArea rows={3} placeholder="Misal: lampu ruang tamu mati..." />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting} block>
            Konfirmasi Booking Jasa
          </Button>
        </Form>
      </Modal>

      <Modal
        title="Buat Kiriman / Tautan Live YouTube & TikTok"
        visible={postOpen}
        onCancel={() => setPostOpen(false)}
        footer={null}
      >
        <Form form={postForm} layout="vertical" onFinish={handleCreatePost}>
          <Form.Item label="Jenis Konten" name="type" initialValue="live">
            <Select>
              <Select.Option value="live">Pasar Live (YouTube / TikTok)</Select.Option>
              <Select.Option value="video">Video Produk (YouTube / TikTok)</Select.Option>
              <Select.Option value="news">Kabar Pasar</Select.Option>
              <Select.Option value="community">Komunitas UMKM</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="Judul"
            name="title"
            rules={[{ required: true, min: 4, message: "Minimal 4 karakter" }]}
          >
            <Input placeholder="Judul siaran live atau promo kios Anda" />
          </Form.Item>
          <Form.Item
            label="URL Live / Video YouTube atau TikTok (Opsional)"
            name="videoUrl"
          >
            <Input
              prefix={<LinkOutlined />}
              placeholder="https://www.youtube.com/watch?v=... atau https://www.tiktok.com/@akun/live"
            />
          </Form.Item>
          <Form.Item
            label="Isi Kiriman"
            name="body"
            rules={[{ required: true, min: 6, message: "Minimal 6 karakter" }]}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting} block>
            Publikasikan
          </Button>
        </Form>
      </Modal>
    </div>
  );
};
