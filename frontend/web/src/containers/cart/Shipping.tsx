// React
import { FC, useState } from "react";
import { useDispatch } from "react-redux";

// UI Library
import { Card, Form, Input, Button } from "antd";
import { HomeOutlined, ArrowRightOutlined } from "@ant-design/icons";

// Redux
import { saveAddress } from "../../store/actions/actions";

// Custom Hooks
import { useCart } from "../../hooks/useCart";

type Address = {
  address: string;
  city: string;
  state: string;
  pincode: string;
};
type Props = {
  next: () => void;
};

export const Shipping: FC<Props> = ({ next }: Props) => {
  const dispatch = useDispatch();

  const { cartState } = useCart();
  const { shippingAddress } = cartState;

  const [address] = useState(
    shippingAddress ? shippingAddress.address : "Jl. Pahlawan No. 12, Arjawinangun"
  );
  const [city] = useState(
    shippingAddress ? shippingAddress.city : "Kab. Cirebon"
  );
  const [state] = useState(shippingAddress ? shippingAddress.state : "Jawa Barat");
  const [pincode] = useState(shippingAddress ? shippingAddress.pincode : "45162");

  const onFinish = (fullAddress: Address) => {
    dispatch(saveAddress(fullAddress));
    next();
  };

  return (
    <Card
      className="shipping"
      title={
        <span>
          <HomeOutlined /> Alamat Pengiriman
        </span>
      }
    >
      <Form
        name="shipping_form"
        initialValues={{
          address,
          city,
          state,
          pincode,
        }}
        onFinish={onFinish}
      >
        <Form.Item
          name="address"
          rules={[{ required: true, message: "Masukkan alamat lengkap Anda" }]}
        >
          <Input placeholder="Alamat Jalan / Blok / RT-RW" />
        </Form.Item>
        <Form.Item
          name="city"
          rules={[{ required: true, message: "Masukkan kecamatan / kota" }]}
        >
          <Input placeholder="Kecamatan / Kota / Kabupaten" />
        </Form.Item>
        <Form.Item
          name="state"
          rules={[{ required: true, message: "Masukkan provinsi" }]}
        >
          <Input placeholder="Provinsi" />
        </Form.Item>
        <Form.Item
          name="pincode"
          rules={[{ required: true, message: "Masukkan kode pos" }]}
        >
          <Input placeholder="Kode Pos" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" block size="large">
            Lanjut ke Pembayaran <ArrowRightOutlined />
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
};
