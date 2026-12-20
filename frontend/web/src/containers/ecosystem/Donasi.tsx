import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Input,
  InputNumber,
  PageHeader,
  Row,
  Tag,
  message,
} from "antd";
import {
  CheckCircleOutlined,
  HeartFilled,
  QrcodeOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

const DONATION_PROGRAMS = [
  {
    key: "Santunan Anak Yatim Arjawinangun",
    desc: "Penyaluran paket kebutuhan sekolah dan pangan bagi anak yatim sekitar Pasar Arjawinangun.",
  },
  {
    key: "Bantuan Gerobak & Modal UMKM",
    desc: "Dukungan alat usaha dan modal kecil untuk pedagang pasar mikro.",
  },
  {
    key: "Musala & Kebersihan Pasar",
    desc: "Perawatan tempat ibadah, sarana air wudu, dan kebersihan lingkungan kios.",
  },
];

const PRESET_AMOUNTS = [10000, 25000, 50000, 100000];

// Deterministic visual QR matrix for the QRIS simulation card
function buildQrCells(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const outer = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = outer || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 100 < 52;
    }
  }
  return grid;
}

export const Donasi: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();

  const [program, setProgram] = useState(DONATION_PROGRAMS[0].key);
  const [amount, setAmount] = useState<number>(25000);
  const [donorName, setDonorName] = useState<string>(authState.auth?.name || "");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const [summary, setSummary] = useState<{
    totalAmount: number;
    donorCount: number;
    programs: Array<{ program: string; total: number; count: number }>;
    donations: any[];
  }>({ totalAmount: 0, donorCount: 0, programs: [], donations: [] });

  const loadDonations = useCallback(() => {
    API.fetchDonationsApi()
      .then((res: any) => {
        if (res?.data) setSummary(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const qrCells = useMemo(
    () => buildQrCells(`PASAR-ARJAWINANGUN-DONASI|${program}|${amount}`),
    [program, amount]
  );

  const handleConfirmDonation = async () => {
    if (!amount || amount < 1000) {
      message.warning("Nominal donasi minimal Rp 1.000.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.createDonationApi({
        program,
        amount,
        donorName: donorName.trim() || "Hamba Allah",
        message: note.trim(),
      });
      message.success(
        res?.data?.message || "Terima kasih! Donasi QRIS Anda tercatat."
      );
      setNote("");
      loadDonations();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section donasi-hero-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.push("/")}
          title={
            <span>
              <QrcodeOutlined style={{ color: "#e91e63", marginRight: 8 }} />
              Donasi Warga via QRIS
            </span>
          }
          subTitle="Transparansi kepedulian warga Pasar Arjawinangun"
        />

        <div className="donasi-banner">
          <div>
            <div className="donasi-banner-kicker">
              <HeartFilled /> Gerakan Peduli Pasar Arjawinangun
            </div>
            <h2 className="donasi-banner-title">
              Berbagi Mudah dengan QRIS
            </h2>
            <p className="donasi-banner-sub">
              Belanja tetap 100% COD &amp; Poin. Halaman QRIS ini khusus untuk
              program donasi sosial warga dan lingkungan pasar.
            </p>
          </div>
          <div className="donasi-banner-stats">
            <div>
              <span className="donasi-stat-label">Total Terkumpul</span>
              <strong className="donasi-stat-value">
                {formatRupiah(summary.totalAmount)}
              </strong>
            </div>
            <div>
              <span className="donasi-stat-label">Jumlah Donatur</span>
              <strong className="donasi-stat-value">
                {summary.donorCount} Orang
              </strong>
            </div>
          </div>
        </div>

        <Alert
          type="info"
          showIcon
          icon={<SafetyCertificateOutlined />}
          style={{
            marginBottom: 16,
            background: "#fff0f5",
            borderColor: "#f8bbd0",
          }}
          message="Simulasi QRIS Donasi"
          description="Kode QR di bawah ini adalah pratinjau simulasi untuk pengujian alur donasi. Sebelum menerima dana nyata, ganti dengan QRIS resmi atas nama pengurus/yayasan Pasar Arjawinangun."
        />

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={13}>
            <Card
              size="small"
              title="1. Pilih Program & Nominal Donasi"
              style={{ borderColor: "#f8bbd0" }}
            >
              <div className="donasi-program-list">
                {DONATION_PROGRAMS.map((item) => {
                  const active = program === item.key;
                  const stat = summary.programs.find(
                    (p) => p.program === item.key
                  );
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`donasi-program-card ${active ? "active" : ""}`}
                      onClick={() => setProgram(item.key)}
                    >
                      <div className="donasi-program-top">
                        <strong>{item.key}</strong>
                        {active && (
                          <CheckCircleOutlined style={{ color: "#e91e63" }} />
                        )}
                      </div>
                      <span className="donasi-program-desc">{item.desc}</span>
                      <span className="donasi-program-total">
                        Terkumpul {formatRupiah(stat?.total || 0)} ·{" "}
                        {stat?.count || 0} donasi
                      </span>
                    </button>
                  );
                })}
              </div>

              <Divider style={{ margin: "14px 0" }} />

              <div style={{ fontWeight: 700, marginBottom: 8, color: "#333" }}>
                Nominal Donasi (Rupiah)
              </div>
              <div className="donasi-preset-row">
                {PRESET_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`size-chip ${amount === val ? "active" : ""}`}
                    onClick={() => setAmount(val)}
                  >
                    {formatRupiah(val)}
                  </button>
                ))}
              </div>
              <InputNumber
                min={1000}
                step={5000}
                value={amount}
                onChange={(v) => setAmount(Number(v || 0))}
                formatter={(value) =>
                  `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                }
                parser={(value) => Number((value || "").replace(/[^\d]/g, ""))}
                style={{ width: "100%", marginTop: 10 }}
                size="large"
              />

              <div style={{ marginTop: 12 }}>
                <label className="donasi-field-label">
                  Nama Donatur (opsional)
                </label>
                <Input
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  maxLength={60}
                  placeholder="Kosongkan untuk Hamba Allah"
                />
              </div>

              <div style={{ marginTop: 10 }}>
                <label className="donasi-field-label">
                  Doa / Pesan Kebaikan (opsional)
                </label>
                <Input.TextArea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={200}
                  placeholder="Tulis doa atau harapan untuk warga pasar..."
                />
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={11}>
            <Card
              size="small"
              title="2. Scan QRIS Donasi"
              style={{ borderColor: "#f8bbd0", textAlign: "center" }}
            >
              <div className="qris-frame">
                <div className="qris-brand-bar">
                  <strong>QRIS</strong>
                  <span>Pasar Arjawinangun</span>
                </div>
                <div className="qris-merchant">{program}</div>
                <div className="qris-amount">{formatRupiah(amount)}</div>
                <div className="qris-svg-wrap">
                  <svg
                    width="196"
                    height="196"
                    viewBox="0 0 21 21"
                    shapeRendering="crispEdges"
                    role="img"
                    aria-label="Kode QRIS Simulasi Donasi Pasar Arjawinangun"
                  >
                    <rect width="21" height="21" fill="#ffffff" />
                    {qrCells.map((row, rIdx) =>
                      row.map((on, cIdx) =>
                        on ? (
                          <rect
                            key={`${rIdx}-${cIdx}`}
                            x={cIdx}
                            y={rIdx}
                            width={1}
                            height={1}
                            fill="#1f1218"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>
                <div className="qris-caption">
                  Simulasi QRIS · NMID Demo Pasar Arjawinangun
                </div>
              </div>

              <Button
                type="primary"
                size="large"
                block
                loading={submitting}
                className="btn-shopee-solid"
                style={{ marginTop: 14 }}
                onClick={handleConfirmDonation}
              >
                <HeartFilled /> Konfirmasi Sudah Donasi ({formatRupiah(amount)})
              </Button>
            </Card>
          </Col>
        </Row>

        <Card
          size="small"
          title={`Riwayat Donasi Terbaru (${summary.donations.length})`}
          style={{ marginTop: 16, borderColor: "#f8bbd0" }}
        >
          {summary.donations.length === 0 ? (
            <Empty description="Belum ada donasi tercatat." />
          ) : (
            <div className="donasi-history-list">
              {summary.donations.map((d) => (
                <div key={d._id} className="donasi-history-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: "#222" }}>
                      {d.donorName}
                      <Tag color="magenta" style={{ marginLeft: 8 }}>
                        {d.program}
                      </Tag>
                    </div>
                    {d.message && (
                      <div style={{ fontSize: 12.5, color: "#555", marginTop: 2 }}>
                        “{d.message}”
                      </div>
                    )}
                    <div style={{ fontSize: 11.5, color: "#888", marginTop: 2 }}>
                      {d.method} ·{" "}
                      {new Date(d.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                  </div>
                  <strong style={{ color: "#c2185b", whiteSpace: "nowrap" }}>
                    {formatRupiah(d.amount)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
