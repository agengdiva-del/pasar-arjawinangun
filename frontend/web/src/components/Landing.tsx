// React
import { FC, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";

// UI Library
import { Button, Empty, Select } from "antd";
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  CoffeeOutlined,
  LaptopOutlined,
  ShoppingOutlined,
  SkinOutlined,
} from "@ant-design/icons";

// Redux
import { getProductListRequest } from "../store/actions/actions";

// Custom Components
import { CardItem } from "./CardItem";
import { Loading } from "./Loading";

// Custom Hooks
import { useProductList } from "../hooks";

const CATEGORIES = [
  { key: "Semua", label: "Semua", icon: <AppstoreOutlined /> },
  { key: "Sepatu", label: "Sepatu", icon: <ShoppingOutlined /> },
  { key: "Fashion", label: "Fashion & Batik", icon: <SkinOutlined /> },
  { key: "Kuliner", label: "Kuliner", icon: <CoffeeOutlined /> },
  { key: "Elektronik", label: "Elektronik", icon: <LaptopOutlined /> },
];

type SortOption = "default" | "bestseller" | "price-asc" | "price-desc" | "rating";

export const Landing: FC = () => {
  const dispatch = useDispatch();
  const { productList } = useProductList();
  const { products, isLoading, errors } = productList;

  const [activeCategory, setActiveCategory] = useState<string>("Semua");
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [heroError, setHeroError] = useState(false);

  useEffect(() => {
    if (!products && !isLoading && !errors.results) {
      dispatch(getProductListRequest());
    }
  }, [dispatch, products, isLoading, errors.results]);

  const filteredProducts = useMemo(() => {
    const safeProducts = Array.isArray(products) ? products : [];
    const byCategory = safeProducts.filter((item) => {
      if (activeCategory === "Semua") return true;
      return item.category?.toLowerCase() === activeCategory.toLowerCase();
    });

    if (sortBy === "bestseller") {
      return [...byCategory].sort(
        (a, b) => (b.soldCount || 0) - (a.soldCount || 0)
      );
    }
    if (sortBy === "price-asc") {
      return [...byCategory].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price-desc") {
      return [...byCategory].sort((a, b) => b.price - a.price);
    }
    if (sortBy === "rating") {
      return [...byCategory].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    return byCategory;
  }, [products, activeCategory, sortBy]);

  return (
    <div className="page-shell">
      {/* Slim Minimalist Storefront Strip */}
      <section className="hero-strip">
        {!heroError && (
          <img
            src="/images/hero_pasar_banner_1796358987778.jpg"
            alt="Etalase Produk Pasar Arjawinangun"
            className="hero-strip-img"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
          />
        )}
        <div className="hero-strip-scrim">
          <div className="hero-strip-copy">
            <span className="hero-kicker">
              Pasar Arjawinangun · Kab. Cirebon
            </span>
            <h1 className="hero-title">
              Belanja Lokal Pilihan, Harga Pasar Langsung ke Rumah
            </h1>
            <p className="hero-subtitle">
              Sepatu lokal, batik Mega Mendung, kuliner khas Cirebon, dan
              elektronik harian dengan dukungan bayar di tempat (COD).
            </p>
          </div>
          <div className="hero-strip-actions">
            <span className="hero-meta-line">
              Gratis Ongkir Min. Rp 150.000
            </span>
            <Link to="/search">
              <Button className="hero-cta-btn">
                <span>Semua Produk</span>
                <ArrowRightOutlined />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Unified Compact Product Catalog */}
      <section className="marketplace-section">
        <div className="section-header-row">
          <div className="section-title-group">
            <h2 className="section-title">
              <span className="section-title-accent">Katalog</span> Produk
            </h2>
            <span className="section-count">
              ({filteredProducts.length} produk)
            </span>
          </div>

          <div className="toolbar-controls">
            <div
              className="filter-tab-bar"
              role="tablist"
              aria-label="Filter kategori"
            >
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat.key}
                  className={`filter-tab-btn ${
                    activeCategory === cat.key ? "active" : ""
                  }`}
                  onClick={() => setActiveCategory(cat.key)}
                >
                  {cat.icon}
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            <Select
              size="small"
              value={sortBy}
              onChange={(val: SortOption) => setSortBy(val)}
              style={{ width: 150 }}
              aria-label="Urutkan produk"
            >
              <Select.Option value="default">Paling Sesuai</Select.Option>
              <Select.Option value="bestseller">Terlaris</Select.Option>
              <Select.Option value="price-asc">Harga Terendah</Select.Option>
              <Select.Option value="price-desc">Harga Tertinggi</Select.Option>
              <Select.Option value="rating">Rating Tertinggi</Select.Option>
            </Select>
          </div>
        </div>

        {isLoading && !products ? (
          <Loading />
        ) : errors.results && filteredProducts.length === 0 ? (
          <div className="empty">
            <Empty
              description={
                errors.results.message || "Gagal memuat produk dari server."
              }
            >
              <Button
                type="primary"
                onClick={() => dispatch(getProductListRequest())}
              >
                Muat Ulang Produk
              </Button>
            </Empty>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="empty">
            <Empty description="Belum ada produk di kategori ini" />
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <CardItem product={product} key={product._id} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
