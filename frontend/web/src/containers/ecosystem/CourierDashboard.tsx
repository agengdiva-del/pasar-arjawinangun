import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Button,
  Card,
  Empty,
  Input,
  PageHeader,
  Steps,
  Tabs,
  message,
} from "antd";
import {
  CarOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  ReloadOutlined,
  ShopOutlined,
  UserOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import {
  claimFirebaseDeliveryTask,
  fetchFirebaseDriverDeliveries,
  getFriendlyFirestoreError,
  isOfflineFirestoreError,
  markFirebaseDeliveryCompleted,
} from "../../services/firebaseService";
import { useAuth } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import { Loading } from "../../components/Loading";
import { formatRupiah } from "../../utils/format";
import { buildSafeWhatsAppUrl } from "../../utils/share";

const { Step } = Steps;
const { TabPane } = Tabs;

const DRIVER_NAME_KEY = "pa_driver_name";
const DRIVER_PHONE_KEY = "pa_driver_phone";

function getSimpleStage(status?: string): 0 | 1 | 2 {
  const s = String(status || "siap_ambil").toLowerCase();
  if (s === "terkirim" || s === "dibayar" || s === "selesai") return 2;
  if (s === "siap_ambil" || s === "menunggu") return 0;
  return 1;
}

function getStageLabel(status?: string): string {
  const stage = getSimpleStage(status);
  if (stage === 0) return "Menunggu Pengantar";
  if (stage === 1) return "Sedang Diantar";
  return "Terkirim";
}

export const CourierDashboard: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const firebase = useFirebase();
  const auth = authState.auth;

  const [driverName, setDriverName] = useState<string>(() => {
    try {
      return localStorage.getItem(DRIVER_NAME_KEY) || auth?.name || "";
    } catch {
      return auth?.name || "";
    }
  });
  const [driverPhone, setDriverPhone] = useState<string>(() => {
    try {
      return localStorage.getItem(DRIVER_PHONE_KEY) || "";
    } catch {
      return "";
    }
  });

  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<string>("menunggu");
  const [actingId, setActingId] = useState<string>("");

  const loadTasks = useCallback(async () => {
    if (!firebase.firebaseUser) {
      setTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchFirebaseDriverDeliveries();
      setTasks(list);
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(err, "Gagal memuat daftar pengantaran.");
      if (isOfflineFirestoreError(err)) {
        message.info(msg);
      } else {
        message.error(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [firebase.firebaseUser]);

  useEffect(() => {
    if (!auth) {
      history.push("/login");
      return;
    }
    if (!driverName && auth.name) {
      setDriverName(auth.name);
    }
    loadTasks();
  }, [auth, driverName, history, loadTasks]);

  const persistDriverInfo = (nameVal: string, phoneVal: string) => {
    try {
      localStorage.setItem(DRIVER_NAME_KEY, nameVal);
      localStorage.setItem(DRIVER_PHONE_KEY, phoneVal);
    } catch {
      // Ignore storage error
    }
  };

  const handleClaim = async (task: any) => {
    const cleanName = driverName.trim() || auth?.name || "Pengantar Lokal";
    persistDriverInfo(cleanName, driverPhone.trim());
    setActingId(task._id);
    try {
      await claimFirebaseDeliveryTask(task._id, cleanName, driverPhone.trim());
      message.success("Pesanan diambil. Status: Sedang Diantar.");
      await loadTasks();
      setActiveTab("diantar");
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(err, err?.message || "Gagal mengambil tugas.");
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setActingId("");
    }
  };

  const handleMarkDelivered = async (task: any) => {
    setActingId(task._id);
    try {
      await markFirebaseDeliveryCompleted(task._id, task.orderId || task._id);
      message.success("Pesanan berhasil ditandai Terkirim.");
      await loadTasks();
      setActiveTab("terkirim");
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal menandai terkirim."
      );
      if (isOfflineFirestoreError(err)) message.info(msg);
      else message.error(msg);
    } finally {
      setActingId("");
    }
  };

  const counts = useMemo(
    () => ({
      waiting: tasks.filter((t) => getSimpleStage(t.status) === 0).length,
      onTheWay: tasks.filter((t) => getSimpleStage(t.status) === 1).length,
      delivered: tasks.filter((t) => getSimpleStage(t.status) === 2).length,
      earnings: tasks
        .filter(
          (t) =>
            getSimpleStage(t.status) === 2 &&
            t.courierId === firebase.firebaseUser?.uid
        )
        .reduce((sum, t) => sum + Number(t.fee || 0), 0),
    }),
    [firebase.firebaseUser?.uid, tasks]
  );

  const filteredTasks = useMemo(() => {
    if (activeTab === "menunggu") {
      return tasks.filter((t) => getSimpleStage(t.status) === 0);
    }
    if (activeTab === "diantar") {
      return tasks.filter((t) => getSimpleStage(t.status) === 1);
    }
    if (activeTab === "terkirim") {
      return tasks.filter((t) => getSimpleStage(t.status) === 2);
    }
    return tasks;
  }, [activeTab, tasks]);

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Pengantar (Driver)"
          subTitle="Ambil pesanan → Antar → Terkirim"
          extra={
            <Button icon={<ReloadOutlined />} onClick={loadTasks} loading={loading}>
              Muat Ulang
            </Button>
          }
        />

        <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Menunggu</span>
            <strong className="seller-kpi-value">{counts.waiting}</strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Sedang Diantar</span>
            <strong className="seller-kpi-value">{counts.onTheWay}</strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Terkirim</span>
            <strong className="seller-kpi-value">{counts.delivered}</strong>
          </div>
          <div className="seller-kpi-card">
            <span className="seller-kpi-label">Ongkos Selesai</span>
            <strong className="seller-kpi-value">
              {formatRupiah(counts.earnings)}
            </strong>
          </div>
        </div>

        <Card size="small" className="driver-identity-card">
          <div className="driver-identity-row">
            <span className="driver-identity-label">
              <CarOutlined /> Identitas Pengantar
            </span>
            <Input
              prefix={<UserOutlined />}
              placeholder="Nama driver"
              value={driverName}
              onChange={(e) => {
                setDriverName(e.target.value);
                persistDriverInfo(e.target.value, driverPhone);
              }}
              style={{ maxWidth: 220 }}
            />
            <Input
              prefix={<PhoneOutlined />}
              placeholder="No. WA driver (opsional)"
              value={driverPhone}
              onChange={(e) => {
                setDriverPhone(e.target.value);
                persistDriverInfo(driverName, e.target.value);
              }}
              style={{ maxWidth: 210 }}
            />
          </div>
        </Card>

        <Tabs activeKey={activeTab} onChange={setActiveTab} style={{ marginTop: 12 }}>
          <TabPane tab={`Menunggu (${counts.waiting})`} key="menunggu" />
          <TabPane tab={`Diantar (${counts.onTheWay})`} key="diantar" />
          <TabPane tab={`Terkirim (${counts.delivered})`} key="terkirim" />
          <TabPane tab={`Semua (${tasks.length})`} key="semua" />
        </Tabs>

        {loading ? (
          <Loading />
        ) : filteredTasks.length === 0 ? (
          <Empty description="Belum ada pesanan di tahap ini." />
        ) : (
          <div className="driver-task-list">
            {filteredTasks.map((task) => {
              const stage = getSimpleStage(task.status);
              const isMine = task.courierId === firebase.firebaseUser?.uid;
              const isUnassigned = !task.courierId || task.courierId === "unassigned";
              const shortId = String(task.orderId || task._id)
                .slice(-6)
                .toUpperCase();
              const buyerWa = buildSafeWhatsAppUrl(
                task.buyerPhone,
                `Halo ${task.buyerName || "Kak"}, saya pengantar Pasar Arjawinangun untuk pesanan #${shortId}.`
              );

              return (
                <Card key={task._id} size="small" className="driver-task-card">
                  <div className="driver-task-head">
                    <div>
                      <strong>Pesanan #{shortId}</strong>
                      <span className="driver-task-meta">
                        {" "}
                        · {getStageLabel(task.status)}
                        {task.courierName ? ` · Driver: ${task.courierName}` : ""}
                      </span>
                    </div>
                    <strong className="driver-task-fee tabular-nums">
                      Ongkos {formatRupiah(task.fee)}
                    </strong>
                  </div>

                  <Steps
                    size="small"
                    current={stage}
                    status={stage === 2 ? "finish" : "process"}
                    style={{ margin: "12px 0" }}
                  >
                    <Step title="Menunggu" />
                    <Step title="Diantar" />
                    <Step title="Terkirim" />
                  </Steps>

                  <div className="driver-route-grid">
                    <div className="driver-route-box">
                      <span className="driver-route-title">
                        <ShopOutlined /> Ambil di Toko
                      </span>
                      <strong>{task.shopName || "Toko Pasar Arjawinangun"}</strong>
                      <span className="driver-route-sub">{task.pickupLocation}</span>
                    </div>

                    <div className="driver-route-box">
                      <span className="driver-route-title">
                        <EnvironmentOutlined /> Antar ke Pembeli
                      </span>
                      <strong>{task.buyerName || "Pembeli"}</strong>
                      <span className="driver-route-sub">{task.dropoffAddress}</span>
                    </div>
                  </div>

                  <div className="driver-task-footer">
                    <div className="driver-cod-note tabular-nums">
                      Tagih COD: <strong>{formatRupiah(task.codAmount || task.fee)}</strong>
                    </div>

                    <div className="driver-task-actions">
                      {buyerWa && (
                        <a href={buyerWa} target="_blank" rel="noopener noreferrer">
                          <Button size="small" icon={<WhatsAppOutlined />}>
                            WA Pembeli
                          </Button>
                        </a>
                      )}
                      {stage === 0 && (isUnassigned || isMine) && (
                        <Button
                          type="primary"
                          className="btn-shopee-solid"
                          loading={actingId === task._id}
                          onClick={() => handleClaim(task)}
                        >
                          Ambil &amp; Mulai Antar
                        </Button>
                      )}
                      {stage === 1 && isMine && (
                        <Button
                          type="primary"
                          className="btn-shopee-solid"
                          icon={<CheckCircleOutlined />}
                          loading={actingId === task._id}
                          onClick={() => handleMarkDelivered(task)}
                        >
                          Tandai Terkirim
                        </Button>
                      )}
                      {stage === 2 && (
                        <span className="driver-done-text">
                          <CheckCircleOutlined /> Terkirim
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
