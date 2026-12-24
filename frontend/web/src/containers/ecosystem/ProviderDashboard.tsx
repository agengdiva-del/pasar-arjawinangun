import { FC, useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  PageHeader,
  Row,
  Select,
  Table,
  Tag,
  message,
} from "antd";
import {
  MessageOutlined,
  SaveOutlined,
  ThunderboltOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { saveFirebaseService } from "../../services/firebaseService";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";
import { buildSafeWhatsAppUrl } from "../../utils/share";

const FALLBACK_SKILLS = [
  "Listrik",
  "Bengkel & Motor",
  "Potong Rambut & Salon",
  "Laundry",
  "AC & Pendingin",
  "Ledeng & Pompa",
  "Jahit & Permak",
  "Las & Bangunan",
  "Servis HP & Laptop",
  "Jasa Lainnya",
];

export const ProviderDashboard: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [priceEdits, setPriceEdits] = useState<Record<string, number>>({});
  const [myService, setMyService] = useState<any>(null);
  const [skillCategories, setSkillCategories] = useState<string[]>(FALLBACK_SKILLS);
  const [savingService, setSavingService] = useState(false);
  const [serviceForm] = Form.useForm();

  const loadBookings = () => {
    API.fetchBookings()
      .then((res: any) => setBookings(Array.isArray(res?.data) ? res.data : []))
      .catch((err: any) => message.error(getCustomError(err).message));
  };

  const loadMyService = () => {
    API.fetchMyServiceApi()
      .then((res: any) => {
        if (Array.isArray(res?.data?.skillCategories) && res.data.skillCategories.length > 0) {
          setSkillCategories(res.data.skillCategories);
        }
        const svc = res?.data?.service || null;
        setMyService(svc);
        if (svc) {
          serviceForm.setFieldsValue({
            providerName: svc.providerName,
            title: svc.title,
            skillCategory: svc.skillCategory,
            phone: svc.phone,
            basePrice: svc.basePrice,
            unitLabel: svc.unitLabel,
            city: svc.city,
            description: svc.description,
          });
        } else if (authState.auth) {
          serviceForm.setFieldsValue({
            providerName: authState.auth.name,
            phone: authState.auth.phone || "",
            skillCategory: "Jasa Lainnya",
            basePrice: 50000,
            unitLabel: "per kunjungan",
            city: "Arjawinangun",
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!authState.auth) {
      history.push("/login");
      return;
    }
    loadBookings();
    loadMyService();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.auth, history]);

  const handleSaveService = async (vals: any) => {
    setSavingService(true);
    try {
      const res = await API.upsertMyServiceApi({
        id: myService?._id,
        providerName: vals.providerName,
        title: vals.title,
        skillCategory: vals.skillCategory,
        phone: vals.phone,
        basePrice: Number(vals.basePrice || 50000),
        unitLabel: vals.unitLabel || "per kunjungan",
        city: vals.city || "Arjawinangun",
        description: vals.description,
      });
      setMyService(res?.data?.service || null);
      saveFirebaseService({
        id: res?.data?.service?._id || myService?._id,
        providerName: vals.providerName || authState.auth?.name || "Mitra Jasa",
        skillCategory: vals.skillCategory,
        title: vals.title,
        description: vals.description,
        phone: vals.phone,
        basePrice: Number(vals.basePrice || 50000),
        unitLabel: vals.unitLabel || "per kunjungan",
        city: vals.city || "Arjawinangun",
      }).catch(() => undefined);
      message.success(res?.data?.message || "Profil layanan jasa berhasil disimpan!");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSavingService(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await API.updateBookingApi(id, {
        status,
        quotedPrice: priceEdits[id] || undefined,
      });
      message.success(`Booking diperbarui menjadi ${status}.`);
      loadBookings();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const columns = [
    {
      title: "Layanan",
      dataIndex: "serviceTitle",
      render: (t: string, row: any) => (
        <div>
          <div style={{ fontWeight: 600 }}>{t}</div>
          {row.skillCategory && <Tag color="magenta">{row.skillCategory}</Tag>}
        </div>
      ),
    },
    { title: "Pelanggan", dataIndex: "buyerName" },
    { title: "Jadwal", dataIndex: "scheduledDate" },
    { title: "Alamat", dataIndex: "address" },
    {
      title: "Biaya (Rp)",
      dataIndex: "quotedPrice",
      render: (val: number, row: any) => (
        <InputNumber
          size="small"
          min={5000}
          step={5000}
          defaultValue={val}
          onChange={(v) =>
            setPriceEdits((p) => ({ ...p, [row._id]: Number(v || val) }))
          }
        />
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (s: string) => (
        <Tag color={s === "selesai" ? "green" : s === "ditolak" ? "red" : "magenta"}>
          {String(s).toUpperCase()}
        </Tag>
      ),
    },
    {
      title: "Kontak & Aksi",
      render: (row: any) => {
        const waUrl = buildSafeWhatsAppUrl(
          row.buyerPhone,
          `Halo ${row.buyerName || "Kak"}, saya ${row.providerName} terkait booking layanan "${row.serviceTitle}" di Pasar Arjawinangun.`
        );
        return (
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            <Button
              size="small"
              icon={<MessageOutlined />}
              onClick={() =>
                history.push(
                  `/pesan?shop=${encodeURIComponent(row.providerId || "prov-01")}&shopName=${encodeURIComponent(row.providerName || "Layanan Jasa")}`
                )
              }
            >
              Chat
            </Button>
            {waUrl && (
              <a href={waUrl} target="_blank" rel="noopener noreferrer">
                <Button
                  size="small"
                  icon={<WhatsAppOutlined />}
                  style={{ color: "#15803d", borderColor: "#86efac" }}
                >
                  WA
                </Button>
              </a>
            )}
            {row.status === "menunggu" && (
              <>
                <Button
                  size="small"
                  type="primary"
                  onClick={() => updateStatus(row._id, "diterima")}
                >
                  Terima
                </Button>
                <Button
                  size="small"
                  danger
                  onClick={() => updateStatus(row._id, "ditolak")}
                >
                  Tolak
                </Button>
              </>
            )}
            {row.status === "diterima" && (
              <Button size="small" onClick={() => updateStatus(row._id, "berjalan")}>
                Mulai
              </Button>
            )}
            {(row.status === "diterima" || row.status === "berjalan") && (
              <Button
                size="small"
                type="primary"
                onClick={() => updateStatus(row._id, "selesai")}
              >
                Selesai
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const completedRevenue = bookings
    .filter((b) => b.status === "selesai")
    .reduce((sum, b) => sum + Number(b.quotedPrice || 0), 0);

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Dashboard Penyedia Jasa"
          subTitle="Katalog layanan jasa warga dengan 1 kategori keahlian utama + Chat & WhatsApp"
        />

        <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Keahlian Utama (Maks. 1)</span>
            <strong className="seller-kpi-value" style={{ fontSize: 16 }}>
              {myService?.skillCategory || "Belum Dipilih"}
            </strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Total Booking</span>
            <strong className="seller-kpi-value">{bookings.length}</strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Menunggu Konfirmasi</span>
            <strong className="seller-kpi-value">
              {bookings.filter((b) => b.status === "menunggu").length}
            </strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Estimasi Selesai (COD)</span>
            <strong className="seller-kpi-value">{formatRupiah(completedRevenue)}</strong>
          </div>
        </div>

        <Card
          title={
            <span>
              <ThunderboltOutlined style={{ color: "#e91e63", marginRight: 6 }} />
              Profil &amp; Keahlian Jasa Saya (1 Kategori)
            </span>
          }
          style={{ marginBottom: 16, borderColor: "#f8bbd0" }}
        >
          <Alert
            type="info"
            showIcon
            style={{
              marginBottom: 14,
              background: "#fff0f5",
              borderColor: "#f8bbd0",
            }}
            message="Aturan Layanan Jasa Pasar Arjawinangun"
            description="Setiap penyedia jasa hanya dapat memilih 1 kategori keahlian utama agar katalog rapi dan mudah ditemukan warga. Pastikan nomor WhatsApp aktif agar pelanggan bisa menghubungi via Chat atau WhatsApp."
          />
          <Form form={serviceForm} layout="vertical" onFinish={handleSaveService}>
            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Nama Usaha / Tukang"
                  name="providerName"
                  rules={[{ required: true, min: 3 }]}
                >
                  <Input placeholder="Contoh: Listrik Kang Slamet" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Kategori Keahlian (Pilih 1 saja)"
                  name="skillCategory"
                  rules={[{ required: true, message: "Pilih 1 kategori keahlian" }]}
                >
                  <Select placeholder="Pilih 1 kategori keahlian">
                    {skillCategories.map((sk) => (
                      <Select.Option key={sk} value={sk}>
                        {sk}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Judul Layanan"
                  name="title"
                  rules={[{ required: true, min: 4 }]}
                >
                  <Input placeholder="Contoh: Tukang Listrik Panggilan Arjawinangun" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Nomor WhatsApp Aktif"
                  name="phone"
                  rules={[{ required: true, message: "Masukkan nomor WhatsApp aktif" }]}
                >
                  <Input prefix={<WhatsAppOutlined style={{ color: "#25D366" }} />} placeholder="081234567890" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Tarif Mulai Dari (Rp)"
                  name="basePrice"
                  rules={[{ required: true }]}
                >
                  <InputNumber min={5000} step={5000} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item label="Satuan Tarif" name="unitLabel">
                  <Input placeholder="per kunjungan / per unit" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item label="Area Layanan / Kecamatan" name="city">
                  <Input placeholder="Arjawinangun" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item
              label="Deskripsi Keahlian & Cakupan Layanan"
              name="description"
              rules={[{ required: true, min: 8 }]}
            >
              <Input.TextArea rows={2} maxLength={400} placeholder="Jelaskan pengalaman, jenis pekerjaan, dan jam operasional..." />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={savingService}
              className="btn-shopee-solid"
              icon={<SaveOutlined />}
            >
              Simpan Layanan Jasa (1 Keahlian)
            </Button>
          </Form>
        </Card>

        <Card title="Daftar Booking Jasa">
          {bookings.length === 0 ? (
            <Empty description="Belum ada permintaan jasa." />
          ) : (
            <Table
              columns={columns}
              dataSource={bookings}
              rowKey={(r) => r._id}
              scroll={{ x: true }}
            />
          )}
        </Card>
      </div>
    </div>
  );
};
