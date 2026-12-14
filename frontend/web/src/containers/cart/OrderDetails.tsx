// React
import { FC, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useHistory, useParams } from "react-router-dom";

// UI Library
import {
  Card,
  Button,
  PageHeader,
  Descriptions,
  Divider,
  Row,
  Col,
  Tag,
  Empty,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckOutlined,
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
      message.error(errors.results.message);
      dispatch(clearOrdersError());
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (messages.message) {
      message.success(messages.message);
      dispatch(orderRequest(id));
    }
  }, [dispatch, id, messages.message]);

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
            order.isPaid ? (
              <Tag color="green" key="paid">
                Sudah Dibayar
              </Tag>
            ) : (
              <Tag color="red" key="unpaid">
                Belum Dibayar
              </Tag>
            ),
            order.isDelivered ? (
              <Tag color="green" key="deliv">
                Terkirim
              </Tag>
            ) : (
              <Tag color="orange" key="pending">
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
                    <CheckOutlined /> Tandai Lunas &amp; Terkirim
                  </Button>,
                ]
              : [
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

              <Divider orientation="left">Alamat Pengiriman</Divider>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Alamat">
                  {order.shippingAddress.address}
                </Descriptions.Item>
                <Descriptions.Item label="Kota / Kec.">
                  {order.shippingAddress.city}
                </Descriptions.Item>
                <Descriptions.Item label="Provinsi">
                  {order.shippingAddress.state}
                </Descriptions.Item>
                <Descriptions.Item label="Kode Pos">
                  {order.shippingAddress.pincode}
                </Descriptions.Item>
              </Descriptions>

              <Divider orientation="left">Pembayaran</Divider>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="Metode">
                  {order.paymentMethod}
                </Descriptions.Item>
                <Descriptions.Item label="Status">
                  {order.isPaid ? "Lunas" : "Menunggu Pembayaran"}
                </Descriptions.Item>
              </Descriptions>

              <Divider orientation="left">Daftar Produk</Divider>
              {(Array.isArray(order.orderItems) ? order.orderItems : []).map(
                (item) => (
                  <OrderItem item={item} key={item.id} />
                )
              )}
            </Card>
          </Col>
          <Col xs={24} lg={7}>
            <CartSummary totalItems={order.totalItems} price={price} />
          </Col>
        </Row>
      </div>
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
      totalPrice: order.totalPrice,
    };
    return <OrderDetailView order={order} price={price} user={order.user!} />;
  }
  return <EmptyOrder />;
};
