// React
import { FC, useState } from "react";
import { useDispatch } from "react-redux";

// UI Library
import { Card, Radio, Button } from "antd";
import { ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { RadioChangeEvent } from "antd/lib/radio";

// Redux
import { savePaymentMethod } from "../../store/actions/actions";

// Custom Hooks
import { useCart } from "../../hooks";

type Props = {
  prev: () => void;
  next: () => void;
};

export const Payment: FC<Props> = ({ prev, next }: Props) => {
  const dispatch = useDispatch();

  const { cartState } = useCart();
  const { paymentMethod } = cartState;

  const [payment, setPayment] = useState(
    paymentMethod || "COD (Bayar di Tempat)"
  );

  const onChange = (e: RadioChangeEvent) => {
    setPayment(e.target.value);
  };

  const onSubmit = () => {
    dispatch(savePaymentMethod(payment));
    next();
  };

  return (
    <Card className="shipping" title="Pilih Metode Pembayaran">
      <Radio.Group onChange={onChange} value={payment} className="payment">
        <Radio value={"COD (Bayar di Tempat)"}>
          COD (Bayar di Tempat) — Khusus area Cirebon &amp; sekitarnya
        </Radio>
        <Radio value={"ShopeePay / QRIS"}>ShopeePay / QRIS Instan</Radio>
        <Radio value={"Transfer Bank / VA"}>
          Transfer Bank (BRI / BCA / Mandiri VA)
        </Radio>
      </Radio.Group>
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
        <Button onClick={prev}>
          <ArrowLeftOutlined /> Kembali
        </Button>
        <Button type="primary" onClick={onSubmit}>
          Lanjutkan <ArrowRightOutlined />
        </Button>
      </div>
    </Card>
  );
};
