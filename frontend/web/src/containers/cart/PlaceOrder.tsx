// React
import { FC, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Input,
  PageHeader,
  Radio,
  Row,
  Tag,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  StarOutlined,
  TagOutlined,
} from "@ant-design/icons";

// Redux
import {
  clearOrdersError,
  createOrderRequest,
  emptyCart,
  resetOrder,
} from "../../store/actions/actions";

// Custom Components
import { CartSummary } from "../../components/CartSummary";
import { OrderItem } from "../../components/OrderItem";

// Custom Hooks
import { useCart, useOrder } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import { shouldSkipBackendCalls } from "../../config/app";
import { applyVoucherApi } from "../../services/api";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";
import {
  createFirebaseCodOrder,
  fetchFirebaseLoyalty,
  getFriendlyFirestoreError,
  isOfflineFirestoreError,
} from "../../services/firebaseService";

const COD_PAYMENT_METHOD = "COD (Bayar di Tempat)";
const POINT_VALUE_IDR = 100;

type Props = {
  prev: () => void;
  pointsToUse?: number;
};

const SHIPPING_MODES = [
  { value: "scheduled", label: "Terjadwal (Hemat)", base: 8000, extra: 3000 },
  { value: "instant", label: "Kurir Instan (1-2 Jam)", base: 12000, extra: 4000 },
  { value: "combined", label: "Gabungan Multitoko", base: 8000, extra: 2000 },
  { value: "heavy", label: "Barang Besar (Pickup L300)", base: 25000, extra: 8000 },
  { value: "pickup", label: "Ambil Langsung di Kios", base: 0, extra: 0 },
];

