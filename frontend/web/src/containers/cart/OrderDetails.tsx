// React
import { FC, useCallback, useEffect, useState } from "react";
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
  Steps,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CarOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  WhatsAppOutlined,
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
import { useFirebase } from "../../components/FirebaseProvider";
import { shouldSkipBackendCalls } from "../../config/app";
import { createDisputeApi } from "../../services/api";
import {
  fetchFirebaseDeliveryByOrderId,
  getFriendlyFirestoreError,
  markFirebaseDeliveryCompleted,
} from "../../services/firebaseService";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";
import { buildSafeWhatsAppUrl } from "../../utils/share";

// Custom Types
import { Order, PriceSummary, Profile } from "../../store/@types";

const { Step } = Steps;

interface OrderParams {
  id: string;
}

export const OrderDetails: FC = () => {
  const { id }: OrderParams = useParams();
  const history = useHistory();
  const dispatch = useDispatch();

  const { authState } = useAuth();
  const { adminState } = useAdmin();
  const { orderState } = useOrder();
  const firebase = useFirebase();

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [submittingDispute, setSubmittingDispute] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState<any | null>(null);
  const [markingDelivered, setMarkingDelivered] = useState(false);

  const loadDeliveryInfo = useCallback(async () => {
    if (!firebase.firebaseUser || !id) return;
    const data = await fetchFirebaseDeliveryByOrderId(id);
    setDeliveryInfo(data);
  }, [firebase.firebaseUser, id]);

  useEffect(() => {
    if (!authState.auth?._id) {
      history.push("/login");
    } else {
      dispatch(orderRequest(id));
      loadDeliveryInfo();
    }
  }, [authState.auth?._id, dispatch, history, id, loadDeliveryInfo]);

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
      message.info("Laporkan kendala pesanan melalui menu Kotak Saran.");
      history.push("/kotak-saran");
      return;
    }
    setSubmittingDispute(true);
    try {
      await createDisputeApi({ orderId: id, reason: disputeReason.trim() });
      message.success("Laporan kendala terkirim.");
      setDisputeOpen(false);
      setDisputeReason("");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmittingDispute(false);
    }
  };

  const handleMarkDelivered = async () => {
    setMarkingDelivered(true);
    try {
      if (firebase.firebaseUser && deliveryInfo?._id) {
        await markFirebaseDeliveryCompleted(deliveryInfo._id, id);
        await loadDeliveryInfo();
        dispatch(orderRequest(id));
        message.success("Pesanan ditandai Terkirim.");
      } else {
        dispatch(updateOrderRequest(id));
      }
    } catch (err: any) {
      message.error(
        getFriendlyFirestoreError(err, err?.message || "Gagal memperbarui status.")
      );
    } finally {
      setMarkingDelivered(false);
    }
  };

  const EmptyOrder = () => (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          title="Pesanan Tidak Ditemukan"
          extra={
            <Button key="2" onClick={() => history.push("/")}>
              {authState.auth?.isAdmin ? <ArrowLeftOutlined /> : <ShoppingCartOutlined />}
              {authState.auth?.isAdmin ? " Kembali" : " Lanjut Belanja"}
            </Button>
          }
        />
        <div className="empty">
          <Empty description="Data pesanan tidak tersedia." />
        </div>
      </div>
    </div>
  );

  const OrderDetailView = ({
    order,
    price,
    user,
  }: {
    order: Order;
    price: PriceSummary;
    user: Profile;
  }) => {
    const isPickup =
      order.deliveryMethod === "pickup" ||
      order.shippingMode === "pickup" ||
      (Number(order.shippingPrice || 0) === 0 && !deliveryInfo);
    const driverName = deliveryInfo?.courierName || order.driverName || "";
    const driverPhone = deliveryInfo?.courierPhone || order.driverPhone || "";
    const isDelivered =
      Boolean(order.isDelivered) ||
      order.status === "selesai" ||
      deliveryInfo?.status === "terkirim" ||
      deliveryInfo?.status === "dibayar";
    const isOnTheWay =
      !isDelivered &&
      (order.status === "diantar" ||
        deliveryInfo?.status === "diantar" ||
        deliveryInfo?.status === "menuju_toko" ||
        deliveryInfo?.status === "diambil_toko" ||
        deliveryInfo?.status === "sudah_sampai");
    const stepCurrent = isDelivered ? 2 : isOnTheWay ? 1 : 0;

    const driverWa = buildSafeWhatsAppUrl(
      driverPhone,
      `Halo ${driverName || "Driver"}, saya ingin menanyakan pesanan #${order._id.slice(-6).toUpperCase()}.`
    );

    const canMarkDelivered =
      !isDelivered &&
      (Boolean(authState.auth?.isAdmin) ||
        (authState.auth?.roles || []).includes("courier") ||
        (deliveryInfo?.courierId &&
          deliveryInfo.courierId === firebase.firebaseUser?.uid));

    return (
      <div className="page-shell">
        <div className="marketplace-section">
          <PageHeader
            style={{ padding: "0 0 16px" }}
            onBack={() => history.goBack()}
            title={`Pesanan #${order._id.slice(-6).toUpperCase()}`}
            subTitle={
              isPickup ? "Ambil Sendiri di Toko · COD" : "Dikirim Pengantar · COD"
            }
            extra={[
              canMarkDelivered && (
                <Button
                  key="done"
                  type="primary"
                  className="btn-shopee-solid"
                  loading={markingDelivered}
                  onClick={handleMarkDelivered}
                >
                  <CheckCircleOutlined /> Tandai Terkirim
                </Button>
              ),
              !authState.auth?.isAdmin && (
                <Button
                  key="dsp"
                  danger
                  onClick={() => setDisputeOpen(true)}
                >
                  <ExclamationCircleOutlined /> Laporkan Kendala
                </Button>
              ),
              <Button key="shop" onClick={() => history.push("/search")}>
                <ShoppingCartOutlined /> Belanja Lagi
              </Button>,
            ].filter(Boolean)}
          />

          <Row gutter={[20, 20]}>
            <Col xs={24} lg={17}>
              <Card bordered>
                <Steps
                  size="small"
                  current={stepCurrent}
                  status={isDelivered ? "finish" : "process"}
                  style={{ marginBottom: 20 }}
                >
                  <Step title="Menunggu" />
                  <Step title={isPickup ? "Siap Diambil" : "Sedang Diantar"} />
                  <Step title={isPickup ? "Selesai" : "Terkirim"} />
                </Steps>

                <Divider orientation="left">Pengambilan &amp; Pengantar</Divider>
                <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
                  <Descriptions.Item label="Pembeli">
                    {user?.name || order.buyerName || "Pembeli Lokal"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Metode Terima">
                    {isPickup ? (
                      <span>
                        <ShopOutlined /> Ambil Sendiri di Toko
                      </span>
                    ) : (
                      <span>
                        <CarOutlined /> Dikirim Pengantar Lokal
                      </span>
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label={isPickup ? "Catatan" : "Alamat Antar"}>
                    {order.shippingAddress?.address || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Pembayaran">
                    COD (Bayar di Tempat)
                  </Descriptions.Item>
                  {!isPickup && (
                    <Descriptions.Item label="Pengantar (Driver)" span={2}>
                      {driverName ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          <strong>{driverName}</strong>
                          {driverPhone && <span>· {driverPhone}</span>}
                          {driverWa && (
                            <a href={driverWa} target="_blank" rel="noopener noreferrer">
                              <Button size="small" icon={<WhatsAppOutlined />}>
                                Hubungi Driver
                              </Button>
                            </a>
                          )}
                        </div>
                      ) : (
                        <span>Menunggu pengantar lokal mengambil pesanan</span>
                      )}
                    </Descriptions.Item>
                  )}
                  {Number(order.pointsUsed || 0) > 0 && (
                    <Descriptions.Item label="Poin Dipakai">
                      {order.pointsUsed} Poin (-{formatRupiah(order.pointsDiscount || 0)})
                    </Descriptions.Item>
                  )}
                </Descriptions>

                {Array.isArray(order.sellerOrders) && order.sellerOrders.length > 0 ? (
                  <>
                    <Divider orientation="left">
                      Rincian Toko ({order.sellerOrders.length})
                    </Divider>
                    {order.sellerOrders.map((sub) => (
                      <div key={sub.id} className="cart-shop-group" style={{ marginBottom: 12 }}>
                        <div className="cart-shop-header">
                          <span>
                            <ShopOutlined style={{ color: "#e91e63", marginRight: 6 }} />
                            <strong>{sub.shopName}</strong>
                          </span>
                          <span className="tabular-nums" style={{ fontWeight: 600 }}>
                            {formatRupiah(sub.subtotal)}
                          </span>
                        </div>
                        {sub.items.map((it) => (
                          <OrderItem item={it} key={`${sub.id}-${it.id}`} />
                        ))}
                      </div>
                    ))}
                  </>
                ) : (
                  Array.isArray(order.orderItems) &&
                  order.orderItems.length > 0 && (
                    <>
                      <Divider orientation="left">Daftar Produk</Divider>
                      {order.orderItems.map((item) => (
                        <OrderItem item={item} key={item.id} />
                      ))}
                    </>
                  )
                )}
              </Card>
            </Col>
            <Col xs={24} lg={7}>
              <CartSummary totalItems={order.totalItems} price={price} />
            </Col>
          </Row>
        </div>

        <Modal
          title="Laporkan Kendala Pesanan"
          visible={disputeOpen}
          onCancel={() => setDisputeOpen(false)}
          onOk={submitDispute}
          confirmLoading={submittingDispute}
          okText="Kirim Laporan"
          cancelText="Batal"
        >
          <Input.TextArea
            rows={4}
            placeholder="Jelaskan masalah pada pesanan..."
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
          />
        </Modal>
      </div>
    );
  };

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
