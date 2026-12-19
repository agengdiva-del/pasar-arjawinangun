// React
import { FC } from "react";
import { Link } from "react-router-dom";

// UI Library
import { Button, Card, Col, Row, Image, InputNumber } from "antd";
import { DeleteOutlined } from "@ant-design/icons";

// Custom Helpers & Types
import { CartItem as item } from "../store/@types";
import { formatRupiah, getFallbackImage } from "../utils/format";

type Props = {
  item: any;
  removeFromCart?: (id: string) => void;
  addToCart?: ({ id, name, image, price, count, qty }: item) => void;
};

export const OrderItem: FC<Props> = ({
  item,
  removeFromCart,
  addToCart,
}: Props) => {
  const { id, name, image, price, count, qty } = item;
  const imgSrc =
    !image || image === "/images/file.jpg" ? getFallbackImage() : image;

  return (
    <Card style={{ marginBottom: 12, borderColor: "#eeeeee" }}>
      <Row gutter={16} align="middle" style={{ paddingBottom: 0 }}>
        <Col xs={24} sm={5}>
          <Image
            src={imgSrc}
            alt={name}
            preview={false}
            style={{
              width: "100%",
              aspectRatio: "1 / 1",
              objectFit: "cover",
              borderRadius: 4,
            }}
            fallback={getFallbackImage()}
          />
        </Col>
        <Col xs={24} sm={19}>
          <Link to={`/product/${id}`}>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#222222" }}>
              {name}
            </div>
          </Link>
          <div
            className="tabular-nums"
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "#e91e63",
              margin: "6px 0 12px",
            }}
          >
            {formatRupiah(price)}
          </div>

          {addToCart && removeFromCart ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "#666666" }}>Jumlah:</span>
                <InputNumber
                  value={qty}
                  min={1}
                  max={Math.max(1, item.count || 10)}
                  onChange={(num: any) =>
                    addToCart({
                      id,
                      name,
                      image: imgSrc,
                      price,
                      count,
                      qty: Number(num) || 1,
                    })
                  }
                  disabled={item.count === 0}
                />
              </div>
              <Button danger onClick={() => removeFromCart(item.id)}>
                <DeleteOutlined />
                Hapus
              </Button>
            </div>
          ) : (
            <div style={{ color: "#666666" }}>Jumlah: x{qty}</div>
          )}
        </Col>
      </Row>
    </Card>
  );
};
