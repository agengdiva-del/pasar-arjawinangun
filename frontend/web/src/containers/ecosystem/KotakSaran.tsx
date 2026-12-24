import { FC, useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  PageHeader,
  Rate,
  Result,
  Row,
  Select,
  Tag,
  message,
} from "antd";
import {
  CommentOutlined,
  SendOutlined,
  ShareAltOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { submitFirebaseFeedback } from "../../services/firebaseService";
import { useAuth } from "../../hooks";
import { getCustomError } from "../../utils/api-helper";
import { shareAppToFriends } from "../../utils/share";

const FALLBACK_CATEGORIES = [
  "Fitur Aplikasi",
  "Katalog & Produk",
  "Layanan Jasa",
  "Kurir & Pengantaran",
  "Keluhan & Laporan",
  "Lainnya",
];

export const KotakSaran: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const [form] = Form.useForm();
  const [categories, setCategories] = useState<string[]>(FALLBACK_CATEGORIES);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    API.fetchFeedbackMetaApi()
      .then((res: any) => {
        if (Array.isArray(res?.data?.categories) && res.data.categories.length > 0) {
          setCategories(res.data.categories);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (authState.auth) {
      form.setFieldsValue({
        senderName: authState.auth.name,
        senderContact: authState.auth.email || authState.auth.phone || "",
      });
    }
  }, [authState.auth, form]);

  const handleSubmit = async (vals: any) => {
    setSubmitting(true);
    try {
      const res = await API.createFeedbackApi({
        senderName: vals.senderName,
        senderContact: vals.senderContact,
        category: vals.category,
        message: vals.message,
        rating: vals.rating,
      });
      submitFirebaseFeedback({
        id: res?.data?.feedback?._id,
        senderName: vals.senderName || authState.auth?.name || "Warga Pasar",
        category: vals.category || "Saran Fitur",
        message: vals.message,
        rating: vals.rating,
      }).catch(() => undefined);
      message.success(
        res?.data?.message || "Terima kasih! Saran Anda telah terkirim."
      );
      setSubmitted(true);
      form.resetFields(["message", "rating"]);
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
          title="Kotak Saran & Laporan"
          subTitle="Bantu sempurnakan katalog jual-beli & layanan jasa Pasar Arjawinangun"
          tags={<Tag color="magenta">Resmi Pengelola</Tag>}
        />

        <Alert
          type="info"
          showIcon
          icon={<CommentOutlined style={{ color: "#c2185b" }} />}
          style={{
            marginBottom: 16,
            background: "#fff0f5",
            borderColor: "#f8bbd0",
          }}
          message="Ruang Masukan Warga, Pedagang, Kurir & Penyedia Jasa"
          description="Sampaikan saran fitur, laporkan kendala transaksi COD, atau laporkan konten/toko yang melanggar ketentuan. Pesan Anda disimpan secara aman dan hanya ditinjau oleh Admin Pasar Arjawinangun."
        />

        <Row gutter={[16, 16]}>
          <Col xs={24} md={15}>
            <Card title="Tulis Saran atau Laporan">
              {submitted ? (
                <Result
                  status="success"
                  title="Saran Anda Berhasil Terkirim!"
                  subTitle="Terima kasih telah membantu membangun Pasar Arjawinangun yang lebih aman, nyaman, dan bermanfaat untuk semua warga."
                  extra={[
                    <Button
                      key="again"
                      onClick={() => setSubmitted(false)}
                    >
                      Kirim Saran Lainnya
                    </Button>,
                    <Button
                      key="home"
                      type="primary"
                      className="btn-shopee-solid"
                      onClick={() => history.push("/")}
                    >
                      Kembali ke Beranda
                    </Button>,
                  ]}
                />
              ) : (
                <Form
                  form={form}
                  layout="vertical"
                  onFinish={handleSubmit}
                  initialValues={{ category: "Fitur Aplikasi", rating: 5 }}
                >
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <Form.Item label="Nama Anda (Opsional)" name="senderName">
                        <Input placeholder="Contoh: Warga Arjawinangun" maxLength={60} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label="No. WhatsApp / Email (Opsional)"
                        name="senderContact"
                      >
                        <Input placeholder="Agar admin bisa menindaklanjuti" maxLength={80} />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item
                    label="Kategori Masukan / Laporan"
                    name="category"
                    rules={[{ required: true, message: "Pilih kategori saran" }]}
                  >
                    <Select>
                      {categories.map((cat) => (
                        <Select.Option key={cat} value={cat}>
                          {cat}
                        </Select.Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item label="Penilaian Aplikasi (Opsional)" name="rating">
                    <Rate />
                  </Form.Item>

                  <Form.Item
                    label="Isi Saran / Laporan"
                    name="message"
                    rules={[
                      {
                        required: true,
                        min: 6,
                        message: "Tuliskan masukan minimal 6 karakter",
                      },
                    ]}
                  >
                    <Input.TextArea
                      rows={5}
                      maxLength={800}
                      showCount
                      placeholder="Ceritakan saran fitur, kendala, atau laporan produk/jasa yang perlu ditinjau..."
                    />
                  </Form.Item>

                  <Button
                    type="primary"
                    htmlType="submit"
                    size="large"
                    block
                    loading={submitting}
                    className="btn-shopee-solid"
                    icon={<SendOutlined />}
                  >
                    Kirim ke Kotak Saran
                  </Button>
                </Form>
              )}
            </Card>
          </Col>

          <Col xs={24} md={9}>
            <Card
              title="Dukung dengan Bagikan Aplikasi"
              style={{ marginBottom: 14, borderColor: "#f8bbd0", background: "#fffafb" }}
            >
              <p style={{ fontSize: 13, color: "#555" }}>
                Pasar Arjawinangun gratis digunakan sebagai katalog jual-beli &amp; layanan jasa warga. Ajak teman dan UMKM sekitar ikut bergabung!
              </p>
              <Button
                type="primary"
                block
                className="btn-shopee-solid"
                icon={<ShareAltOutlined />}
                onClick={shareAppToFriends}
              >
                Bagikan Aplikasi ke Teman
              </Button>
            </Card>

            <Card size="small" title="Privasi & Moderasi Konten">
              <p style={{ fontSize: 12.5, color: "#555", marginBottom: 8 }}>
                <SafetyCertificateOutlined style={{ color: "#e91e63", marginRight: 6 }} />
                Laporan produk, jasa, atau komentar yang melanggar akan ditinjau maksimal 1×24 jam.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Button size="small" onClick={() => history.push("/privasi")}>
                  Kebijakan Privasi
                </Button>
                <Button size="small" onClick={() => history.push("/syarat-ketentuan")}>
                  Syarat &amp; Ketentuan
                </Button>
                <Button size="small" danger onClick={() => history.push("/hapus-akun")}>
                  Hapus Akun
                </Button>
              </div>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
};
