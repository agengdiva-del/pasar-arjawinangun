// React
import { FC, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory, useParams } from "react-router-dom";

// UI Library
import { Empty, message, Pagination, Select } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

// Redux
import {
  clearProductListError,
  getProductListRequest,
  searchProductRequest,
} from "../../store/actions/actions";

// Custom Components
import { Loading } from "../../components/Loading";
import { CardItem } from "../../components/CardItem";

// Custom Hooks
import { useProductList } from "../../hooks";

// Custom Types
interface SearchParams {
  keyword?: string;
}

type SortOption = "default" | "bestseller" | "price-asc" | "price-desc" | "rating";

const FILTER_OPTIONS = [
  { label: "Semua", value: "" },
  { label: "Sepatu", value: "Sepatu" },
  { label: "Fashion & Batik", value: "Fashion" },
  { label: "Kuliner", value: "Kuliner" },
  { label: "Elektronik", value: "Elektronik" },
];

const PAGE_SIZE = 18;

export const Search: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const { keyword }: SearchParams = useParams();
  const decodedKeyword = keyword ? decodeURIComponent(keyword) : "";

  const [offset, setOffset] = useState(0);
  const [sortBy, setSortBy] = useState<SortOption>("default");

  const { productList } = useProductList();
  const { products, isLoading, errors } = productList;

  useEffect(() => {
    setOffset(0);
    if (!decodedKeyword) {
      dispatch(getProductListRequest());
    } else {
      dispatch(searchProductRequest({ keyword: decodedKeyword }));
    }
  }, [dispatch, decodedKeyword]);

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearProductListError());
    }
  }, [dispatch, errors.results]);

  const sortedProducts = useMemo(() => {
    const safeProducts = Array.isArray(products) ? products : [];
    if (sortBy === "bestseller") {
      return [...safeProducts].sort(
        (a, b) => (b.soldCount || 0) - (a.soldCount || 0)
      );
    }
    if (sortBy === "price-asc") {
      return [...safeProducts].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price-desc") {
      return [...safeProducts].sort((a, b) => b.price - a.price);
    }
    if (sortBy === "rating") {
      return [...safeProducts].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    return safeProducts;
  }, [products, sortBy]);

  const pageItems = sortedProducts.slice(offset, offset + PAGE_SIZE);

  const onPageChange = (page: number) => {
    setOffset((page - 1) * PAGE_SIZE);
  };

  const handleCategoryClick = (value: string) => {
    if (!value) {
      history.push("/search");
    } else {
      history.push(`/search/${encodeURIComponent(value)}`);
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <div className="section-header-row">
          <div className="section-title-group">
            <button
              type="button"
              className="pdp-back-btn"
              onClick={() => history.push("/")}
              aria-label="Kembali ke beranda"
            >
              <ArrowLeftOutlined />
            </button>
            <h1 className="section-title">
              {decodedKeyword
                ? `Hasil: "${decodedKeyword}"`
                : "Semua Produk"}
            </h1>
            <span className="section-count">
              ({sortedProducts.length} produk)
            </span>
          </div>

          <div className="toolbar-controls">
            <div className="filter-tab-bar">
              {FILTER_OPTIONS.map((opt) => {
                const isActive =
                  decodedKeyword.toLowerCase() === opt.value.toLowerCase();
                return (
                  <button
                    key={opt.label}
                    type="button"
                    className={`filter-tab-btn ${isActive ? "active" : ""}`}
                    onClick={() => handleCategoryClick(opt.value)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <Select
              size="small"
              value={sortBy}
              onChange={(val: SortOption) => setSortBy(val)}
              style={{ width: 150 }}
              aria-label="Urutkan produk"
            >
              <Select.Option value="default">Terkait (Algoritma)</Select.Option>
              <Select.Option value="bestseller">Terlaris</Select.Option>
              <Select.Option value="price-asc">Harga Terendah</Select.Option>
              <Select.Option value="price-desc">Harga Tertinggi</Select.Option>
              <Select.Option value="rating">Rating Tertinggi</Select.Option>
            </Select>
          </div>
        </div>

        {decodedKeyword && sortBy === "default" && sortedProducts.length > 0 && (
          <div className="search-algo-note">
            Diurutkan berdasarkan relevansi kata kunci (judul, kategori,
            spesifikasi), probabilitas konversi (CTR &amp; CVR), serta performa
            toko.
          </div>
        )}

        {isLoading ? (
          <Loading />
        ) : pageItems.length === 0 ? (
          <div className="empty">
            <Empty description="Produk yang Anda cari belum ditemukan." />
          </div>
        ) : (
          <>
            <div className="product-grid">
              {pageItems.map((p) => (
                <CardItem
                  product={p}
                  key={p._id}
                  searchKeyword={decodedKeyword}
                />
              ))}
            </div>
            {sortedProducts.length > PAGE_SIZE && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginTop: 16,
                }}
              >
                <Pagination
                  onChange={onPageChange}
                  current={Math.floor(offset / PAGE_SIZE) + 1}
                  pageSize={PAGE_SIZE}
                  total={sortedProducts.length}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
