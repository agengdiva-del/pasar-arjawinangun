// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useParams, useHistory } from "react-router-dom";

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
  ShoppingCartOutlined,
  ThunderboltOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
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
  const [visible, setVisible] = useState(false);

  const { authState } = useAuth();
  const { productState } = useProductDetail();
  const { productDetail, isLoading, errors } = productState;

  useEffect(() => {
    dispatch(getProductRequest(id));
  }, [dispatch, id]);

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

  const addToCartHandler = (goToCart = false) => {
    if (productDetail) {
      const { name, image, price, count, category } = productDetail;
      const safeImage =
        !image || image === "/images/file.jpg"
          ? getFallbackImage(category)
          : image;
      dispatch(addToCart({ id, name, image: safeImage, price, count, qty }));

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
                <ShopOutlined style={{ color: "#ee4d2d" }} />
                <span>
                  {productDetail.shopName || "Toko Pasar Arjawinangun"}
                </span>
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
                {productDetail.searchRank && (
                  <span>
                    CTR {productDetail.searchRank.ctr}% · CVR{" "}
                    {productDetail.searchRank.cvr}%
                  </span>
                )}
              </div>
            </div>
          </Col>

          <Col xs={24} md={16} lg={17}>
            <div className="shopee-card-category">
              {productDetail.isPromoted ? "Iklan · " : ""}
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
                  ? `Tersedia ${productDetail.count} unit`
                  : "Stok habis"}
              </span>
            </div>

            <div className="pdp-price-box">
              <div className="pdp-price-value">
                {formatRupiah(productDetail.price)}
              </div>
              <span style={{ fontSize: 12.5, color: "#26aa99" }}>
                Gratis Ongkir min. Rp 150.000
              </span>
            </div>

            <p className="pdp-desc">{productDetail.description}</p>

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
