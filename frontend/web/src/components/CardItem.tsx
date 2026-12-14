// React
import { FC, useState } from "react";
import { Link } from "react-router-dom";

// UI Library
import { StarFilled, ShoppingOutlined } from "@ant-design/icons";

// Custom Helpers & Types
import { Product } from "../store/@types";
import { formatRupiah, getFallbackImage } from "../utils/format";
import { trackProductClick } from "../services/api";

type Props = {
  product: Product;
  searchKeyword?: string;
};

export const CardItem: FC<Props> = ({ product, searchKeyword = "" }: Props) => {
  const [imgError, setImgError] = useState(false);
  const imgSrc =
    !product.image || product.image === "/images/file.jpg"
      ? getFallbackImage(product.category)
      : product.image;

  const handleCardClick = () => {
    try {
      if (searchKeyword) {
        sessionStorage.setItem("lastSearchKeyword", searchKeyword);
      } else {
        sessionStorage.removeItem("lastSearchKeyword");
      }
    } catch {
      // Ignore storage errors
    }
    if (product._id) {
      trackProductClick(product._id, searchKeyword);
    }
  };

  const tierLabel =
    product.shopTier && product.shopTier !== "Reguler"
      ? `${product.shopTier} · `
      : "";
  const promoPrefix = product.isPromoted ? "Iklan · " : "";

  return (
    <Link
      to={`/product/${product._id}`}
      className="shopee-card-link"
      onClick={handleCardClick}
    >
      <article className="shopee-card">
        <div className="shopee-card-media">
          {imgError ? (
            <div className="shopee-card-fallback">
              <ShoppingOutlined style={{ fontSize: 28 }} />
              <span>{product.name}</span>
            </div>
          ) : (
            <img
              src={imgSrc}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
            />
          )}
        </div>
        <div className="shopee-card-body">
          <div>
            <div className="shopee-card-category">
              {promoPrefix}
              {tierLabel}
              {product.category} · {product.brand}
            </div>
            <div className="shopee-card-title">{product.name}</div>
          </div>
          <div>
            <div className="shopee-card-price">{formatRupiah(product.price)}</div>
            <div className="shopee-card-meta">
              <span className="shopee-card-rating">
                <StarFilled className="star-accent" />
                <span>{Number(product.rating || 4.8).toFixed(1)}</span>
              </span>
              <span>
                {product.soldCount && product.soldCount > 0
                  ? `${product.soldCount} terjual`
                  : product.count > 0
                  ? `Stok ${product.count}`
                  : "Habis"}
              </span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
};
