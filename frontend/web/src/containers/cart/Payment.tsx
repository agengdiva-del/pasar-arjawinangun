// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";

// UI Library
import { Alert, Button, Card, InputNumber, Switch, Tag } from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  StarOutlined,
  TruckOutlined,
} from "@ant-design/icons";

// Redux
import { savePaymentMethod } from "../../store/actions/actions";

// Custom Hooks & Services
import { useCart } from "../../hooks";
import { fetchFirebaseLoyalty } from "../../services/firebaseService";
import { formatRupiah } from "../../utils/format";

const POINT_VALUE_IDR = 100;
const COD_PAYMENT_METHOD = "COD (Bayar di Tempat)";

type Props = {
  prev: () => void;
  next: () => void;
  pointsToUse: number;
  setPointsToUse: (value: number) => void;
};

export const Payment: FC<Props> = ({
  prev,
  next,
  pointsToUse,
  setPointsToUse,
}: Props) => {
  const dispatch = useDispatch();
  const { cartState } = useCart();

  const [availablePoints, setAvailablePoints] = useState<number>(0);
  const [loadingPoints, setLoadingPoints] = useState<boolean>(true);
  const [usePoints, setUsePoints] = useState<boolean>(pointsToUse > 0);

  const itemsPrice = Number(cartState.price?.itemsPrice || 0);
  const shippingPrice = Number(cartState.price?.shippingPrice || 0);
  const estimatedSubtotal = Math.max(0, itemsPrice + shippingPrice);
  const maxByOrder = Math.floor(estimatedSubtotal / POINT_VALUE_IDR);
  const maxUsablePoints = Math.max(0, Math.min(availablePoints, maxByOrder));

  useEffect(() => {
    let active = true;
    setLoadingPoints(true);
    fetchFirebaseLoyalty()
      .then((res) => {
        if (!active) return;
        const coins = Math.max(0, Math.floor(Number(res?.coins || 0)));
        setAvailablePoints(coins);
        if (pointsToUse > coins) {
          setPointsToUse(Math.min(coins, maxByOrder));
        }
      })
      .catch(() => {
        if (active) setAvailablePoints(0);
      })
      .finally(() => {
        if (active) setLoadingPoints(false);
      });
    return () => {
      active = false;
    };
  }, [maxByOrder, pointsToUse, setPointsToUse]);

  const safePoints = usePoints
    ? Math.max(0, Math.min(Math.floor(Number(pointsToUse || 0)), maxUsablePoints))
    : 0;
  const estimatedDiscount = safePoints * POINT_VALUE_IDR;
  const estimatedCodPay = Math.max(0, estimatedSubtotal - estimatedDiscount);

  const handleToggle = (checked: boolean) => {
    setUsePoints(checked);
    if (!checked) {
      setPointsToUse(0);
    } else if (pointsToUse === 0 && maxUsablePoints > 0) {
      setPointsToUse(maxUsablePoints);
    }
  };

  const handleChangePoints = (val: number | string | null | undefined) => {
    const numeric = Math.max(0, Math.floor(Number(val || 0)));
    const clamped = Math.min(numeric, maxUsablePoints);
    setPointsToUse(clamped);
    setUsePoints(clamped > 0);
  };

  const onSubmit = () => {
    setPointsToUse(safePoints);
    dispatch(savePaymentMethod(COD_PAYMENT_METHOD));
    next();
  };

  return (
    <Card className="shipping" title="Tukar Poin &amp; Konfirmasi Sistem COD">
      <Alert
        type="info"
        showIcon
        icon={<TruckOutlined style={{ color: "#c2185b" }} />}
        style={{
          marginBottom: 18,
          backgroundColor: "#fff0f5",
          borderColor: "#f8bbd0",
        }}
        message={
          <strong style={{ color: "#c2185b" }}>
            {COD_PAYMENT_METHOD} · Tanpa Payment Gateway
          </strong>
        }
        description="Aplikasi Pasar Arjawinangun tidak memproses atau menahan dana pembayaran. Seluruh transaksi dilakukan langsung secara tunai (COD) antara pembeli dan pedagang/kurir. Anda dapat menukarkan Poin Saya untuk potongan tagihan COD."
      />

      <div
        style={{
          border: "1px solid #f8bbd0",
          background: "#fffafb",
          borderRadius: 10,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "#222" }}>
              <StarOutlined style={{ color: "#e5a013", marginRight: 6 }} />
              Gunakan Poin Saya
            </div>
            <div style={{ fontSize: 12, color: "#666", marginTop: 2 }}>
              Saldo tersedia:{" "}
              <strong style={{ color: "#c2185b" }}>
                {loadingPoints ? "Memuat..." : `${availablePoints} Poin`}
              </strong>{" "}
              (1 Poin = {formatRupiah(POINT_VALUE_IDR)})
            </div>
          </div>
          <Switch
            checked={usePoints && maxUsablePoints > 0}
            disabled={loadingPoints || maxUsablePoints === 0}
            onChange={handleToggle}
            checkedChildren="Pakai"
            unCheckedChildren="Tidak"
          />
        </div>

        {!loadingPoints && maxUsablePoints === 0 && (
          <Tag color="default">
            Belum ada poin yang dapat ditukarkan untuk pesanan ini.
          </Tag>
        )}

        {usePoints && maxUsablePoints > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 13, color: "#444" }}>Jumlah poin:</span>
              <InputNumber
                min={0}
                max={maxUsablePoints}
                value={safePoints}
                onChange={handleChangePoints}
                style={{ width: 140 }}
              />
              <Button
                size="small"
                onClick={() => {
                  setPointsToUse(0);
                  setUsePoints(false);
                }}
              >
                0 Poin
              </Button>
              <Button
                size="small"
                type="dashed"
                style={{ borderColor: "#e91e63", color: "#c2185b" }}
                onClick={() => {
                  setPointsToUse(maxUsablePoints);
                  setUsePoints(true);
                }}
              >
                Pakai Maks ({maxUsablePoints} Poin)
              </Button>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 13,
                paddingTop: 10,
                borderTop: "1px dashed #f8bbd0",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <span>
                Potongan Poin:{" "}
                <strong style={{ color: "#26aa99" }}>
                  -{formatRupiah(estimatedDiscount)}
                </strong>
              </span>
              <span>
                Perkiraan Bayar COD:{" "}
                <strong style={{ color: "#e91e63" }}>
                  {formatRupiah(estimatedCodPay)}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
        <Button onClick={prev}>
          <ArrowLeftOutlined /> Kembali
        </Button>
        <Button type="primary" onClick={onSubmit}>
          Lanjutkan ke Konfirmasi COD <ArrowRightOutlined />
        </Button>
      </div>
    </Card>
  );
};
