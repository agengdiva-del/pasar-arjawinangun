// React
import { FC, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Input,
  PageHeader,
  Row,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CarOutlined,
  CheckCircleOutlined,
  PhoneOutlined,
  ShopOutlined,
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
import type { DeliveryMethod } from "./Checkout";

const COD_PAYMENT_METHOD = "COD (Bayar di Tempat)";
const POINT_VALUE_IDR = 100;
const FLAT_DELIVERY_FEE = 10000;

type Props = {
  prev: () => void;
  pointsToUse?: number;
  deliveryMethod: DeliveryMethod;
  setDeliveryMethod: (val: DeliveryMethod) => void;
  buyerPhone: string;
  setBuyerPhone: (val: string) => void;
};

export const PlaceOrder: FC<Props> = ({
  prev,
  pointsToUse = 0,
  deliveryMethod,
  setDeliveryMethod,
  buyerPhone,
  setBuyerPhone,
}: Props) => {
  const dispatch = useDispatch();
  const history = useHistory();

  const { cartState } = useCart();
  const { totalItems, shippingAddress, cartList, price } = cartState;

  const { orderState } = useOrder();
  const { success, errors, orders } = orderState;
  const firebase = useFirebase();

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

  const primaryShop = useMemo(() => {
    const safeList = Array.isArray(cartList) ? cartList : [];
    const first = safeList[0];
    return {
      shopId: first?.shopId || "",
      shopName: first?.shopName || "Toko Pasar Arjawinangun",
    };
  }, [cartList]);

  const isPickup = deliveryMethod === "pickup";
  const itemsPrice = Number(price?.itemsPrice || 0);
  const computedShipping = isPickup ? 0 : FLAT_DELIVERY_FEE;
  const discount = appliedVoucher ? appliedVoucher.discount : 0;
  const amountBeforePoints = Math.max(0, itemsPrice + computedShipping - discount);
  const maxPointsByTotal = Math.floor(amountBeforePoints / POINT_VALUE_IDR);
  const effectivePointsUsed = Math.max(
    0,
    Math.min(Math.floor(Number(pointsToUse || 0)), availablePoints, maxPointsByTotal)
  );
  const pointsDiscount = effectivePointsUsed * POINT_VALUE_IDR;
  const finalTotal = Math.max(0, amountBeforePoints - pointsDiscount);

  const formattedAddress = useMemo(
    () =>
      isPickup
        ? shippingAddress?.address || "Ambil langsung di toko"
        : [
            shippingAddress?.address,
            shippingAddress?.city,
            shippingAddress?.state,
            shippingAddress?.pincode,
          ]
            .filter(Boolean)
            .join(", "),
    [isPickup, shippingAddress]
  );

  // Keep latest order snapshot in a ref so the success effect stays clean with zero missing deps
  const latestOrderPayloadRef = useRef({
    itemsPrice,
    computedShipping,
    discount,
    effectivePointsUsed,
    pointsDiscount,
    finalTotal,
    totalItems,
    shippingCity: shippingAddress?.city || "Arjawinangun",
    formattedAddress,
    deliveryMethod,
    buyerPhone,
    shopId: primaryShop.shopId,
    shopName: primaryShop.shopName,
  });
  latestOrderPayloadRef.current = {
    itemsPrice,
    computedShipping,
    discount,
    effectivePointsUsed,
    pointsDiscount,
    finalTotal,
    totalItems,
    shippingCity: shippingAddress?.city || "Arjawinangun",
    formattedAddress,
    deliveryMethod,
    buyerPhone,
    shopId: primaryShop.shopId,
    shopName: primaryShop.shopName,
  };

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
        message.success(`Voucher ${code} aktif. Hemat ${formatRupiah(disc)}.`);
      } else if (code === "ONGKIRGRATIS" && !isPickup) {
        setAppliedVoucher({ code, discount: computedShipping });
        message.success(`Voucher ${code} aktif. Gratis ongkir pengantar.`);
      } else if (code === "HEMAT15K" && itemsPrice >= 50000) {
        setAppliedVoucher({ code, discount: 15000 });
        message.success(`Voucher ${code} aktif. Hemat Rp 15.000.`);
      } else {
        setAppliedVoucher(null);
        message.info("Kode tidak berlaku. Coba PASAR10, ONGKIRGRATIS, atau HEMAT15K.");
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
      message.success(res.data.message || `Voucher ${code} aktif.`);
    } catch (err: any) {
      setAppliedVoucher(null);
      message.error(getCustomError(err).message);
    } finally {
      setApplyingVoucher(false);
    }
  };

  const placeOrder = async () => {
    if (!isPickup && !shippingAddress?.address?.trim()) {
      message.warning("Isi alamat lengkap terlebih dahulu untuk pengiriman.");
      prev();
      return;
    }
    if (!isPickup && !buyerPhone.trim()) {
      message.warning("Isi nomor WhatsApp agar pengantar bisa menghubungi Anda.");
      return;
    }

    if (shouldSkipBackendCalls()) {
      if (!firebase.firebaseUser) {
        message.info("Silakan masuk terlebih dahulu untuk membuat pesanan COD.");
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
          shippingAddressText: formattedAddress,
          deliveryMethod,
          buyerPhone: buyerPhone.trim(),
          shopId: primaryShop.shopId,
          shopName: primaryShop.shopName,
        });
        dispatch(emptyCart());
        message.success(
          isPickup
            ? "Pesanan dibuat! Silakan ambil langsung di toko."
            : "Pesanan dibuat! Menunggu pengantar mengambil pesanan."
        );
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
        shippingMode: isPickup ? "pickup" : "delivery",
        deliveryMethod,
        buyerPhone: buyerPhone.trim(),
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
      message.success("Pesanan COD berhasil dibuat!");
      dispatch(resetOrder());
      dispatch(emptyCart());
      const createdOrder =
        Array.isArray(orders) && orders.length > 0
          ? orders[orders.length - 1]
          : null;
      if (createdOrder?._id) {
        const snap = latestOrderPayloadRef.current;
        createFirebaseCodOrder({
          id: createdOrder._id,
          itemsPrice: snap.itemsPrice,
          shippingPrice: snap.computedShipping,
          discountAmount: snap.discount,
          pointsUsed: snap.effectivePointsUsed,
          pointsDiscount: snap.pointsDiscount,
          totalPrice: snap.finalTotal,
          totalItems: snap.totalItems,
          shippingCity: snap.shippingCity,
          shippingAddressText: snap.formattedAddress,
          deliveryMethod: snap.deliveryMethod,
          buyerPhone: snap.buyerPhone.trim(),
          shopId: snap.shopId,
          shopName: snap.shopName,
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
        title="Konfirmasi Pesanan"
        subTitle={COD_PAYMENT_METHOD}
        extra={[
          <Button key="2" onClick={prev}>
            <ArrowLeftOutlined /> Kembali
          </Button>,
          <Button
            key="1"
            type="primary"
            className="btn-shopee-solid"
            loading={placingDirect}
            onClick={placeOrder}
          >
            Buat Pesanan <CheckCircleOutlined />
          </Button>,
        ]}
      />

      <Divider orientation="left">Cara Terima Barang</Divider>
      <div className="delivery-choice-grid" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`delivery-choice-card ${isPickup ? "active" : ""}`}
          onClick={() => {
            setDeliveryMethod("pickup");
            setAppliedVoucher(null);
          }}
        >
          <span className="delivery-choice-icon">
            <ShopOutlined />
          </span>
          <span className="delivery-choice-copy">
            <strong>Ambil Sendiri di Toko</strong>
            <span>Tanpa pengantar</span>
          </span>
          <span className="delivery-choice-price tabular-nums">Gratis</span>
        </button>

        <button
          type="button"
          className={`delivery-choice-card ${!isPickup ? "active" : ""}`}
          onClick={() => {
            setDeliveryMethod("delivery");
            setAppliedVoucher(null);
          }}
        >
          <span className="delivery-choice-icon">
            <CarOutlined />
          </span>
          <span className="delivery-choice-copy">
            <strong>Dikirim Pengantar</strong>
            <span>Diantar driver lokal sampai terkirim</span>
          </span>
          <span className="delivery-choice-price tabular-nums">
            {formatRupiah(FLAT_DELIVERY_FEE)}
          </span>
        </button>
      </div>

      {!isPickup && (
        <Alert
          type="info"
          showIcon
          icon={<CarOutlined style={{ color: "#c2185b" }} />}
          style={{
            marginBottom: 14,
            background: "#fff0f5",
            borderColor: "#f8bbd0",
          }}
          message="Pesanan otomatis masuk ke daftar pengantar lokal"
          description="Driver yang sedang aktif akan mengambil tugas pengantaran dan mengubah status menjadi Sedang Diantar lalu Terkirim."
        />
      )}

      <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
        <Descriptions.Item label={isPickup ? "Lokasi Ambil" : "Alamat Antar"}>
          {formattedAddress}
        </Descriptions.Item>
        <Descriptions.Item label="Nomor WhatsApp">
          <Input
            size="small"
            prefix={<PhoneOutlined />}
            placeholder="081234567890"
            value={buyerPhone}
            onChange={(e) => setBuyerPhone(e.target.value)}
            style={{ maxWidth: 220 }}
          />
        </Descriptions.Item>
        <Descriptions.Item label="Metode Bayar">
          {COD_PAYMENT_METHOD}
        </Descriptions.Item>
        <Descriptions.Item label="Poin Dipakai">
          {effectivePointsUsed > 0
            ? `${effectivePointsUsed} Poin (-${formatRupiah(pointsDiscount)})`
            : "Tidak pakai poin"}
        </Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">Voucher (Opsional)</Divider>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", maxWidth: 440 }}>
        <Input
          prefix={<TagOutlined style={{ color: "#e91e63" }} />}
          placeholder="PASAR10 / ONGKIRGRATIS / HEMAT15K"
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
