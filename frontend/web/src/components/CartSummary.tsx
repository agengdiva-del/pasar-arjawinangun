// React
import { FC } from "react";

// UI Library
import { Card } from "antd";

// Custom Helpers & Types
import { PriceSummary } from "../store/@types";
import { formatRupiah } from "../utils/format";

type Props = {
  totalItems: number;
  price: PriceSummary;
};

export const CartSummary: FC<Props> = ({ totalItems, price }: Props) => {
  return (
    <Card
      title="Ringkasan Belanja"
      bordered
      style={{ borderColor: "#ececec", borderRadius: 6 }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          fontSize: 14,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "#666666" }}>Total Produk</span>
          <strong className="tabular-nums">{totalItems} barang</strong>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "#666666" }}>Subtotal Produk</span>
          <span className="tabular-nums">
            {formatRupiah(price ? price.itemsPrice : 0)}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "#666666" }}>Ongkos Kirim</span>
          <span
            className="tabular-nums"
            style={{
              color:
                price && price.shippingPrice === 0 ? "#26aa99" : "#222222",
              fontWeight: 600,
            }}
          >
            {price && price.itemsPrice > 0 && price.shippingPrice === 0
              ? "Gratis Ongkir"
              : formatRupiah(price ? price.shippingPrice : 0)}
          </span>
        </div>
        {price && Number(price.discountAmount || 0) > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#666666" }}>Potongan Voucher</span>
            <span className="tabular-nums" style={{ color: "#26aa99", fontWeight: 600 }}>
              -{formatRupiah(price.discountAmount || 0)}
            </span>
          </div>
        )}
        {price && Number(price.pointsDiscount || 0) > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#666666" }}>
              Tukar Poin ({price.pointsUsed || 0} poin)
            </span>
            <span className="tabular-nums" style={{ color: "#26aa99", fontWeight: 600 }}>
              -{formatRupiah(price.pointsDiscount || 0)}
            </span>
          </div>
        )}
        <div
          style={{
            borderTop: "1px solid #f0f0f0",
            paddingTop: 12,
            marginTop: 4,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 15 }}>Total Bayar COD</span>
          <span
            className="tabular-nums"
            style={{ fontWeight: 800, fontSize: 20, color: "#e91e63" }}
          >
            {formatRupiah(price ? price.totalPrice : 0)}
          </span>
        </div>
      </div>
    </Card>
  );
};
