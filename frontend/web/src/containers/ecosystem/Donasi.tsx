import { FC, useCallback, useEffect, useMemo, useState } from "react";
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
  Progress,
  Row,
  Tag,
  message,
} from "antd";
import {
  AppstoreAddOutlined,
  CheckCircleOutlined,
  CloudServerOutlined,
  QrcodeOutlined,
  ShopOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

const DEFAULT_PROGRAMS = [
  {
    name: "Biaya Server & Infrastruktur",
    desc: "Menjaga kecepatan aplikasi, basis data, dan ketersediaan layanan 24 jam.",
    target: 2000000,
    icon: <CloudServerOutlined />,
  },
  {
    name: "Pengembangan Fitur Aplikasi & APK",
    desc: "Pembaruan katalog, notifikasi, performa mobile, dan rilis APK Android.",
    target: 3000000,
    icon: <AppstoreAddOutlined />,
  },
  {
    name: "Dukungan Operasional & Onboarding UMKM",
    desc: "Pendampingan foto produk dan edukasi pedagang kios Pasar Arjawinangun.",
    target: 1500000,
    icon: <ShopOutlined />,
  },
];

const PRESET_AMOUNTS = [10000, 25000, 50000, 100000, 250000];

/**
 * Deterministic visual QR-style matrix for the clearly labeled QRIS simulation.
 */
function buildQrMatrix(seed: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const edge = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = edge || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inTopLeft = x < 8 && y < 8;
      const inTopRight = x >= size - 8 && y < 8;
      const inBottomLeft = x < 8 && y >= size - 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash = Math.imul(hash ^ (x * 37 + y * 91), 16777619);
      grid[y][x] = (hash & 1) === 1;
    }
  }
  return grid;
}

