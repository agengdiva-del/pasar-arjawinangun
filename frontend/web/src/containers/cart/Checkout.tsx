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

export const Checkout: FC = () => {
  const [current, setCurrent] = useState(0);
  const [pointsToUse, setPointsToUse] = useState(0);
  const history = useHistory();

  const { cartState } = useCart();

  const next = () => {
    setCurrent(current + 1);
  };

  const prev = () => {
    setCurrent(current - 1);
  };

  useEffect(() => {
    if (cartState.totalItems === 0) {
      history.push("/cart");
    }
  }, [cartState.totalItems, history]);

  const steps = [
    { title: "Alamat Pengiriman", content: <Shipping next={next} /> },
    {
      title: "Tukar Poin (COD)",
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
      title: "Konfirmasi COD",
      content: <PlaceOrder prev={prev} pointsToUse={pointsToUse} />,
    },
  ];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.push("/cart")}
          title="Checkout Pasar Arjawinangun"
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
