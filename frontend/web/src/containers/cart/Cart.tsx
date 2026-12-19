// React
import { FC, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import { Button, Col, Empty, PageHeader, Row, Tag } from "antd";
import {
  DeleteOutlined,
  MoneyCollectOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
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
import { formatRupiah } from "../../utils/format";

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

  const addToCartHandler = (payload: item) => {
    dispatch(addToCart(payload));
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

  const groupedByShop = useMemo(() => {
    const safeList = Array.isArray(cartList) ? cartList : [];
    const map = new Map<string, { shopName: string; items: item[]; subtotal: number }>();
    for (const it of safeList) {
      const name = it.shopName || "Toko Pasar Arjawinangun";
      const key = it.shopId || name;
      const group = map.get(key) || { shopName: name, items: [], subtotal: 0 };
      group.items.push(it);
      group.subtotal += Number(it.price || 0) * Number(it.qty || 1);
      map.set(key, group);
    }
    return Array.from(map.values());
  }, [cartList]);

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.push("/")}
          title="Keranjang Multitoko"
          subTitle={`${groupedByShop.length} toko · Pasar Arjawinangun`}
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
            {groupedByShop.length === 0 ? (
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
                {groupedByShop.map((group) => (
                  <div key={group.shopName} className="cart-shop-group">
                    <div className="cart-shop-header">
                      <span style={{ fontWeight: 700, color: "#222" }}>
                        <ShopOutlined style={{ color: "#e91e63", marginRight: 6 }} />
                        {group.shopName}
                      </span>
                      <Tag color="magenta">
                        Subtotal: {formatRupiah(group.subtotal)}
                      </Tag>
                    </div>
                    {group.items.map((it) => (
                      <OrderItem
                        item={it}
                        removeFromCart={removeFromCartHandler}
                        addToCart={addToCartHandler}
                        key={it.id}
                      />
                    ))}
                  </div>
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
