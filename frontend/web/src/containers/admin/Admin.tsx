// React
import { FC, useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  PageHeader,
  Popconfirm,
  Select,
  Table,
  Tabs,
  Tag,
  message,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SwapOutlined,
} from "@ant-design/icons";

// Redux
import {
  clearAdminError,
  clearProductList,
  getOrderListRequest,
  getProductListRequest,
  getUserListRequest,
  productDeleteRequest,
  updatePrivilegeRequest,
  updateProductRequest,
  userDeleteRequest,
} from "../../store/actions/actions";

// Custom Components
import { Loading } from "../../components/Loading";
import { ProductForm } from "./ProductForm";
import { formatRupiah } from "../../utils/format";
import * as API from "../../services/api";
import { getCustomError } from "../../utils/api-helper";

// Custom Hooks
import { useAuth } from "../../hooks/useAuth";
import { useAdmin } from "../../hooks/useAdmin";
import { useProductList } from "../../hooks/useProductList";

const { TabPane } = Tabs;

export const Admin: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [visible, setVisible] = useState(false);
  const [voucherModal, setVoucherModal] = useState(false);
  const [voucherForm] = Form.useForm();
  const [Count, setCount] = useState<number | null>(null);
  const [Price, setPrice] = useState<number | null>(null);
  const [ecoOverview, setEcoOverview] = useState<any>(null);

  const { authState } = useAuth();
  const { adminState } = useAdmin();
  const { productList } = useProductList();
  const { isLoading, errors, messages, users, orders } = adminState;

  const loadEcoOverview = useCallback(() => {
    API.fetchAdminOverview()
      .then((res: any) => setEcoOverview(res?.data || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (authState.auth?.isAdmin) {
      dispatch(getUserListRequest());
      loadEcoOverview();
    } else {
      history.push("/");
    }
  }, [authState.auth?.isAdmin, dispatch, history, loadEcoOverview]);

  useEffect(() => {
    if (!productList.products) {
      dispatch(getProductListRequest());
    }
  }, [dispatch, productList.products]);

  useEffect(() => {
    if (!orders) {
      dispatch(getOrderListRequest());
    }
  }, [dispatch, orders]);

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearAdminError());
      history.push("/");
    }
  }, [dispatch, errors.results, history]);

  useEffect(() => {
    if (messages.message) {
      message.success(messages.message);
    }
  }, [messages.message]);

  const handleVerifyShop = async (id: string, isVerified: boolean) => {
    try {
      await API.adminVerifyShopApi(id, isVerified);
      message.success(isVerified ? "Toko diverifikasi!" : "Verifikasi toko dicabut.");
      loadEcoOverview();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleUpdateDispute = async (id: string, status: string) => {
    try {
      await API.adminUpdateDisputeApi(id, {
        status,
        resolution: status === "selesai" ? "Diselesaikan oleh Admin Pasar." : undefined,
      });
      message.success(`Sengketa diperbarui: ${status}`);
      loadEcoOverview();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleCreateVoucher = async (vals: any) => {
    try {
      await API.adminCreateVoucherApi(vals);
      message.success("Voucher baru berhasil dibuat!");
      setVoucherModal(false);
      voucherForm.resetFields();
      loadEcoOverview();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleModerateFeed = async (id: string, isApproved: boolean) => {
    try {
      await API.adminModerateFeedApi(id, isApproved);
      message.success(isApproved ? "Konten ditampilkan." : "Konten disembunyikan.");
      loadEcoOverview();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleUpdateFeedback = async (id: string, status: string) => {
    try {
      await API.adminUpdateFeedbackApi(id, {
        status,
        adminNote:
          status === "selesai" ? "Sudah ditinjau dan ditindaklanjuti oleh Admin Pasar." : undefined,
      });
      message.success(`Status saran diperbarui ke ${status.toUpperCase()}`);
      loadEcoOverview();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const productColumns = [
    { title: "Nama Produk", dataIndex: "name" },
    { title: "Kategori", dataIndex: "category" },
    {
      title: "Harga (Rp)",
      dataIndex: "price",
      render: (price: number) => (
        <InputNumber
          defaultValue={price}
          step={1000}
          onChange={(value: any) => setPrice(value)}
        />
      ),
    },
    {
      title: "Stok",
      dataIndex: "count",
      render: (count: number) => (
        <InputNumber defaultValue={count} onChange={(value: any) => setCount(value)} />
      ),
    },
    {
      title: "Aksi",
      render: ({ _id, count, price }: any) => (
        <div style={{ display: "flex", gap: 6 }}>
          <Popconfirm
            title="Perbarui produk ini?"
            onConfirm={() => {
              dispatch(
                updateProductRequest({
                  id: _id,
                  count: Count !== null ? Count : count,
                  price: Price !== null ? Price : price,
                })
              );
              dispatch(clearProductList());
              setCount(null);
              setPrice(null);
            }}
          >
            <Button size="small">
              <ReloadOutlined /> Simpan
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Hapus produk ini?"
            icon={<QuestionCircleOutlined style={{ color: "red" }} />}
            onConfirm={() => {
              dispatch(productDeleteRequest(_id));
              dispatch(clearProductList());
            }}
          >
            <Button size="small" danger>
              <DeleteOutlined />
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const userColumns = [
    { title: "Nama", dataIndex: "name" },
    { title: "Email", dataIndex: "email" },
    {
      title: "Peran",
      render: (u: any) => (
        <Tag color={u.isAdmin ? "magenta" : "default"}>
          {u.isAdmin ? "ADMIN" : String(u.role || "BUYER").toUpperCase()}
        </Tag>
      ),
    },
    {
      title: "Aksi",
      render: ({ _id, isAdmin }: any) => (
        <div style={{ display: "flex", gap: 6 }}>
          <Popconfirm
            title="Ubah hak admin pengguna ini?"
            onConfirm={() => dispatch(updatePrivilegeRequest({ id: _id, isAdmin: !isAdmin }))}
          >
            <Button size="small">
              <SwapOutlined /> Toggle Admin
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Hapus pengguna ini?"
            onConfirm={() => dispatch(userDeleteRequest(_id))}
          >
            <Button size="small" danger>
              <DeleteOutlined />
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const orderColumns = [
    {
      title: "ID Pesanan",
      dataIndex: "_id",
      render: (id: string) => `#${id.slice(-6).toUpperCase()}`,
    },
    {
      title: "Sistem Transaksi",
      dataIndex: "isDelivered",
      key: "codStatus",
      render: (isDelivered: boolean) =>
        isDelivered ? <Tag color="green">COD Selesai</Tag> : <Tag color="magenta">COD Langsung</Tag>,
    },
    {
      title: "Pengiriman",
      dataIndex: "isDelivered",
      render: (isDelivered: boolean) =>
        isDelivered ? <Tag color="green">Terkirim</Tag> : <Tag color="blue">Diproses</Tag>,
    },
    { title: "Jumlah", dataIndex: "totalItems" },
    {
      title: "Total",
      dataIndex: "totalPrice",
      render: (val: number) => <span className="tabular-nums">{formatRupiah(val)}</span>,
    },
    {
      title: "Detail",
      render: ({ _id }: any) => (
        <Button size="small" onClick={() => history.push(`/orders/${_id}`)}>
          Lihat
        </Button>
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Panel Admin Pasar Arjawinangun"
          extra={
            <Button type="primary" onClick={() => setVisible(!visible)}>
              <PlusOutlined /> Tambah Produk Baru
            </Button>
          }
        />

        <ProductForm visible={visible} setVisible={setVisible} />

        {ecoOverview?.stats && (
          <div className="seller-kpi-grid" style={{ marginBottom: 14 }}>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Pengguna</span>
              <strong className="seller-kpi-value">{ecoOverview.stats.users}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Toko / Pedagang</span>
              <strong className="seller-kpi-value">{ecoOverview.stats.shops}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Produk Aktif</span>
              <strong className="seller-kpi-value">{ecoOverview.stats.products}</strong>
            </div>
            <div className="seller-kpi-card">
              <span className="seller-kpi-label">Sengketa Terbuka</span>
              <strong className="seller-kpi-value">{ecoOverview.stats.disputesOpen}</strong>
            </div>
          </div>
        )}

        <Tabs defaultActiveKey="orders">
          <TabPane tab={`Pesanan (${Array.isArray(orders) ? orders.length : 0})`} key="orders">
            {isLoading ? (
              <Loading />
            ) : (
              <Table
                columns={orderColumns}
                dataSource={Array.isArray(orders) ? orders : []}
                rowKey={(o) => o._id!}
                scroll={{ x: true }}
              />
            )}
          </TabPane>

          <TabPane
            tab={`Produk (${Array.isArray(productList.products) ? productList.products.length : 0})`}
            key="products"
          >
            <Table
              columns={productColumns}
              dataSource={Array.isArray(productList.products) ? productList.products : []}
              rowKey={(p) => p._id!}
              scroll={{ x: true }}
              pagination={{ pageSize: 12 }}
            />
          </TabPane>

          <TabPane tab={`Pengguna (${Array.isArray(users) ? users.length : 0})`} key="users">
            <Table
              columns={userColumns}
              dataSource={Array.isArray(users) ? users : []}
              rowKey={(u) => u._id}
              scroll={{ x: true }}
            />
          </TabPane>

          <TabPane
            tab={`Verifikasi Toko Mall (${ecoOverview?.shops?.length || 0})`}
            key="shops"
          >
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.shops || []}
              columns={[
                { title: "Nama Toko", dataIndex: "name" },
                { title: "Kategori", dataIndex: "categoryName" },
                { title: "Lokasi", dataIndex: "blockLocation" },
                {
                  title: "Status Toko Mall",
                  render: (s: any) => (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {s.isVerified && s.tier === "Mall" ? (
                        <Tag color="blue">Toko Mall Terverifikasi</Tag>
                      ) : (
                        <Tag color="default">{s.tier || "Reguler"}</Tag>
                      )}
                      {s.mallRequested && !s.isVerified && (
                        <Tag color="gold">Pengajuan Mall</Tag>
                      )}
                    </div>
                  ),
                },
                {
                  title: "Aksi Admin",
                  render: (s: any) => (
                    <Button
                      size="small"
                      type={s.isVerified && s.tier === "Mall" ? "default" : "primary"}
                      onClick={() =>
                        handleVerifyShop(s._id, !(s.isVerified && s.tier === "Mall"))
                      }
                    >
                      {s.isVerified && s.tier === "Mall"
                        ? "Cabut Mall"
                        : "Verifikasi Jadi Mall"}
                    </Button>
                  ),
                },
              ]}
            />
          </TabPane>

          <TabPane
            tab={`Jastip (${ecoOverview?.jastipRequests?.length || 0})`}
            key="jastip"
          >
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.jastipRequests || []}
              columns={[
                { title: "Pembeli", dataIndex: "buyerName" },
                { title: "Titipan", dataIndex: "itemsNote" },
                { title: "Lokasi Beli", dataIndex: "pickupStore" },
                {
                  title: "Biaya COD",
                  render: (j: any) =>
                    `${formatRupiah(j.estimatedBudget)} (+${formatRupiah(j.serviceFee)})`,
                },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (st: string) => (
                    <Tag color={st === "selesai" ? "green" : "magenta"}>
                      {String(st).toUpperCase()}
                    </Tag>
                  ),
                },
              ]}
            />
          </TabPane>

          <TabPane
            tab={`Sengketa (${ecoOverview?.disputes?.length || 0})`}
            key="disputes"
          >
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.disputes || []}
              columns={[
                { title: "ID Pesanan", dataIndex: "orderId" },
                { title: "Pelapor", dataIndex: "reporterName" },
                { title: "Alasan", dataIndex: "reason" },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (st: string) => (
                    <Tag color={st === "selesai" ? "green" : "magenta"}>
                      {st.toUpperCase()}
                    </Tag>
                  ),
                },
                {
                  title: "Aksi",
                  render: (d: any) => (
                    <div style={{ display: "flex", gap: 4 }}>
                      <Button size="small" onClick={() => handleUpdateDispute(d._id, "ditinjau")}>
                        Tinjau
                      </Button>
                      <Button size="small" type="primary" onClick={() => handleUpdateDispute(d._id, "selesai")}>
                        Selesai
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </TabPane>

          <TabPane
            tab={`Voucher (${ecoOverview?.vouchers?.length || 0})`}
            key="vouchers"
          >
            <div style={{ marginBottom: 10, textAlign: "right" }}>
              <Button
                type="primary"
                className="btn-shopee-solid"
                onClick={() => setVoucherModal(true)}
              >
                + Buat Voucher Baru
              </Button>
            </div>
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.vouchers || []}
              columns={[
                { title: "Kode", dataIndex: "code", render: (c: string) => <Tag color="magenta">{c}</Tag> },
                { title: "Judul", dataIndex: "title" },
                { title: "Min Belanja", dataIndex: "minSpend", render: (v: number) => formatRupiah(v) },
                { title: "Maks Diskon", dataIndex: "maxDiscount", render: (v: number) => formatRupiah(v) },
                { title: "Terpakai", render: (v: any) => `${v.usedCount}/${v.quota}` },
              ]}
            />
          </TabPane>

          <TabPane tab="Moderasi Feed" key="feed">
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.feedItems || []}
              columns={[
                { title: "Tipe", dataIndex: "type" },
                { title: "Judul", dataIndex: "title" },
                { title: "Penulis", dataIndex: "author" },
                {
                  title: "Status",
                  render: (f: any) => (
                    <Tag color={f.isApproved ? "green" : "red"}>
                      {f.isApproved ? "Tampil" : "Disembunyikan"}
                    </Tag>
                  ),
                },
                {
                  title: "Aksi",
                  render: (f: any) => (
                    <Button
                      size="small"
                      onClick={() => handleModerateFeed(f._id, !f.isApproved)}
                    >
                      {f.isApproved ? "Sembunyikan" : "Tampilkan"}
                    </Button>
                  ),
                },
              ]}
            />
          </TabPane>

          <TabPane
            tab={`Kotak Saran (${ecoOverview?.feedbacks?.length || 0})`}
            key="feedbacks"
          >
            <Table
              rowKey={(r: any) => r._id}
              scroll={{ x: true }}
              dataSource={ecoOverview?.feedbacks || []}
              columns={[
                { title: "Pengirim", dataIndex: "senderName" },
                { title: "Kategori", dataIndex: "category", render: (c: string) => <Tag color="blue">{c}</Tag> },
                { title: "Pesan / Laporan", dataIndex: "message" },
                { title: "Kontak", dataIndex: "senderContact", render: (v: string) => v || "-" },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (st: string) => (
                    <Tag color={st === "selesai" ? "green" : st === "ditinjau" ? "gold" : "magenta"}>
                      {String(st).toUpperCase()}
                    </Tag>
                  ),
                },
                {
                  title: "Aksi",
                  render: (f: any) => (
                    <div style={{ display: "flex", gap: 4 }}>
                      <Button size="small" onClick={() => handleUpdateFeedback(f._id, "ditinjau")}>
                        Tinjau
                      </Button>
                      <Button size="small" type="primary" onClick={() => handleUpdateFeedback(f._id, "selesai")}>
                        Selesai
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </TabPane>

          <TabPane tab="Audit Log" key="audit">
            <Card size="small">
              <Table
                rowKey={(r: any) => r._id}
                scroll={{ x: true }}
                dataSource={ecoOverview?.auditLogs || []}
                columns={[
                  { title: "Waktu", dataIndex: "createdAt", render: (d: string) => d.slice(0, 19).replace("T", " ") },
                  { title: "Aktor", dataIndex: "actorName" },
                  { title: "Aksi", dataIndex: "action", render: (a: string) => <Tag color="magenta">{a}</Tag> },
                  { title: "Target", dataIndex: "target" },
                ]}
              />
            </Card>
          </TabPane>
        </Tabs>
      </div>

      <Modal
        title="Buat Voucher Pasar Baru"
        visible={voucherModal}
        onCancel={() => setVoucherModal(false)}
        footer={null}
      >
        <Form form={voucherForm} layout="vertical" onFinish={handleCreateVoucher}>
          <Form.Item label="Kode Voucher" name="code" rules={[{ required: true }]}>
            <Input placeholder="Contoh: ARJAWINANGUN20" />
          </Form.Item>
          <Form.Item label="Judul Promo" name="title" rules={[{ required: true }]}>
            <Input placeholder="Diskon Akhir Pekan" />
          </Form.Item>
          <Form.Item label="Jenis Diskon" name="discountType" initialValue="fixed">
            <Select>
              <Select.Option value="fixed">Potongan Nominal (Rp)</Select.Option>
              <Select.Option value="percent">Persentase (%)</Select.Option>
              <Select.Option value="free_shipping">Gratis Ongkir</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item label="Nilai Diskon" name="discountValue" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="Minimal Belanja (Rp)" name="minSpend" initialValue={50000}>
            <InputNumber min={0} step={5000} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="Kuota" name="quota" initialValue={100}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            Simpan Voucher
          </Button>
        </Form>
      </Modal>
    </div>
  );
};
