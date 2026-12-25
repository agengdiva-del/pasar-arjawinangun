// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useParams, useHistory } from "react-router-dom";

// UI Library
import {
  Col,
  Row,
  Empty,
  message,
  Image,
  Button,
  InputNumber,
  notification,
} from "antd";
import {
  ArrowLeftOutlined,
  FormOutlined,
  HeartFilled,
  HeartOutlined,
  MessageOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";

// Redux
import {
  addToCart,
  clearProductDetailsError,
  getProductRequest,
} from "../../store/actions/actions";

// Custom Components
import { ProductReviewForm } from "./ProductReviewForm";
import { Loading } from "../../components/Loading";
import { Rating } from "../../components/Rating";
import { formatRupiah, getFallbackImage } from "../../utils/format";
import { fetchFavorites, toggleFavoriteApi } from "../../services/api";
import { shouldSkipBackendCalls } from "../../config/app";

// Custom Hooks
import { useAuth, useProductDetail } from "../../hooks";

interface ProductParams {
  id: string;
}

export const Product: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const { id }: ProductParams = useParams();

  const [qty, setQty] = useState<number>(1);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [isFav, setIsFav] = useState(false);
  const [visible, setVisible] = useState(false);

  const { authState } = useAuth();
  const { productState } = useProductDetail();
  const { productDetail, isLoading, errors } = productState;

  useEffect(() => {
    dispatch(getProductRequest(id));
  }, [dispatch, id]);

  useEffect(() => {
    if (productDetail?.sizes && productDetail.sizes.length > 0) {
      setSelectedSize(productDetail.sizes[0]);
    } else {
      setSelectedSize("");
    }
  }, [productDetail]);

  useEffect(() => {
    if (!authState.auth || shouldSkipBackendCalls()) {
      setIsFav(false);
      return;
    }
    fetchFavorites()
      .then((res: any) => {
        const ids = Array.isArray(res?.data?.ids) ? res.data.ids : [];
        setIsFav(ids.includes(id));
      })
      .catch(() => {});
  }, [authState.auth, id]);

  useEffect(() => {
    if (productState.messages.message !== null) {
      dispatch(getProductRequest(id));
    }
  }, [dispatch, id, productState.messages.message]);

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearProductDetailsError());
    }
  }, [dispatch, errors.results]);

  const handleToggleFav = async () => {
    if (!authState.auth) {
      message.info("Masuk terlebih dahulu untuk menyimpan wishlist.");
      history.push("/login");
      return;
    }
    if (shouldSkipBackendCalls()) {
      setIsFav((prev) => !prev);
      return;
    }
    try {
      const res = await toggleFavoriteApi(id);
      setIsFav(Boolean(res?.data?.saved));
      message.success(
        res?.data?.saved ? "Disimpan ke Wishlist!" : "Dihapus dari Wishlist."
      );
    } catch {
      message.error("Gagal memperbarui wishlist.");
    }
  };

  const addToCartHandler = (goToCart = false) => {
    if (productDetail) {
      const { name, image, price, count, category, shopId, shopName, unit } =
        productDetail;
      const safeImage =
        !image || image === "/images/file.jpg"
          ? getFallbackImage(category)
          : image;
      dispatch(
        addToCart({
          id,
          name: selectedSize ? `${name} (Uk. ${selectedSize})` : name,
          image: safeImage,
          price,
          count,
          qty,
          shopId: shopId || "shop-01",
          shopName: shopName || "Toko Pasar Arjawinangun",
          unit: unit || "pcs",
          variant: selectedSize || undefined,
        })
      );

      notification.success({
        message: "Berhasil Ditambahkan ke Keranjang",
        description: `${name} (${qty}x) masuk ke keranjang Anda.`,
        placement: "bottomRight",
      });

      if (goToCart) {
        history.push("/cart");
      }
    }
  };

  const addProductReview = () => {
    if (authState.auth?._id) {
      setVisible(!visible);
    } else {
      message.warning("Silakan masuk terlebih dahulu untuk menulis ulasan");
      history.push("/login");
    }
  };

  if (isLoading) {
    return (
      <div className="page-shell">
        <Loading />
      </div>
    );
  }

  if (!productDetail) {
    return (
      <div className="page-shell">
        <div className="empty">
          <Empty description="Produk tidak ditemukan" />
        </div>
      </div>
    );
  }

  const productImg =
    !productDetail.image || productDetail.image === "/images/file.jpg"
      ? getFallbackImage(productDetail.category)
      : productDetail.image;

  const reviews = Array.isArray(productDetail.reviews)
    ? productDetail.reviews
    : [];

  const specEntries =
    productDetail.specs && typeof productDetail.specs === "object"
      ? Object.entries(productDetail.specs)
      : [];

  const chatShopQuery = `/pesan?shop=${encodeURIComponent(
    productDetail.shopId || "shop-01"
  )}&shopName=${encodeURIComponent(
    productDetail.shopName || "Toko Pasar Arjawinangun"
  )}`;

  return (
    <div className="page-shell">
      <div className="pdp-surface">
        <div className="pdp-breadcrumb">
          <button
            type="button"
            className="pdp-back-btn"
            onClick={() => history.goBack()}
          >
            <ArrowLeftOutlined />
            <span>Kembali</span>
          </button>
          <span>
            {productDetail.category} · {productDetail.brand} ·{" "}
            {productDetail.type}
          </span>
        </div>

        <Row gutter={[20, 16]}>
          <Col xs={24} md={8} lg={7}>
            <div className="pdp-media-box">
              <Image
                src={productImg}
                alt={productDetail.name}
                style={{
                  width: "100%",
                  aspectRatio: "4 / 3",
                  maxHeight: 260,
                  objectFit: "cover",
                }}
                fallback={getFallbackImage(productDetail.category)}
              />
            </div>
            <div className="pdp-media-note">
              <SafetyCertificateOutlined />
              <span>Dikirim dari Arjawinangun · Bisa COD</span>
            </div>

            <div className="pdp-shop-strip">
              <div className="pdp-shop-name">
                <ShopOutlined style={{ color: "#e91e63" }} />
                <Link
                  to={`/toko/${productDetail.user}`}
                  style={{ color: "#222222", textDecoration: "none" }}
                >
                  {productDetail.shopName || "Toko Pasar Arjawinangun"}
                </Link>
                {productDetail.shopTier &&
                  productDetail.shopTier !== "Reguler" && (
                    <span className="pdp-shop-tier">
                      · {productDetail.shopTier}
                    </span>
                  )}
              </div>
              <div className="pdp-shop-stats">
                <span>
                  Balas chat {productDetail.chatResponseRate ?? 95}% (~
                  {productDetail.chatResponseMinutes ?? 5} mnt)
                </span>
                <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                  <Link
                    to={`/toko/${productDetail.user}`}
                    style={{ color: "#e91e63", fontWeight: 600 }}
                  >
                    Kunjungi Toko &rsaquo;
                  </Link>
                  <Link
                    to={chatShopQuery}
                    style={{ color: "#c2185b", fontWeight: 600 }}
                  >
                    <MessageOutlined /> Chat / Nego
                  </Link>
                </div>
              </div>
            </div>
          </Col>

          <Col xs={24} md={16} lg={17}>
            <div className="shopee-card-category">
              {productDetail.isPromoted ? "IKLAN · " : ""}
              {productDetail.category} · {productDetail.brand}
            </div>
            <h1 className="pdp-title">{productDetail.name}</h1>

            <div className="pdp-meta-row">
              <Rating
                rating={productDetail.rating || 4.8}
                reviews={productDetail.numReviews}
              />
              <span aria-hidden="true">·</span>
              <span>{productDetail.soldCount || 0} terjual</span>
              <span aria-hidden="true">·</span>
              <span>
                {productDetail.count > 0
                  ? `Tersedia ${productDetail.count} ${productDetail.unit || "unit"}`
                  : "Stok habis"}
              </span>
            </div>

            <div className="pdp-price-box">
              {productDetail.flashSaleActive &&
                productDetail.originalPrice &&
                productDetail.originalPrice > productDetail.price && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span
                      style={{
                        background: "#e91e63",
                        color: "#fff",
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: 4,
                      }}
                    >
                      FLASH SALE -{productDetail.flashSaleDiscountPercent || 0}%
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: "#888",
                        textDecoration: "line-through",
                      }}
                    >
                      {formatRupiah(productDetail.originalPrice)}
                    </span>
                  </div>
                )}
              <div className="pdp-price-value">
                {formatRupiah(productDetail.price)}
                {productDetail.unit && (
                  <span style={{ fontSize: 14, color: "#777", fontWeight: 500 }}>
                    {" "}
                    / {productDetail.unit}
                  </span>
                )}
              </div>
              <span style={{ fontSize: 12.5, color: "#26aa99" }}>
                Gunakan kode ONGKIRGRATIS min. Rp 75.000
              </span>
            </div>

            <p className="pdp-desc">{productDetail.description}</p>

            {Array.isArray(productDetail.sizes) && productDetail.sizes.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                  Pilih Ukuran:
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {productDetail.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`size-chip ${selectedSize === sz ? "active" : ""}`}
                      onClick={() => setSelectedSize(sz)}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {specEntries.length > 0 && (
              <div className="pdp-specs-grid">
                {specEntries.map(([key, val]) => (
                  <div key={key} className="pdp-spec-item">
                    <span className="pdp-spec-key">{key}</span>
                    <span className="pdp-spec-val">{val}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pdp-buy-bar">
              <div className="pdp-qty-group">
                <span style={{ fontWeight: 600, color: "#444444" }}>
                  Kuantitas
                </span>
                <InputNumber
                  size="middle"
                  disabled={productDetail.count === 0}
                  value={qty}
                  min={1}
                  max={Math.max(1, productDetail.count)}
                  onChange={(num: any) => setQty(Number(num) || 1)}
                />
                <span style={{ fontSize: 12, color: "#777777" }}>
                  (maks. {productDetail.count})
                </span>
              </div>

              <div className="pdp-cta-row">
                <Button
                  icon={isFav ? <HeartFilled style={{ color: "#e91e63" }} /> : <HeartOutlined />}
                  onClick={handleToggleFav}
                >
                  {isFav ? "Tersimpan" : "Wishlist"}
                </Button>
                <Button
                  disabled={productDetail.count === 0}
                  className="btn-shopee-outline"
                  onClick={() => addToCartHandler(false)}
                >
                  <ShoppingCartOutlined />
                  Masukkan Keranjang
                </Button>
                <Button
                  disabled={productDetail.count === 0}
                  className="btn-shopee-solid"
                  onClick={() => addToCartHandler(true)}
                >
                  <ThunderboltOutlined />
                  Beli Sekarang
                </Button>
              </div>
            </div>
          </Col>
        </Row>
      </div>

      {/* Compact Product Reviews */}
      <div className="pdp-surface">
        <div className="section-header-row">
          <h2 className="section-title">
            Penilaian Produk ({reviews.length})
          </h2>
          <Button type="primary" size="small" onClick={addProductReview}>
            <FormOutlined />
            Tulis Ulasan
          </Button>
        </div>

        <ProductReviewForm
          visible={visible}
          setVisible={setVisible}
          productId={id}
        />

        {reviews.length === 0 ? (
          <Empty description="Belum ada ulasan untuk produk ini." />
        ) : (
          <div className="pdp-reviews-grid">
            {reviews.map((review, idx) => (
              <div key={`${review.name}-${idx}`} className="pdp-review-item">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 2,
                  }}
                >
                  <strong style={{ color: "#222222", fontSize: 13 }}>
                    {review.name}
                  </strong>
                  <span style={{ fontSize: 11.5, color: "#888888" }}>
                    {review.createdAt?.substring(0, 10)}
                  </span>
                </div>
                <Rating rating={review.rating!} />
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "#444444" }}>
                  {review.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
