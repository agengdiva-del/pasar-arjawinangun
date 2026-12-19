import { FC, useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Button,
  Card,
  Empty,
  InputNumber,
  PageHeader,
  Table,
  Tag,
  message,
} from "antd";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

export const ProviderDashboard: FC = () => {
  const history = useHistory();
  const { authState } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [priceEdits, setPriceEdits] = useState<Record<string, number>>({});

  const loadBookings = () => {
    API.fetchBookings()
      .then((res: any) => setBookings(Array.isArray(res?.data) ? res.data : []))
      .catch((err: any) => message.error(getCustomError(err).message));
  };

  useEffect(() => {
    if (!authState.auth) {
      history.push("/login");
      return;
    }
    loadBookings();
  }, [authState.auth, history]);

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
    { title: "Layanan", dataIndex: "serviceTitle" },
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
      title: "Aksi",
      render: (row: any) => (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {row.status === "menunggu" && (
            <>
              <Button size="small" type="primary" onClick={() => updateStatus(row._id, "diterima")}>
                Terima
              </Button>
              <Button size="small" danger onClick={() => updateStatus(row._id, "ditolak")}>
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
            <Button size="small" type="primary" onClick={() => updateStatus(row._id, "selesai")}>
              Selesai
            </Button>
          )}
        </div>
      ),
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
          subTitle="Kelola booking, jadwal, dan konfirmasi biaya layanan warga"
        />

        <div className="seller-kpi-grid" style={{ marginBottom: 16 }}>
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
            <span className="seller-kpi-label">Pendapatan Selesai</span>
            <strong className="seller-kpi-value">{formatRupiah(completedRevenue)}</strong>
          </div>
        </div>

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
