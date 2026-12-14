// React
import { FC, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  Button,
  message,
  Card,
  PageHeader,
  Descriptions,
  Divider,
  Row,
  Col,
  Tag,
} from "antd";
import { ArrowLeftOutlined, CheckCircleOutlined } from "@ant-design/icons";

// Redux
import {
  createOrderRequest,
  resetOrder,
  emptyCart,
  clearOrdersError,
} from "../../store/actions/actions";

// Custom Components
import { CartSummary } from "../../components/CartSummary";
import { OrderItem } from "../../components/OrderItem";

// Custom Hooks
import { useCart, useOrder } from "../../hooks";

type Props = {
  prev: () => void;
};

export const PlaceOrder: FC<Props> = ({ prev }: Props) => {
  const dispatch = useDispatch();
  const history = useHistory();

  const { cartState } = useCart();
  const {
    totalItems,
    shippingAddress,
    paymentMethod,
    cartList,
    price,
  } = cartState;

  const { orderState } = useOrder();
  const { success, errors, orders } = orderState;

  const placeOrder = () => {
    let searchKeyword = "";
    try {
      searchKeyword = sessionStorage.getItem("lastSearchKeyword") || "";
    } catch {
      searchKeyword = "";
    }
    dispatch(
      createOrderRequest({
        orderItems: cartList,
        totalItems,
        shippingAddress,
        paymentMethod,
        itemsPrice: price?.itemsPrice,
        taxPrice: price?.taxPrice,
        shippingPrice: price?.shippingPrice,
        totalPrice: price?.totalPrice,
        searchKeyword,
      })
    );
  };

  useEffect(() => {
    if (success) {
      message.success("Pesanan berhasil dibuat!");
      dispatch(resetOrder());
      dispatch(emptyCart());
      const createdOrder =
        Array.isArray(orders) && orders.length > 0
          ? orders[orders.length - 1]
          : null;
      if (createdOrder?._id) {
        history.push(`/orders/${createdOrder._id}`);
      } else {
        history.push("/profile");
      }
    }
    if (errors.results !== null) {
      message.error(
        typeof errors.results === "string"
          ? errors.results
          : errors.results.message || "Gagal membuat pesanan"
      );
      dispatch(clearOrdersError());
    }
  }, [dispatch, errors.results, history, orders, success]);

  return (
    <Card>
      <PageHeader
        style={{ padding: "0 0 12px" }}
        title="Ringkasan Pesanan"
        tags={<Tag color="orange">Siap Dikonfirmasi</Tag>}
        extra={[
          <Button key="2" onClick={prev}>
            <ArrowLeftOutlined /> Kembali
          </Button>,
          <Button key="1" type="primary" onClick={placeOrder}>
            Buat Pesanan <CheckCircleOutlined />
          </Button>,
        ]}
      />
      <Divider orientation="left">Alamat Pengiriman</Divider>
      <Descriptions size="small" column={2}>
        <Descriptions.Item label="Alamat">
          {shippingAddress?.address}
        </Descriptions.Item>
        <Descriptions.Item label="Kota / Kecamatan">
          {shippingAddress?.city}
        </Descriptions.Item>
        <Descriptions.Item label="Provinsi">
          {shippingAddress?.state}
        </Descriptions.Item>
        <Descriptions.Item label="Kode Pos">
          {shippingAddress?.pincode}
        </Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">Pembayaran</Divider>
      <Descriptions size="small" column={2}>
        <Descriptions.Item label="Metode">{paymentMethod}</Descriptions.Item>
        <Descriptions.Item label="Status">Menunggu Konfirmasi</Descriptions.Item>
      </Descriptions>

      <Divider />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={17}>
          {(Array.isArray(cartList) ? cartList : []).map((item) => (
            <OrderItem item={item} key={item.id} />
          ))}
        </Col>
        <Col xs={24} lg={7}>
          <CartSummary totalItems={totalItems} price={price!} />
        </Col>
      </Row>
    </Card>
  );
};