export const PlaceOrder: FC<Props> = ({ prev, pointsToUse = 0 }: Props) => {
  const dispatch = useDispatch();
  const history = useHistory();

  const { cartState } = useCart();
  const { totalItems, shippingAddress, cartList, price } = cartState;

  const { orderState } = useOrder();
  const { success, errors, orders } = orderState;
  const firebase = useFirebase();

  const [shippingMode, setShippingMode] = useState("scheduled");
  const [availablePoints, setAvailablePoints] = useState<number>(0);
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discount: number;
  } | null>(null);
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [placingDirect, setPlacingDirect] = useState(false);
  const [idempotencyKey] = useState(
    () => `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    let active = true;
    fetchFirebaseLoyalty()
      .then((res) => {
        if (!active) return;
        setAvailablePoints(Math.max(0, Math.floor(Number(res?.coins || 0))));
      })
      .catch(() => {
        if (active) setAvailablePoints(0);
      });
    return () => {
      active = false;
    };
  }, []);

  const shopCount = useMemo(() => {
    const safeList = Array.isArray(cartList) ? cartList : [];
    const set = new Set(safeList.map((i) => i.shopId || i.shopName || "shop-01"));
    return Math.max(1, set.size);
  }, [cartList]);

  const itemsPrice = Number(price?.itemsPrice || 0);
  const modeMeta =
    SHIPPING_MODES.find((m) => m.value === shippingMode) || SHIPPING_MODES[0];
  const computedShipping =
    modeMeta.value === "pickup"
      ? 0
      : modeMeta.base + (shopCount - 1) * modeMeta.extra;
  const discount = appliedVoucher ? appliedVoucher.discount : 0;
  const amountBeforePoints = Math.max(0, itemsPrice + computedShipping - discount);
  const maxPointsByTotal = Math.floor(amountBeforePoints / POINT_VALUE_IDR);
  const effectivePointsUsed = Math.max(
    0,
    Math.min(Math.floor(Number(pointsToUse || 0)), availablePoints, maxPointsByTotal)
  );
  const pointsDiscount = effectivePointsUsed * POINT_VALUE_IDR;
  const finalTotal = Math.max(0, amountBeforePoints - pointsDiscount);

  const handleApplyVoucher = async () => {
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setAppliedVoucher(null);
      return;
    }
    if (shouldSkipBackendCalls()) {
      if (code === "PASAR10") {
        const disc = Math.min(20000, Math.round(itemsPrice * 0.1));
        setAppliedVoucher({ code, discount: disc });
        message.success(`Voucher ${code} aktif! Hemat ${formatRupiah(disc)}.`);
      } else if (code === "ONGKIRGRATIS") {
        setAppliedVoucher({ code, discount: computedShipping });
        message.success(`Voucher ${code} aktif! Gratis ongkir kurir.`);
      } else if (code === "HEMAT15K" && itemsPrice >= 50000) {
        setAppliedVoucher({ code, discount: 15000 });
        message.success(`Voucher ${code} aktif! Hemat Rp 15.000.`);
      } else {
        setAppliedVoucher(null);
        message.info(
          "Kode voucher tidak berlaku. Coba PASAR10, ONGKIRGRATIS, atau HEMAT15K (min. belanja Rp 50.000)."
        );
      }
      return;
    }
    setApplyingVoucher(true);
    try {
      const res = await applyVoucherApi({
        code,
        subtotal: itemsPrice,
        shippingFee: computedShipping,
      });
      setAppliedVoucher({
        code: res.data.code,
        discount: Number(res.data.discount || 0),
      });
      message.success(res.data.message || `Voucher ${code} aktif!`);
    } catch (err: any) {
      setAppliedVoucher(null);
      message.error(getCustomError(err).message);
    } finally {
      setApplyingVoucher(false);
    }
  };

  const placeOrder = async () => {
    if (shouldSkipBackendCalls()) {
      if (!firebase.firebaseUser) {
        message.info(
          "Silakan masuk dengan akun Google atau Email terlebih dahulu untuk membuat pesanan COD."
        );
        history.push("/login");
        return;
      }
      setPlacingDirect(true);
      try {
        const created = await createFirebaseCodOrder({
          id: idempotencyKey,
          itemsPrice,
          shippingPrice: computedShipping,
          discountAmount: discount,
          pointsUsed: effectivePointsUsed,
          pointsDiscount,
          totalPrice: finalTotal,
          totalItems,
          shippingCity: shippingAddress?.city || "Arjawinangun",
          shippingAddressText: [
            shippingAddress?.address,
            shippingAddress?.city,
            shippingAddress?.state,
            shippingAddress?.pincode,
          ]
            .filter(Boolean)
            .join(", "),
        });
        dispatch(emptyCart());
        message.success("Pesanan COD berhasil dibuat dan tersimpan di Firestore!");
        history.push(`/orders/${created._id}`);
      } catch (err: any) {
        const msg = getFriendlyFirestoreError(
          err,
          err?.message || "Gagal membuat pesanan COD."
        );
        if (isOfflineFirestoreError(err)) {
          message.info(msg);
        } else {
          message.error(msg);
        }
      } finally {
        setPlacingDirect(false);
      }
      return;
    }

    let searchKeyword = "";
    try {
      searchKeyword = sessionStorage.getItem("lastSearchKeyword") || "";
    } catch {
      searchKeyword = "";
    }
    dispatch(
      createOrderRequest({
        orderItems: cartList,
        totalItems,
        shippingAddress,
        paymentMethod: COD_PAYMENT_METHOD,
        pointsToUse: effectivePointsUsed,
        shippingMode,
        voucherCode: appliedVoucher?.code,
        idempotencyKey,
        itemsPrice,
        taxPrice: 0,
        shippingPrice: computedShipping,
        totalPrice: finalTotal,
        searchKeyword,
      })
    );
  };

  useEffect(() => {
    if (success) {
      message.success("Pesanan multitoko berhasil dibuat!");
      dispatch(resetOrder());
      dispatch(emptyCart());
      const createdOrder =
        Array.isArray(orders) && orders.length > 0
          ? orders[orders.length - 1]
          : null;
      if (createdOrder?._id) {
        createFirebaseCodOrder({
          id: createdOrder._id,
          itemsPrice,
          shippingPrice: computedShipping,
          discountAmount: discount,
          pointsUsed: effectivePointsUsed,
          pointsDiscount,
          totalPrice: finalTotal,
          totalItems,
          shippingCity: shippingAddress?.city || "Arjawinangun",
          shippingAddressText: [
            shippingAddress?.address,
            shippingAddress?.city,
            shippingAddress?.state,
            shippingAddress?.pincode,
          ]
            .filter(Boolean)
            .join(", "),
        }).catch(() => undefined);
        history.push(`/orders/${createdOrder._id}`);
      } else {
        history.push("/profile");
      }
    }
    if (errors.results !== null) {
      message.error(
        typeof errors.results === "string"
          ? errors.results
          : errors.results.message || "Gagal membuat pesanan"
      );
      dispatch(clearOrdersError());
    }
  }, [dispatch, errors.results, history, orders, success]);

  return (
    <Card>
      <PageHeader
        style={{ padding: "0 0 12px" }}
        title="Ringkasan Pesanan Multitoko"
        tags={<Tag color="magenta">{shopCount} Toko · Siap Dikonfirmasi</Tag>}
        extra={[
          <Button key="2" onClick={prev}>
            <ArrowLeftOutlined /> Kembali
          </Button>,
          <Button key="1" type="primary" loading={placingDirect} onClick={placeOrder}>
            Buat Pesanan <CheckCircleOutlined />
          </Button>,
        ]}
      />
      <Divider orientation="left">Alamat Pengiriman</Divider>
      <Descriptions size="small" column={2}>
        <Descriptions.Item label="Alamat">
          {shippingAddress?.address}
        </Descriptions.Item>
        <Descriptions.Item label="Kota / Kecamatan">
          {shippingAddress?.city}
        </Descriptions.Item>
        <Descriptions.Item label="Provinsi">
          {shippingAddress?.state}
        </Descriptions.Item>
        <Descriptions.Item label="Kode Pos">
          {shippingAddress?.pincode}
        </Descriptions.Item>
        <Descriptions.Item label="Sistem Transaksi">
          <Tag color="magenta">{COD_PAYMENT_METHOD}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Poin Ditukarkan">
          <Tag color={effectivePointsUsed > 0 ? "green" : "default"}>
            <StarOutlined /> {effectivePointsUsed} Poin (-{formatRupiah(pointsDiscount)})
          </Tag>
        </Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">Mode Pengiriman Kurir Lokal</Divider>
      <Radio.Group
        value={shippingMode}
        onChange={(e) => {
          setShippingMode(e.target.value);
          setAppliedVoucher(null);
        }}
        style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
      >
        {SHIPPING_MODES.map((m) => {
          const fee = m.value === "pickup" ? 0 : m.base + (shopCount - 1) * m.extra;
          return (
            <Radio.Button key={m.value} value={m.value}>
              {m.label} · {fee === 0 ? "Gratis" : formatRupiah(fee)}
            </Radio.Button>
          );
        })}
      </Radio.Group>

      <Divider orientation="left">Voucher Pasar Arjawinangun</Divider>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", maxWidth: 460 }}>
        <Input
          prefix={<TagOutlined style={{ color: "#e91e63" }} />}
          placeholder="Contoh: PASAR10 / ONGKIRGRATIS / HEMAT15K"
          value={voucherInput}
          onChange={(e) => setVoucherInput(e.target.value)}
        />
        <Button
          type="primary"
          loading={applyingVoucher}
          onClick={handleApplyVoucher}
        >
          Terapkan
        </Button>
      </div>
      {appliedVoucher && (
        <div style={{ marginTop: 8, color: "#c2185b", fontSize: 13, fontWeight: 600 }}>
          Voucher {appliedVoucher.code} aktif: Hemat {formatRupiah(appliedVoucher.discount)}
        </div>
      )}

      <Divider />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={17}>
          {(Array.isArray(cartList) ? cartList : []).map((item) => (
            <OrderItem item={item} key={item.id} />
          ))}
        </Col>
        <Col xs={24} lg={7}>
          <CartSummary
            totalItems={totalItems}
            price={{
              itemsPrice,
              taxPrice: 0,
              shippingPrice: computedShipping,
              discountAmount: discount,
              pointsUsed: effectivePointsUsed,
              pointsDiscount,
              totalPrice: finalTotal,
            }}
          />
        </Col>
      </Row>
    </Card>
  );
};