export const Donasi: FC = () => {
  const history = useHistory();
  const [form] = Form.useForm();
  const [selectedProgram, setSelectedProgram] = useState(
    DEFAULT_PROGRAMS[0].name
  );
  const [amount, setAmount] = useState<number>(25000);
  const [submitting, setSubmitting] = useState(false);
  const [stats, setStats] = useState<{
    totalAmount: number;
    totalCount: number;
    byProgram: Array<{ program: string; count: number; totalAmount: number }>;
    donations: Array<{
      _id: string;
      donorName: string;
      program: string;
      amount: number;
      message?: string;
      createdAt: string;
    }>;
  }>({
    totalAmount: 0,
    totalCount: 0,
    byProgram: [],
    donations: [],
  });

  const loadDonations = useCallback(() => {
    API.fetchDonationsApi()
      .then((res: any) => {
        if (res?.data) {
          setStats({
            totalAmount: Number(res.data.totalAmount || 0),
            totalCount: Number(res.data.totalCount || 0),
            byProgram: Array.isArray(res.data.byProgram)
              ? res.data.byProgram
              : [],
            donations: Array.isArray(res.data.donations)
              ? res.data.donations
              : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const qrMatrix = useMemo(
    () => buildQrMatrix(`PASAR-ARJAWINANGUN-DEV|${selectedProgram}|${amount}`),
    [selectedProgram, amount]
  );

  const handleSubmit = async (vals: {
    donorName?: string;
    message?: string;
  }) => {
    if (!amount || amount < 1000) {
      message.warning("Nominal minimal donasi adalah Rp 1.000.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.createDonationApi({
        donorName: vals.donorName?.trim() || "Hamba Allah",
        program: selectedProgram,
        amount,
        message: vals.message?.trim() || "",
      });
      message.success(
        res?.data?.message ||
          "Terima kasih! Dukungan pengembangan aplikasi berhasil dicatat (simulasi)."
      );
      form.resetFields();
      loadDonations();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section donasi-page">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.push("/")}
          title="Donasi Pengembangan Aplikasi"
          subTitle="Pasar Arjawinangun · Sukarela & Transparan"
          tags={<Tag color="magenta">QRIS Simulasi</Tag>}
        />

        <Alert
          type="info"
          showIcon
          icon={<QrcodeOutlined style={{ color: "#c2185b" }} />}
          style={{
            marginBottom: 16,
            background: "#fff0f5",
            borderColor: "#f8bbd0",
          }}
          message="Pasar Arjawinangun tidak melayani pembayaran transaksi belanja"
          description="Belanja barang, jasa, dan jastip dilakukan secara COD langsung antara pembeli dan pedagang/kurir. Halaman QRIS ini khusus untuk dukungan sukarela pengembangan aplikasi & server Pasar Arjawinangun (saat ini masih mode simulasi hingga kode QRIS resmi ditetapkan)."
        />

        <div className="donasi-summary-bar">
          <div className="donasi-kpi">
            <span>Total Dukungan Tercatat (Simulasi)</span>
            <strong>{formatRupiah(stats.totalAmount)}</strong>
          </div>
          <div className="donasi-kpi">
            <span>Jumlah Donatur</span>
            <strong>{stats.totalCount} orang</strong>
          </div>
          <div className="donasi-kpi">
            <span>Peruntukan</span>
            <strong>Server, Fitur &amp; UMKM</strong>
          </div>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={13}>
            <Card
              size="small"
              title="Pilih Program Pengembangan"
              className="donasi-card"
              style={{ marginBottom: 16 }}
            >
              <div className="donasi-program-list">
                {DEFAULT_PROGRAMS.map((prog) => {
                  const found = stats.byProgram.find(
                    (b) => b.program === prog.name
                  );
                  const collected = Number(found?.totalAmount || 0);
                  const percent = Math.min(
                    100,
                    Math.round((collected / prog.target) * 100)
                  );
                  const active = selectedProgram === prog.name;
                  return (
                    <button
                      key={prog.name}
                      type="button"
                      className={`donasi-program-item ${active ? "active" : ""}`}
                      onClick={() => setSelectedProgram(prog.name)}
                    >
                      <div className="donasi-program-head">
                        <span className="donasi-program-title">
                          {prog.icon} {prog.name}
                        </span>
                        {active && (
                          <CheckCircleOutlined style={{ color: "#e91e63" }} />
                        )}
                      </div>
                      <p className="donasi-program-desc">{prog.desc}</p>
                      <Progress
                        percent={percent}
                        size="small"
                        strokeColor="#e91e63"
                        showInfo={false}
                      />
                      <div className="donasi-program-meta">
                        <span>Terkumpul {formatRupiah(collected)}</span>
                        <span>Target {formatRupiah(prog.target)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card
              size="small"
              title="Konfirmasi Dukungan (Simulasi QRIS)"
              className="donasi-card"
            >
              <div style={{ marginBottom: 12 }}>
                <div className="donasi-label">Pilih Nominal</div>
                <div className="donasi-preset-grid">
                  {PRESET_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`donasi-preset-btn ${
                        amount === val ? "active" : ""
                      }`}
                      onClick={() => setAmount(val)}
                    >
                      {formatRupiah(val)}
                    </button>
                  ))}
                </div>
                <InputNumber
                  min={1000}
                  max={100000000}
                  step={5000}
                  value={amount}
                  onChange={(v) => setAmount(Number(v || 0))}
                  style={{ width: "100%", marginTop: 10 }}
                  addonBefore="Rp"
                  placeholder="Nominal lainnya"
                />
              </div>

              <Form form={form} layout="vertical" onFinish={handleSubmit}>
                <Form.Item label="Nama Donatur (opsional)" name="donorName">
                  <Input placeholder="Kosongkan untuk tampil sebagai Hamba Allah" />
                </Form.Item>
                <Form.Item label="Pesan / Saran Fitur (opsional)" name="message">
                  <Input.TextArea
                    rows={2}
                    maxLength={200}
                    placeholder="Contoh: Semoga fitur aplikasi makin membantu pedagang pasar..."
                  />
                </Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  size="large"
                  loading={submitting}
                  className="btn-shopee-solid"
                  block
                >
                  Catat Donasi Simulasi ({formatRupiah(amount || 0)})
                </Button>
              </Form>
            </Card>
          </Col>

          <Col xs={24} lg={11}>
            <Card className="qris-card" bordered>
              <div className="qris-header">
                <span className="qris-badge">QRIS</span>
                <span className="qris-sim-tag">SIMULASI</span>
              </div>
              <div className="qris-merchant">
                <strong>Pasar Arjawinangun Dev</strong>
                <span>Donasi Pengembangan Aplikasi · Cirebon</span>
              </div>

              <div className="qris-frame" aria-label="Ilustrasi QRIS simulasi">
                <svg
                  viewBox="0 0 21 21"
                  width="210"
                  height="210"
                  role="img"
                  aria-label="Kode QRIS simulasi donasi pengembangan aplikasi"
                >
                  <rect width="21" height="21" fill="#ffffff" />
                  {qrMatrix.map((row, y) =>
                    row.map((cell, x) =>
                      cell ? (
                        <rect
                          key={`${x}-${y}`}
                          x={x}
                          y={y}
                          width={1}
                          height={1}
                          fill="#1c1c1c"
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>

              <div className="qris-detail">
                <div>
                  <span>Program</span>
                  <strong>{selectedProgram}</strong>
                </div>
                <div>
                  <span>Nominal</span>
                  <strong className="qris-amount">
                    {formatRupiah(amount || 0)}
                  </strong>
                </div>
              </div>
              <p className="qris-disclaimer">
                QR ini adalah simulasi tampilan (bukan kode pembayaran aktif) dan
                tidak menarik dana nyata.
              </p>
            </Card>

            <Card
              size="small"
              title={`Riwayat Dukungan Terbaru (${stats.donations.length})`}
              style={{ marginTop: 16 }}
            >
              {stats.donations.length === 0 ? (
                <Empty description="Belum ada catatan donasi." />
              ) : (
                <div className="donasi-history-list">
                  {stats.donations.slice(0, 8).map((d) => (
                    <div key={d._id} className="donasi-history-item">
                      <div>
                        <strong>{d.donorName}</strong>
                        <div className="donasi-history-prog">{d.program}</div>
                        {d.message && (
                          <div className="donasi-history-msg">“{d.message}”</div>
                        )}
                      </div>
                      <Tag color="magenta">{formatRupiah(d.amount)}</Tag>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
};
