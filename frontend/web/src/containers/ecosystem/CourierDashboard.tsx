import { FC, useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Button,
  Card,
  Empty,
  Input,
  PageHeader,
  Switch,
  Table,
  Tag,
  message,
} from "antd";
import { CarOutlined } from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

export const CourierDashboard: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const [courier, setCourier] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});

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

  const updateTask = async (taskId: string, status: string) => {
    try {
      await API.updateDeliveryTaskApi(taskId, {
        status,
        proofNote: proofNotes[taskId] || "Paket diterima dengan baik.",
      });
      message.success(`Status pengantaran diperbarui ke ${status}.`);
      loadTasks();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const columns = [
    {
      title: "Pesanan",
      dataIndex: "orderId",
      render: (id: string) => `#${String(id).slice(-6).toUpperCase()}`,
    },
    { title: "Ambil di", dataIndex: "pickupLocation" },
    { title: "Antar ke", dataIndex: "dropoffAddress" },
    {
      title: "Ongkos",
      dataIndex: "fee",
      render: (v: number) => <strong style={{ color: "#e91e63" }}>{formatRupiah(v)}</strong>,
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (s: string) => (
        <Tag color={s === "selesai" ? "green" : "magenta"}>{s.replace("_", " ").toUpperCase()}</Tag>
      ),
    },
    {
      title: "Bukti & Aksi",
      render: (row: any) => (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {row.status !== "selesai" && (
            <>
              <Input
                size="small"
                style={{ width: 150 }}
                placeholder="Catatan bukti terima"
                value={proofNotes[row._id] || ""}
                onChange={(e) =>
                  setProofNotes((p) => ({ ...p, [row._id]: e.target.value }))
                }
              />
              {row.status === "siap_ambil" && (
                <Button size="small" onClick={() => updateTask(row._id, "diambil")}>
                  Ambil
                </Button>
              )}
              {row.status === "diambil" && (
                <Button size="small" onClick={() => updateTask(row._id, "diantar")}>
                  Antar
                </Button>
              )}
              <Button
                size="small"
                type="primary"
                onClick={() => updateTask(row._id, "selesai")}
              >
                Selesai
              </Button>
            </>
          )}
          {row.status === "selesai" && (
            <span style={{ fontSize: 12, color: "#555" }}>{row.proofNote || "Terkirim"}</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Dashboard Kurir Lokal"
          subTitle={courier ? `${courier.name} · ${courier.vehicle} (${courier.plateNumber})` : ""}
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

        {courier && (
          <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Total Pengantaran</span>
              <strong className="seller-kpi-value">{courier.totalDeliveries}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Total Pendapatan</span>
              <strong className="seller-kpi-value">{formatRupiah(courier.totalEarnings)}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Tugas Aktif</span>
              <strong className="seller-kpi-value">
                {tasks.filter((t) => t.status !== "selesai").length}
              </strong>
            </div>
          </div>
        )}

        <Card title="Daftar Tugas Pengantaran">
          {tasks.length === 0 ? (
            <Empty description="Belum ada tugas pengantaran." />
          ) : (
            <Table
              columns={columns}
              dataSource={tasks}
              rowKey={(r) => r._id}
              scroll={{ x: true }}
            />
          )}
        </Card>
      </div>
    </div>
  );
};
