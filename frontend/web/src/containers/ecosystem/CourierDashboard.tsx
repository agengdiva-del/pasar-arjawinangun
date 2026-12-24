import { FC, useEffect, useMemo, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  PageHeader,
  Steps,
  Switch,
  Tabs,
  Tag,
  message,
} from "antd";
import {
  CarOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  ShopOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import {
  advanceFirebaseDeliveryStatus,
  CourierStage,
} from "../../services/firebaseService";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";
import { buildSafeWhatsAppUrl } from "../../utils/share";

const { Step } = Steps;
const { TabPane } = Tabs;

const DELIVERY_STEPS = [
  { key: "siap_ambil", label: "Ambil Pesanan", actionLabel: "Ambil Pesanan (Menuju Toko)", next: "menuju_toko" },
  { key: "menuju_toko", label: "Menuju Toko", actionLabel: "Sudah Ambil di Toko", next: "diambil_toko" },
  { key: "diambil_toko", label: "Ambil di Toko", actionLabel: "Mulai Antar Pesanan", next: "diantar" },
  { key: "diantar", label: "Antar Pesanan", actionLabel: "Tandai Sudah Sampai", next: "sudah_sampai" },
  { key: "sudah_sampai", label: "Sudah Sampai", actionLabel: "Konfirmasi Dibayar (COD)", next: "dibayar" },
  { key: "dibayar", label: "Dibayar", actionLabel: "", next: "" },
] as const;

const STATUS_INDEX: Record<string, number> = {
  siap_ambil: 0,
  menuju_toko: 1,
  diambil_toko: 2,
  diambil: 2,
  diantar: 3,
  sudah_sampai: 4,
  dibayar: 5,
  selesai: 5,
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  siap_ambil: { label: "MENUNGGU DIAMBIL", color: "gold" },
  menuju_toko: { label: "MENUJU TOKO", color: "blue" },
  diambil_toko: { label: "DIAMBIL DI TOKO", color: "cyan" },
  diantar: { label: "SEDANG DIANTAR", color: "purple" },
  sudah_sampai: { label: "SUDAH SAMPAI", color: "magenta" },
  dibayar: { label: "DIBAYAR (SELESAI)", color: "green" },
};

export const CourierDashboard: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const [courier, setCourier] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState("semua");
  const [updatingId, setUpdatingId] = useState<string>("");

  const loadTasks = () => {
    API.fetchCourierTasks()
      .then((res: any) => {
        setCourier(res?.data?.courier || null);
        setTasks(Array.isArray(res?.data?.tasks) ? res.data.tasks : []);
      })
      .catch((err: any) => message.error(getCustomError(err).message));
  };

  useEffect(() => {
    if (!authState.auth) {
      history.push("/login");
      return;
    }
    loadTasks();
  }, [authState.auth, history]);

  const handleToggleOnline = async (checked: boolean) => {
    if (!courier) return;
    try {
      const res = await API.updateCourierStatusApi(courier._id, checked);
      setCourier(res.data);
      message.success(checked ? "Status kurir: ONLINE" : "Status kurir: OFFLINE");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const updateTask = async (taskId: string, nextStatus: string) => {
    setUpdatingId(taskId);
    try {
      const proof =
        proofNotes[taskId] ||
        (nextStatus === "dibayar"
          ? "Pesanan diserahkan & pembayaran COD diterima tunai."
          : nextStatus === "sudah_sampai"
          ? "Kurir tiba di alamat pembeli."
          : undefined);
      await API.updateDeliveryTaskApi(taskId, {
        status: nextStatus,
        proofNote: proof,
      });
      advanceFirebaseDeliveryStatus(
        taskId,
        nextStatus as CourierStage,
        proof
      ).catch(() => undefined);
      const label = STATUS_META[nextStatus]?.label || nextStatus;
      message.success(`Status diperbarui: ${label}`);
      loadTasks();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setUpdatingId("");
    }
  };

  const counts = useMemo(() => {
    return {
      waiting: tasks.filter((t) => t.status === "siap_ambil").length,
      active: tasks.filter(
        (t) =>
          t.status !== "siap_ambil" &&
          t.status !== "dibayar" &&
          t.status !== "selesai"
      ).length,
      paid: tasks.filter((t) => t.status === "dibayar" || t.status === "selesai").length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (activeTab === "menunggu") return tasks.filter((t) => t.status === "siap_ambil");
    if (activeTab === "berjalan") {
      return tasks.filter(
        (t) =>
          t.status !== "siap_ambil" &&
          t.status !== "dibayar" &&
          t.status !== "selesai"
      );
    }
    if (activeTab === "dibayar") {
      return tasks.filter((t) => t.status === "dibayar" || t.status === "selesai");
    }
    return tasks;
  }, [activeTab, tasks]);

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Dashboard Kurir Lokal"
          subTitle={
            courier
              ? `${courier.name} · ${courier.vehicle} (${courier.plateNumber})`
              : "Alur pengantaran COD Pasar Arjawinangun"
          }
          extra={
            courier && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <CarOutlined style={{ color: "#e91e63" }} />
                <span>{courier.isOnline ? "Online" : "Offline"}</span>
                <Switch checked={courier.isOnline} onChange={handleToggleOnline} />
              </span>
            )
          }
        />

        <Alert
          type="info"
          showIcon
          style={{
            marginBottom: 14,
            background: "#fff0f5",
            borderColor: "#f8bbd0",
          }}
          message="Alur Tugas Pengantaran COD (6 Tahap)"
          description="Ambil Pesanan → Menuju Toko → Ambil di Toko → Antar Pesanan → Sudah Sampai → Dibayar. Tagih pembayaran tunai COD sesuai nominal tertera dan serahkan kembali ke pedagang/toko."
        />

        {courier && (
          <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Menunggu Diambil</span>
              <strong className="seller-kpi-value">{counts.waiting}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Dalam Pengantaran</span>
              <strong className="seller-kpi-value">{counts.active}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Sudah Dibayar</span>
              <strong className="seller-kpi-value">{counts.paid}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Total Pendapatan Ongkos</span>
              <strong className="seller-kpi-value">
                {formatRupiah(courier.totalEarnings)}
              </strong>
            </div>
          </div>
        )}

        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab={`Semua (${tasks.length})`} key="semua" />
          <TabPane tab={`Ambil Pesanan (${counts.waiting})`} key="menunggu" />
          <TabPane tab={`Sedang Berjalan (${counts.active})`} key="berjalan" />
          <TabPane tab={`Dibayar / Selesai (${counts.paid})`} key="dibayar" />
        </Tabs>

        {filteredTasks.length === 0 ? (
          <Card>
            <Empty description="Belum ada tugas pengantaran di tahap ini." />
          </Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {filteredTasks.map((task) => {
              const stepIdx = STATUS_INDEX[task.status] ?? 0;
              const stepInfo = DELIVERY_STEPS[stepIdx] || DELIVERY_STEPS[0];
              const meta = STATUS_META[task.status] || {
                label: String(task.status).toUpperCase(),
                color: "magenta",
              };
              const isPaid = stepIdx >= 5;
              const shopWa = buildSafeWhatsAppUrl(
                task.shopPhone,
                `Halo ${task.shopName || "Toko"}, saya kurir Pasar Arjawinangun menuju toko untuk mengambil pesanan #${String(task.orderId).slice(-6).toUpperCase()}.`
              );
              const buyerWa = buildSafeWhatsAppUrl(
                task.buyerPhone,
                `Halo ${task.buyerName || "Kak"}, saya kurir Pasar Arjawinangun sedang mengantar pesanan #${String(task.orderId).slice(-6).toUpperCase()}.`
              );

              return (
                <Card
                  key={task._id}
                  size="small"
                  style={{ borderColor: isPaid ? "#b7eb8f" : "#f8bbd0" }}
                  title={
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <span>
                        Pesanan <strong>#{String(task.orderId).slice(-6).toUpperCase()}</strong>{" "}
                        <Tag>{String(task.shippingMode || "instant").toUpperCase()}</Tag>
                      </span>
                      <Tag color={meta.color}>{meta.label}</Tag>
                    </div>
                  }
                >
                  <div style={{ marginBottom: 14, overflowX: "auto", paddingBottom: 4 }}>
                    <Steps
                      size="small"
                      current={stepIdx}
                      status={isPaid ? "finish" : "process"}
                    >
                      {DELIVERY_STEPS.map((s) => (
                        <Step key={s.key} title={s.label} />
                      ))}
                    </Steps>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 10,
                      marginBottom: 12,
                      fontSize: 13,
                    }}
                  >
                    <div style={{ background: "#fafafa", padding: 10, borderRadius: 6 }}>
                      <div style={{ fontWeight: 700, color: "#c2185b", marginBottom: 3 }}>
                        <ShopOutlined /> Ambil di Toko
                      </div>
                      <div>{task.shopName || "Toko Pasar Arjawinangun"}</div>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        {task.pickupLocation}
                      </div>
                      {shopWa && (
                        <a href={shopWa} target="_blank" rel="noopener noreferrer">
                          <Button
                            size="small"
                            icon={<WhatsAppOutlined />}
                            style={{ marginTop: 6, color: "#15803d", borderColor: "#86efac" }}
                          >
                            WA Toko
                          </Button>
                        </a>
                      )}
                    </div>

                    <div style={{ background: "#fafafa", padding: 10, borderRadius: 6 }}>
                      <div style={{ fontWeight: 700, color: "#1d4ed8", marginBottom: 3 }}>
                        <EnvironmentOutlined /> Antar ke Pembeli
                      </div>
                      <div>{task.buyerName || "Pembeli Lokal"}</div>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        {task.dropoffAddress}
                      </div>
                      {buyerWa && (
                        <a href={buyerWa} target="_blank" rel="noopener noreferrer">
                          <Button
                            size="small"
                            icon={<WhatsAppOutlined />}
                            style={{ marginTop: 6, color: "#15803d", borderColor: "#86efac" }}
                          >
                            WA Pembeli
                          </Button>
                        </a>
                      )}
                    </div>

                    <div style={{ background: "#fff0f5", padding: 10, borderRadius: 6 }}>
                      <div style={{ fontSize: 12, color: "#666" }}>Ongkos Kurir</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#e91e63" }}>
                        {formatRupiah(task.fee)}
                      </div>
                      <div style={{ fontSize: 12, color: "#444", marginTop: 4 }}>
                        Tagih COD:{" "}
                        <strong>
                          {formatRupiah(task.codAmount || task.fee)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {!isPaid ? (
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <Input
                        style={{ flex: 1, minWidth: 200 }}
                        placeholder="Catatan serah terima / bukti bayar COD (opsional)"
                        value={proofNotes[task._id] || ""}
                        onChange={(e) =>
                          setProofNotes((p) => ({ ...p, [task._id]: e.target.value }))
                        }
                      />
                      <Button
                        type="primary"
                        className="btn-shopee-solid"
                        loading={updatingId === task._id}
                        onClick={() => updateTask(task._id, stepInfo.next)}
                      >
                        {stepInfo.actionLabel}
                      </Button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12.5, color: "#389e0d", fontWeight: 600 }}>
                      <CheckCircleOutlined /> Selesai &amp; Dibayar COD
                      {task.proofNote ? ` — ${task.proofNote}` : ""}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
