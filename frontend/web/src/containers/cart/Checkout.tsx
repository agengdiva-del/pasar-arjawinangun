// React
import { FC, useEffect, useState } from "react";
import { useHistory } from "react-router-dom";

// UI Library
import { PageHeader, Steps } from "antd";

// Custom Components
import { Shipping } from "./Shipping";
import { Payment } from "./Payment";
import { PlaceOrder } from "./PlaceOrder";

// Custom Hooks
import { useCart } from "../../hooks";

const { Step } = Steps;

export type DeliveryMethod = "pickup" | "delivery";

export const Checkout: FC = () => {
  const [current, setCurrent] = useState(0);
  const [pointsToUse, setPointsToUse] = useState(0);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("delivery");
  const [buyerPhone, setBuyerPhone] = useState("");
  const history = useHistory();

  const { cartState } = useCart();

  const next = () => {
    setCurrent((prev) => prev + 1);
  };

  const prev = () => {
    setCurrent((prev) => Math.max(0, prev - 1));
  };

  useEffect(() => {
    if (cartState.totalItems === 0) {
      history.push("/cart");
    }
  }, [cartState.totalItems, history]);

  const steps = [
    {
      title: "Pengambilan / Alamat",
      content: (
        <Shipping
          next={next}
          deliveryMethod={deliveryMethod}
          setDeliveryMethod={setDeliveryMethod}
          buyerPhone={buyerPhone}
          setBuyerPhone={setBuyerPhone}
        />
      ),
    },
    {
      title: "Poin & COD",
      content: (
        <Payment
          prev={prev}
          next={next}
          pointsToUse={pointsToUse}
          setPointsToUse={setPointsToUse}
        />
      ),
    },
    {
      title: "Konfirmasi",
      content: (
        <PlaceOrder
          prev={prev}
          pointsToUse={pointsToUse}
          deliveryMethod={deliveryMethod}
          setDeliveryMethod={setDeliveryMethod}
          buyerPhone={buyerPhone}
          setBuyerPhone={setBuyerPhone}
        />
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.push("/cart")}
          title="Checkout"
        />
        <Steps current={current} style={{ marginBottom: 24 }}>
          {steps.map((item) => (
            <Step key={item.title} title={item.title} />
          ))}
        </Steps>
        <div className="steps-content">{steps[current].content}</div>
      </div>
    </div>
  );
};
