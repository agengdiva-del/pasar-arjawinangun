// React
import { FC, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory, useLocation, useParams } from "react-router-dom";

// UI Library
import { Badge, Button, Checkbox, Empty, InputNumber, message, Pagination, Select } from "antd";
import { ArrowLeftOutlined, FilterOutlined } from "@ant-design/icons";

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
import { useAuth, useProductList } from "../../hooks";
import {
  fetchCategories,
  fetchFavorites,
  fetchShops,
  toggleFavoriteApi,
} from "../../services/api";

interface SearchParams {
  keyword?: string;
}

type SortOption = "default" | "bestseller" | "price-asc" | "price-desc" | "rating";

const SIZE_FILTERS = ["", "38", "39", "40", "41", "42", "43", "S", "M", "L", "XL"];
const SHOP_TYPES = ["UMKM Lokal", "Elektronik", "Kuliner", "Fashion", "Jastip"];
const PAGE_SIZE = 18;

export const Search: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const location = useLocation();
  const { authState } = useAuth();
  const { keyword }: SearchParams = useParams();
  const decodedKeyword = keyword ? decodeURIComponent(keyword) : "";
  const queryFilter = new URLSearchParams(location.search).get("filter") || "";

  const [offset, setOffset] = useState(0);
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [categories, setCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sizeFilter, setSizeFilter] = useState<string>("");
  const [minRating, setMinRating] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [mallOnly, setMallOnly] = useState<boolean>(queryFilter === "mall");
  const [flashSaleOnly, setFlashSaleOnly] = useState<boolean>(queryFilter === "flashsale");
  const [shopTypeFilter, setShopTypeFilter] = useState<string>("");
  const [matchedShops, setMatchedShops] = useState<Array<{ _id: string; name: string }>>([]);
  const [favIds, setFavIds] = useState<string[]>([]);

  const { productList } = useProductList();
  const { products, isLoading, errors } = productList;

  useEffect(() => {
    setMallOnly(queryFilter === "mall");
    setFlashSaleOnly(queryFilter === "flashsale");
    setOffset(0);
  }, [queryFilter]);

  useEffect(() => {
    fetchCategories()
      .then((res: any) =>
        setCategories(Array.isArray(res?.data) ? res.data : [])
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!shopTypeFilter) {
      setMatchedShops([]);
      return;
    }
    fetchShops("", "", shopTypeFilter)
      .then((res: any) =>
        setMatchedShops(Array.isArray(res?.data) ? res.data : [])
      )
      .catch(() => setMatchedShops([]));
  }, [shopTypeFilter]);

  useEffect(() => {
    if (!authState.auth) {
      setFavIds([]);
      return;
    }
    fetchFavorites()
      .then((res: any) => setFavIds(Array.isArray(res?.data?.ids) ? res.data.ids : []))
      .catch(() => {});
  }, [authState.auth]);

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

  const handleToggleFavorite = async (productId: string) => {
    if (!authState.auth) {
      message.info("Masuk terlebih dahulu untuk menyimpan wishlist.");
      history.push("/login");
      return;
    }
    try {
      const res = await toggleFavoriteApi(productId);
      setFavIds(Array.isArray(res?.data?.ids) ? res.data.ids : []);
    } catch {
      message.error("Gagal memperbarui wishlist.");
    }
  };

  const sortedProducts = useMemo(() => {
    const safeProducts = Array.isArray(products) ? products : [];
    const matchedIds = new Set(matchedShops.map((s) => String(s._id)));
    const matchedNames = new Set(
      matchedShops.map((s) => String(s.name || "").toLowerCase())
    );
    const filtered = safeProducts.filter((item) => {
      if (mallOnly && item.shopTier !== "Mall") return false;
      if (flashSaleOnly && !item.flashSaleActive) return false;
      if (shopTypeFilter) {
        const shopMatch =
          (item.shopId && matchedIds.has(String(item.shopId))) ||
          (item.shopName && matchedNames.has(String(item.shopName).toLowerCase()));
        const catMatch =
          (shopTypeFilter === "Elektronik" && (item.category || "").toLowerCase().includes("elektronik")) ||
          (shopTypeFilter === "Kuliner" && (item.category || "").toLowerCase().includes("kuliner")) ||
          (shopTypeFilter === "Fashion" && (item.category || "").toLowerCase().includes("fashion"));
        if (!shopMatch && !catMatch) return false;
      }
      if (minRating > 0 && Number(item.rating || 0) < minRating) return false;
      if (maxPrice !== null && maxPrice > 0 && Number(item.price) > maxPrice) return false;
      if (sizeFilter) {
        const hasSize =
          Array.isArray(item.sizes) && item.sizes.includes(sizeFilter);
        if (!hasSize) return false;
      }
      return true;
    });

    if (sortBy === "bestseller") {
      return [...filtered].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    }
    if (sortBy === "price-asc") {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price-desc") {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    if (sortBy === "rating") {
      return [...filtered].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    return filtered;
  }, [
    products,
    sortBy,
    minRating,
    maxPrice,
    sizeFilter,
    mallOnly,
    flashSaleOnly,
    shopTypeFilter,
    matchedShops,
  ]);

  const pageItems = sortedProducts.slice(offset, offset + PAGE_SIZE);

  const onPageChange = (page: number) => {
    setOffset((page - 1) * PAGE_SIZE);
  };

  const handleCategoryClick = (value: string) => {
    setFilterOpen(false);
    if (!value) {
      history.push("/search");
    } else {
      history.push(`/search/${encodeURIComponent(value)}`);
    }
  };

  const resetAllFilters = () => {
    setSizeFilter("");
    setMinRating(0);
    setMaxPrice(null);
    setMallOnly(false);
    setFlashSaleOnly(false);
    setShopTypeFilter("");
    setSortBy("default");
    setOffset(0);
    if (decodedKeyword || queryFilter) {
      history.push("/search");
    }
  };

  const activeFilterCount =
    (decodedKeyword ? 1 : 0) +
    (sizeFilter ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (maxPrice !== null && maxPrice > 0 ? 1 : 0) +
    (mallOnly ? 1 : 0) +
    (flashSaleOnly ? 1 : 0) +
    (shopTypeFilter ? 1 : 0);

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
              {flashSaleOnly
                ? "Flash Sale Pasar Arjawinangun"
                : mallOnly
                ? "Toko Mall Terverifikasi"
                : decodedKeyword
                ? `Hasil: "${decodedKeyword}"`
                : "Katalog Produk Pasar Arjawinangun"}
            </h1>
            <span className="section-count">
              ({sortedProducts.length} produk)
            </span>
          </div>

          <div className="toolbar-controls" style={{ flexWrap: "wrap" }}>
            <Badge count={activeFilterCount} size="small" color="#e91e63">
              <Button
                size="small"
                type={filterOpen || activeFilterCount > 0 ? "primary" : "default"}
                icon={<FilterOutlined />}
                onClick={() => setFilterOpen((prev) => !prev)}
                style={
                  filterOpen || activeFilterCount > 0
                    ? { background: "#e91e63", borderColor: "#e91e63" }
                    : undefined
                }
              >
                Filter
              </Button>
            </Badge>

            <Select
              size="small"
              value={sortBy}
              onChange={(val: SortOption) => setSortBy(val)}
              style={{ width: 150 }}
              aria-label="Urutkan produk"
            >
              <Select.Option value="default">Terkait</Select.Option>
              <Select.Option value="bestseller">Terlaris</Select.Option>
              <Select.Option value="price-asc">Harga Terendah</Select.Option>
              <Select.Option value="price-desc">Harga Tertinggi</Select.Option>
              <Select.Option value="rating">Rating Tertinggi</Select.Option>
            </Select>
          </div>
        </div>

        {/* Collapsible Filter Panel containing all 14 categories & extra filters */}
        {filterOpen && (
          <div
            style={{
              background: "#fff0f5",
              border: "1px solid #f8bbd0",
              borderRadius: 8,
              padding: 14,
              marginBottom: 14,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13, color: "#c2185b", marginBottom: 8 }}>
              Kategori Produk (14 Kategori)
            </div>
            <div className="catalog-cat-strip" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`filter-tab-btn ${!decodedKeyword ? "active" : ""}`}
                onClick={() => handleCategoryClick("")}
              >
                Semua
              </button>
              {categories.map((cat) => {
                const isActive =
                  decodedKeyword.toLowerCase() === cat.name.toLowerCase();
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    className={`filter-tab-btn ${isActive ? "active" : ""}`}
                    onClick={() => handleCategoryClick(cat.name)}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            <div style={{ fontWeight: 700, fontSize: 13, color: "#c2185b", marginBottom: 8 }}>
              Jenis Toko
            </div>
            <div className="catalog-cat-strip" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`filter-tab-btn ${!shopTypeFilter ? "active" : ""}`}
                onClick={() => {
                  setShopTypeFilter("");
                  setOffset(0);
                }}
              >
                Semua Jenis
              </button>
              {SHOP_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`filter-tab-btn ${shopTypeFilter === t ? "active" : ""}`}
                  onClick={() => {
                    setShopTypeFilter(t);
                    setOffset(0);
                  }}
                >
                  {t}
                </button>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "center",
                paddingTop: 10,
                borderTop: "1px dashed #f8bbd0",
              }}
            >
              <Select
                size="small"
                value={sizeFilter}
                onChange={(v: string) => {
                  setSizeFilter(v);
                  setOffset(0);
                }}
                style={{ width: 130 }}
                aria-label="Filter ukuran"
              >
                {SIZE_FILTERS.map((s) => (
                  <Select.Option key={s || "all"} value={s}>
                    {s ? `Ukuran ${s}` : "Semua Ukuran"}
                  </Select.Option>
                ))}
              </Select>

              <Select
                size="small"
                value={minRating}
                onChange={(v: number) => {
                  setMinRating(v);
                  setOffset(0);
                }}
                style={{ width: 130 }}
                aria-label="Filter rating"
              >
                <Select.Option value={0}>Semua Rating</Select.Option>
                <Select.Option value={4.5}>Rating 4.5+</Select.Option>
                <Select.Option value={4.8}>Rating 4.8+</Select.Option>
              </Select>

              <InputNumber
                size="small"
                placeholder="Maks Harga"
                min={1000}
                step={10000}
                style={{ width: 130 }}
                value={maxPrice ?? undefined}
                onChange={(val) => {
                  setMaxPrice(val ? Number(val) : null);
                  setOffset(0);
                }}
              />

              <Checkbox
                checked={mallOnly}
                onChange={(e) => {
                  setMallOnly(e.target.checked);
                  setOffset(0);
                }}
              >
                Hanya Toko Mall
              </Checkbox>

              <Checkbox
                checked={flashSaleOnly}
                onChange={(e) => {
                  setFlashSaleOnly(e.target.checked);
                  setOffset(0);
                }}
              >
                Hanya Flash Sale
              </Checkbox>

              <Button size="small" onClick={resetAllFilters}>
                Reset Filter
              </Button>
            </div>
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
                  isFavorite={Boolean(p._id && favIds.includes(p._id))}
                  onToggleFavorite={handleToggleFavorite}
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
