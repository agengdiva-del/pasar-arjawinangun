// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory, useParams } from "react-router-dom";

// UI Library
import {
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Empty,
  Input,
  Modal,
  PageHeader,
  Row,
  Tag,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckOutlined,
  ExclamationCircleOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
} from "@ant-design/icons";

// Redux
import {
  clearOrdersError,
  orderRequest,
  updateOrderRequest,
} from "../../store/actions/actions";

// Custom Components
import { OrderItem } from "../../components/OrderItem";
import { CartSummary } from "../../components/CartSummary";
import { Loading } from "../../components/Loading";

// Custom Hooks
import { useAuth, useAdmin, useOrder } from "../../hooks";
import { shouldSkipBackendCalls } from "../../config/app";
import { createDisputeApi } from "../../services/api";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

// Custom Types
import { Order, PriceSummary, Profile } from "../../store/@types";
interface OrderParams {
  id: string;
}
interface OrderDetailProps {
  order: Order;
  price: PriceSummary;
  user: Profile;
}

export const OrderDetails: FC = () => {
  const { id }: OrderParams = useParams();
  const history = useHistory();
  const dispatch = useDispatch();

  const { authState } = useAuth();
  const { adminState } = useAdmin();
  const { orderState } = useOrder();

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [submittingDispute, setSubmittingDispute] = useState(false);

  useEffect(() => {
    if (!authState.auth?._id) {
      history.push("/login");
    } else {
      dispatch(orderRequest(id));
    }
  }, [authState.auth?._id, dispatch, history, id]);

  const { order, isLoading, errors } = orderState;
  const { messages } = adminState;

  useEffect(() => {
    if (errors.results) {
      if (!(errors.results as any)?.isBackendUnavailable) {
        message.error(errors.results.message);
      }
      dispatch(clearOrdersError());
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (messages.message) {
      message.success(messages.message);
      dispatch(orderRequest(id));
    }
  }, [dispatch, id, messages.message]);

  const submitDispute = async () => {
    if (disputeReason.trim().length < 8) {
      message.warning("Jelaskan keluhan minimal 8 karakter.");
      return;
    }
    if (shouldSkipBackendCalls()) {
      setDisputeOpen(false);
      message.info(
        "Pada mode APK standalone, laporkan kendala pesanan melalui menu Kotak Saran."
      );
      history.push("/kotak-saran");
      return;
    }
    setSubmittingDispute(true);
    try {
      await createDisputeApi({ orderId: id, reason: disputeReason.trim() });
      message.success("Laporan kendala terkirim ke Admin Pasar.");
      setDisputeOpen(false);
      setDisputeReason("");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmittingDispute(false);
    }
  };

  const EmptyOrder = () => (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          title="Pesanan Tidak Ditemukan"
          extra={
            authState.auth?.isAdmin ? (
              <Button key="2" onClick={() => history.goBack()}>
                <ArrowLeftOutlined /> Kembali
              </Button>
            ) : (
              <Button key="2" onClick={() => history.push("/")}>
                <ShoppingCartOutlined /> Lanjut Belanja
              </Button>
            )
          }
        />
        <div className="empty">
          <Empty description="Data pesanan tidak tersedia." />
        </div>
      </div>
    </div>
  );

  const OrderDetailView = ({ order, price, user }: OrderDetailProps) => (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.goBack()}
          title={`Pesanan #${order._id.slice(-6).toUpperCase()}`}
          tags={[
            <Tag color="magenta" key="cod">
              COD Langsung
            </Tag>,
            order.isDelivered ? (
              <Tag color="green" key="deliv">
                Selesai / Terkirim
              </Tag>
            ) : (
              <Tag color="blue" key="pending">
                Sedang Diproses
              </Tag>
            ),
          ]}
          extra={
            authState.auth?.isAdmin
              ? [
                  <Button
                    key="2"
                    type="primary"
                    disabled={order.isDelivered === true}
                    onClick={() => dispatch(updateOrderRequest(id))}
                  >
                    <CheckOutlined /> Tandai Terkirim (COD Selesai)
                  </Button>,
                ]
              : [
                  <Button
                    key="dsp"
                    danger
                    onClick={() => setDisputeOpen(true)}
                  >
                    <ExclamationCircleOutlined /> Laporkan Kendala
                  </Button>,
                  <Button key="2" onClick={() => history.push("/search")}>
                    <ShoppingCartOutlined /> Belanja Lagi
                  </Button>,
                ]
          }
        />

        <Row gutter={[20, 20]}>
          <Col xs={24} lg={17}>
            <Card bordered>
              <Divider orientation="left">Informasi Pembeli</Divider>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Nama">
                  {user?.name || "Pelanggan Pasar Arjawinangun"}
                </Descriptions.Item>
                <Descriptions.Item label="Email">
                  {user?.email || "-"}
                </Descriptions.Item>
              </Descriptions>

              <Divider orientation="left">Pengiriman &amp; Sistem COD</Divider>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Alamat">
                  {order.shippingAddress.address}
                </Descriptions.Item>
                <Descriptions.Item label="Kota / Kec.">
                  {order.shippingAddress.city}
                </Descriptions.Item>
                <Descriptions.Item label="Mode Kurir">
                  {order.shippingMode || "scheduled"}
                </Descriptions.Item>
                <Descriptions.Item label="Sistem Transaksi">
                  <Tag color="magenta">COD Langsung (Tanpa Payment Gateway)</Tag>
                </Descriptions.Item>
                {Number(order.pointsUsed || 0) > 0 && (
                  <Descriptions.Item label="Poin Digunakan">
                    <Tag color="green">
                      {order.pointsUsed} Poin (-{formatRupiah(order.pointsDiscount || 0)})
                    </Tag>
                  </Descriptions.Item>
                )}
                {order.voucherCode && (
                  <Descriptions.Item label="Voucher">
                    <Tag color="magenta">
                      {order.voucherCode} (-{formatRupiah(order.discountAmount || 0)})
                    </Tag>
                  </Descriptions.Item>
                )}
              </Descriptions>

              {Array.isArray(order.sellerOrders) && order.sellerOrders.length > 0 && (
                <>
                  <Divider orientation="left">
                    Rincian Subpesanan per Toko ({order.sellerOrders.length})
                  </Divider>
                  {order.sellerOrders.map((sub) => (
                    <div key={sub.id} className="cart-shop-group" style={{ marginBottom: 12 }}>
                      <div className="cart-shop-header">
                        <span>
                          <ShopOutlined style={{ color: "#e91e63", marginRight: 6 }} />
                          <strong>{sub.shopName}</strong>
                        </span>
                        <Tag color="magenta">
                          {sub.status} · {formatRupiah(sub.subtotal)}
                        </Tag>
                      </div>
                      {sub.items.map((it) => (
                        <OrderItem item={it} key={`${sub.id}-${it.id}`} />
                      ))}
                    </div>
                  ))}
                </>
              )}

              {(!order.sellerOrders || order.sellerOrders.length === 0) && (
                <>
                  <Divider orientation="left">Daftar Produk</Divider>
                  {(Array.isArray(order.orderItems) ? order.orderItems : []).map(
                    (item) => (
                      <OrderItem item={item} key={item.id} />
                    )
                  )}
                </>
              )}
            </Card>
          </Col>
          <Col xs={24} lg={7}>
            <CartSummary totalItems={order.totalItems} price={price} />
          </Col>
        </Row>
      </div>

      <Modal
        title="Laporkan Kendala / Sengketa Pesanan"
        visible={disputeOpen}
        onCancel={() => setDisputeOpen(false)}
        onOk={submitDispute}
        confirmLoading={submittingDispute}
        okText="Kirim Laporan"
        cancelText="Batal"
      >
        <Input.TextArea
          rows={4}
          placeholder="Jelaskan masalah pada pesanan (misal: paket terlambat, salah ukuran, atau barang rusak)..."
          value={disputeReason}
          onChange={(e) => setDisputeReason(e.target.value)}
        />
      </Modal>
    </div>
  );

  if (isLoading) {
    return (
      <div className="page-shell">
        <Loading />
      </div>
    );
  }
  if (order !== null) {
    const price = {
      itemsPrice: order.itemsPrice,
      shippingPrice: order.shippingPrice,
      taxPrice: order.taxPrice,
      discountAmount: order.discountAmount,
      pointsUsed: order.pointsUsed,
      pointsDiscount: order.pointsDiscount,
      totalPrice: order.totalPrice,
    };
    return <OrderDetailView order={order} price={price} user={order.user!} />;
  }
  return <EmptyOrder />;
};
