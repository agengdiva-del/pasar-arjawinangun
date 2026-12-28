// React
import { FC } from "react";
import { useDispatch } from "react-redux";

// UI Library
import { Button, Card, Form, Input } from "antd";
import {
  ArrowRightOutlined,
  CarOutlined,
  PhoneOutlined,
  ShopOutlined,
} from "@ant-design/icons";

// Redux
import { saveAddress } from "../../store/actions/actions";

// Custom Hooks
import { useCart } from "../../hooks/useCart";
import type { DeliveryMethod } from "./Checkout";

type Address = {
  address: string;
  city: string;
  state: string;
  pincode: string;
  buyerPhone?: string;
};

type Props = {
  next: () => void;
  deliveryMethod: DeliveryMethod;
  setDeliveryMethod: (val: DeliveryMethod) => void;
  buyerPhone: string;
  setBuyerPhone: (val: string) => void;
};

export const Shipping: FC<Props> = ({
  next,
  deliveryMethod,
  setDeliveryMethod,
  buyerPhone,
  setBuyerPhone,
}: Props) => {
  const dispatch = useDispatch();
  const { cartState } = useCart();
  const { shippingAddress } = cartState;

  const isPickup = deliveryMethod === "pickup";

  const onFinish = (values: Address) => {
    const cleanPhone = String(values.buyerPhone || "").trim();
    setBuyerPhone(cleanPhone);

    dispatch(
      saveAddress({
        address: isPickup
          ? String(values.address || "Ambil langsung di toko").trim()
          : String(values.address || "").trim(),
        city: String(values.city || "Arjawinangun").trim(),
        state: String(values.state || "Jawa Barat").trim(),
        pincode: String(values.pincode || "45162").trim(),
      })
    );
    next();
  };

  return (
    <Card className="shipping" title="Pilih Cara Terima Pesanan">
      <div className="delivery-choice-grid" role="radiogroup" aria-label="Metode pengambilan">
        <button
          type="button"
          className={`delivery-choice-card ${isPickup ? "active" : ""}`}
          onClick={() => setDeliveryMethod("pickup")}
        >
          <span className="delivery-choice-icon">
            <ShopOutlined />
          </span>
          <span className="delivery-choice-copy">
            <strong>Ambil Sendiri di Toko</strong>
            <span>Gratis · Tanpa pengantar</span>
          </span>
          <span className="delivery-choice-price tabular-nums">Rp 0</span>
        </button>

        <button
          type="button"
          className={`delivery-choice-card ${!isPickup ? "active" : ""}`}
          onClick={() => setDeliveryMethod("delivery")}
        >
          <span className="delivery-choice-icon">
            <CarOutlined />
          </span>
          <span className="delivery-choice-copy">
            <strong>Dikirim Pengantar</strong>
            <span>Wajib ada driver lokal</span>
          </span>
          <span className="delivery-choice-price tabular-nums">Rp 10.000</span>
        </button>
      </div>

      <Form
        name="shipping_form"
        layout="vertical"
        style={{ marginTop: 18 }}
        initialValues={{
          address: shippingAddress?.address || "",
          city: shippingAddress?.city || "Arjawinangun, Kab. Cirebon",
          state: shippingAddress?.state || "Jawa Barat",
          pincode: shippingAddress?.pincode || "45162",
          buyerPhone: buyerPhone || "",
        }}
        onFinish={onFinish}
      >
        <Form.Item
          label={isPickup ? "Nomor WhatsApp (Opsional)" : "Nomor WhatsApp Pembeli"}
          name="buyerPhone"
          rules={
            isPickup
              ? []
              : [
                  { required: true, message: "Isi nomor WhatsApp untuk dihubungi pengantar" },
                  { min: 8, message: "Nomor terlalu pendek" },
                ]
          }
        >
          <Input
            prefix={<PhoneOutlined />}
            placeholder="Contoh: 081234567890"
            maxLength={20}
          />
        </Form.Item>

        {isPickup ? (
          <Form.Item
            label="Catatan Pengambilan (Opsional)"
            name="address"
          >
            <Input placeholder="Contoh: Diambil sore jam 16.00" />
          </Form.Item>
        ) : (
          <>
            <Form.Item
              label="Alamat Lengkap Pengantaran"
              name="address"
              rules={[{ required: true, message: "Masukkan alamat pengantaran lengkap" }]}
            >
              <Input placeholder="Jalan / Blok / RT-RW / Patokan rumah" />
            </Form.Item>
            <Form.Item
              label="Kecamatan / Kota"
              name="city"
              rules={[{ required: true, message: "Masukkan kecamatan atau kota" }]}
            >
              <Input placeholder="Arjawinangun, Kab. Cirebon" />
            </Form.Item>
          </>
        )}

        <Form.Item name="state" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="pincode" hidden>
          <Input />
        </Form.Item>

        <Button
          type="primary"
          htmlType="submit"
          block
          size="large"
          className="btn-shopee-solid"
        >
          Lanjut ke Poin &amp; COD <ArrowRightOutlined />
        </Button>
      </Form>
    </Card>
  );
};
