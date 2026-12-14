// React
import { FC } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import { Button, PageHeader, Row, Col, Empty } from "antd";
import {
  ShoppingCartOutlined,
  MoneyCollectOutlined,
  DeleteOutlined,
} from "@ant-design/icons";

// Redux
import {
  addToCart,
  emptyCart,
  removeFromCart,
} from "../../store/actions/actions";

// Custom Components
import { OrderItem } from "../../components/OrderItem";
import { CartSummary } from "../../components/CartSummary";

// Custom Hooks
import { useAuth, useCart } from "../../hooks";

// Custom Types
import { CartItem as item } from "../../store/@types";

export const Cart: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();

  const { authState } = useAuth();
  const { cartState } = useCart();
  const { cartList, price, totalItems } = cartState;

  const removeFromCartHandler = (id: string) => {
    dispatch(removeFromCart({ id }));
  };

  const addToCartHandler = ({ id, name, image, price, count, qty }: item) => {
    dispatch(addToCart({ id, name, image, price, count, qty }));
  };

  const emptyCartHandler = () => {
    dispatch(emptyCart());
  };

  const handleCheckout = () => {
    if (!authState.auth) {
      history.push("/login");
    } else {
      history.push("/checkout");
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.push("/")}
          title="Keranjang Belanja"
          subTitle="Pasar Arjawinangun"
          extra={[
            <Button key="2" onClick={() => history.push("/search")}>
              <ShoppingCartOutlined />
              Lanjut Belanja
            </Button>,
            <Button
              key="1"
              type="primary"
              onClick={handleCheckout}
              disabled={!cartList || cartList.length === 0}
            >
              <MoneyCollectOutlined />
              Checkout Sekarang
            </Button>,
          ]}
        />

        <Row gutter={[20, 20]}>
          <Col xs={24} lg={17}>
            {!Array.isArray(cartList) || cartList.length === 0 ? (
              <div className="empty">
                <Empty description="Keranjang belanja Anda masih kosong" />
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 12, textAlign: "right" }}>
                  <Button onClick={emptyCartHandler} danger>
                    <DeleteOutlined />
                    Kosongkan Keranjang
                  </Button>
                </div>
                {cartList.map((item) => (
                  <OrderItem
                    item={item}
                    removeFromCart={removeFromCartHandler}
                    addToCart={addToCartHandler}
                    key={item.id}
                  />
                ))}
              </>
            )}
          </Col>
          <Col xs={24} lg={7}>
            <CartSummary totalItems={totalItems} price={price!} />
          </Col>
        </Row>
      </div>
    </div>
  );
};
