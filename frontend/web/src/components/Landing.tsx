// React
import { FC, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Button, Empty, Select, message } from "antd";
import {
  CoffeeOutlined,
  CommentOutlined,
  CrownOutlined,
  GiftOutlined,
  LaptopOutlined,
  MobileOutlined,
  RightOutlined,
  ShareAltOutlined,
  ShoppingOutlined,
  SkinOutlined,
  StarOutlined,
  SwapOutlined,
  TagOutlined,
  ThunderboltFilled,
} from "@ant-design/icons";

// Redux
import { getProductListRequest } from "../store/actions/actions";

// Custom Components
import { CardItem } from "./CardItem";
import { Loading } from "./Loading";
import { JastipIcon } from "./JastipIcon";

// Custom Hooks
import { useAuth, useProductList } from "../hooks";
import { formatRupiah, getFallbackImage } from "../utils/format";
import {
  fetchFavorites,
  fetchWalletLoyalty,
  toggleFavoriteApi,
  trackProductClick,
} from "../services/api";
import { shareAppToFriends } from "../utils/share";

const HERO_SLIDES = [
  {
    kicker: "Festival Pilih Lokal",
    badgeMain: "PASAR",
    badgeSub: "ARJAWINANGUN",
    headline: "HARI BRAND KEBANGGAAN LOKAL",
    pillLeft: "DI BAWAH 77RB",
    pillCenter: "GRATIS ONGKIR SE-CIREBON",
    pillRight: "DISKON HINGGA 50%",
    image: "/images/prod_kuliner_cirebon_1796358989462.jpg",
  },
  {
    kicker: "Sentra Batik & Kriya",
    badgeMain: "BATIK",
    badgeSub: "CIREBON",
    headline: "KOLEKSI MEGA MENDUNG TERBARU",
    pillLeft: "KATUN HALUS",
    pillCenter: "GARANSI KUALITAS",
    pillRight: "HEMAT 35%",
    image: "/images/prod_batik_cirebon_1796358988806.jpg",
  },
  {
    kicker: "Obral Sepatu & Tech",
    badgeMain: "FLASH",
    badgeSub: "LOKAL",
    headline: "SEPATU LARI & AUDIO HARGA PASAR",
    pillLeft: "MULAI 129RB",
    pillCenter: "BAYAR DI TEMPAT (COD)",
    pillRight: "STOK TERBATAS",
    image: "/images/prod_sneakers_orange_1796358988055.jpg",
  },
];

type SortOption = "default" | "bestseller" | "price-asc" | "price-desc" | "rating";

export const Landing: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const { authState } = useAuth();
  const { productList } = useProductList();
  const { products, isLoading, errors } = productList;

  const [activeCategory, setActiveCategory] = useState<string>("Semua");
  const [tierFilter, setTierFilter] = useState<string>("ALL");
  const [promoOnly, setPromoOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [visibleCount, setVisibleCount] = useState<number>(18);
  const [slideIdx, setSlideIdx] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(3 * 3600 + 42 * 60 + 57);
  const [flashSort, setFlashSort] = useState<"bestseller" | "discount">("discount");
  const [favIds, setFavIds] = useState<string[]>([]);
  const [coins, setCoins] = useState<number>(262);

  useEffect(() => {
    if (!products && !isLoading && !errors.results) {
      dispatch(getProductListRequest());
    }
  }, [dispatch, products, isLoading, errors.results]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 3 * 3600 + 42 * 60 + 57));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!authState.auth) {
      setFavIds([]);
      return;
    }
    fetchFavorites()
      .then((res: any) => setFavIds(Array.isArray(res?.data?.ids) ? res.data.ids : []))
      .catch(() => {});
    fetchWalletLoyalty()
      .then((res: any) => {
        if (res?.data?.coins !== undefined) setCoins(Number(res.data.coins));
      })
      .catch(() => {});
  }, [authState.auth]);

  const handleToggleFavorite = async (productId: string) => {
    if (!authState.auth) {
      message.info("Masuk terlebih dahulu untuk menyimpan wishlist.");
      history.push("/login");
      return;
    }
    try {
      const res = await toggleFavoriteApi(productId);
      setFavIds(Array.isArray(res?.data?.ids) ? res.data.ids : []);
      message.success(
        res?.data?.saved ? "Ditambahkan ke Wishlist" : "Dihapus dari Wishlist"
      );
    } catch {
      message.error("Gagal memperbarui wishlist.");
    }
  };

  const hours = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  const flashSaleItems = useMemo(() => {
    if (safeProducts.length === 0) return [];
    const active = safeProducts.filter((p) => p.flashSaleActive);
    const source =
      active.length > 0
        ? [...active]
        : [...safeProducts].filter((p) => Number(p.soldCount || 0) > 100);
    if (flashSort === "discount") {
      return source
        .sort(
          (a, b) =>
            (b.flashSaleDiscountPercent || 0) - (a.flashSaleDiscountPercent || 0) ||
            (b.soldCount || 0) - (a.soldCount || 0)
        )
        .slice(0, 6);
    }
    return source
      .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
      .slice(0, 6);
  }, [safeProducts, flashSort]);

  const featuredFlashItem = flashSaleItems[0] || null;

  const filteredProducts = useMemo(() => {
    const list = safeProducts.filter((item) => {
      const catOk =
        activeCategory === "Semua" ||
        (item.category || "").toLowerCase().includes(activeCategory.toLowerCase());
      const tierOk =
        tierFilter === "ALL" ||
        (item.shopTier || "").toLowerCase() === tierFilter.toLowerCase();
      const promoOk = !promoOnly || Boolean(item.isPromoted);
      return catOk && tierOk && promoOk;
    });

    if (sortBy === "bestseller") {
      return [...list].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    }
    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => b.price - a.price);
    }
    if (sortBy === "rating") {
      return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    return list;
  }, [safeProducts, activeCategory, tierFilter, promoOnly, sortBy]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const applyShortcutFilter = (opts: {
    category?: string;
    tier?: string;
    promo?: boolean;
    sort?: SortOption;
  }) => {
    setActiveCategory(opts.category ?? "Semua");
    setTierFilter(opts.tier ?? "ALL");
    setPromoOnly(Boolean(opts.promo));
    setSortBy(opts.sort ?? "default");
    setVisibleCount(18);
    scrollToSection("katalog-rekomendasi");
  };

  const shortcutTiles = [
    {
      id: "promo",
      label: "Gratis Ongkir & Voucher",
      icon: <TagOutlined />,
      color: "#d49b1a",
      active: promoOnly,
      onClick: () =>
        applyShortcutFilter({ promo: true, category: "Semua", tier: "ALL" }),
    },
    {
      id: "all",
      label: "Semua Produk",
      icon: <MobileOutlined />,
      color: "#1aa59a",
      active:
        activeCategory === "Semua" &&
        tierFilter === "ALL" &&
        !promoOnly &&
        sortBy === "default",
      onClick: () =>
        applyShortcutFilter({ category: "Semua", tier: "ALL", promo: false }),
    },
    {
      id: "mall",
      label: "Toko Mall",
      icon: <ShoppingOutlined />,
      color: "#c2185b",
      active: tierFilter === "Mall",
      onClick: () => applyShortcutFilter({ tier: "Mall", category: "Semua" }),
    },
    {
      id: "flashsale",
      label: "Flash Sale",
      icon: <ThunderboltFilled />,
      color: "#e91e63",
      active: false,
      onClick: () => history.push("/search?filter=flashsale"),
    },
    {
      id: "fashion",
      label: "Batik & Fashion",
      icon: <SkinOutlined />,
      color: "#ec407a",
      active: activeCategory === "Fashion",
      onClick: () => applyShortcutFilter({ category: "Fashion" }),
    },
    {
      id: "hadiah",
      label: "Rating Tertinggi",
      icon: <GiftOutlined />,
      color: "#295ec9",
      active: sortBy === "rating",
      onClick: () => applyShortcutFilter({ sort: "rating" }),
    },
    {
      id: "kuliner",
      label: "Kuliner Cirebon",
      icon: <CoffeeOutlined />,
      color: "#d81b60",
      active: activeCategory === "Kuliner",
      onClick: () => applyShortcutFilter({ category: "Kuliner" }),
    },
    {
      id: "starplus",
      label: "Pilih Lokal Star+",
      icon: <CrownOutlined />,
      color: "#1e2b6b",
      active: tierFilter === "Star+",
      onClick: () => applyShortcutFilter({ tier: "Star+" }),
    },
    {
      id: "elektronik",
      label: "Elektronik",
      icon: <LaptopOutlined />,
      color: "#ad1457",
      active: activeCategory === "Elektronik",
      onClick: () => applyShortcutFilter({ category: "Elektronik" }),
    },
    {
      id: "jastip",
      label: "Jastip",
      icon: <JastipIcon size={24} />,
      color: "#e91e63",
      active: false,
      onClick: () => history.push("/jelajah?tab=jastip"),
    },
  ];

  const activeSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="shopee-home">
      {/* Top Pink Campaign Hero Banner */}
      <section className="shopee-hero-band">
        <div className="shopee-hero-inner">
          <div className="shopee-hero-left-badge">
            <span className="hero-badge-kicker">{activeSlide.kicker}</span>
            <div className="hero-badge-stamp">
              <strong>{activeSlide.badgeMain}</strong>
              <span>{activeSlide.badgeSub}</span>
            </div>
          </div>

          <div className="shopee-hero-center">
            <h1 className="shopee-hero-headline">{activeSlide.headline}</h1>
            <div className="shopee-hero-ribbon">
              <span className="ribbon-dark">{activeSlide.pillLeft}</span>
              <span className="ribbon-gold">{activeSlide.pillCenter}</span>
              <span className="ribbon-dark">{activeSlide.pillRight}</span>
            </div>
            <div
              className="shopee-hero-dots"
              role="tablist"
              aria-label="Slide promo"
            >
              {HERO_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  className={`hero-dot ${slideIdx === idx ? "active" : ""}`}
                  onClick={() => setSlideIdx(idx)}
                />
              ))}
            </div>
          </div>

          <div className="shopee-hero-showcase">
            <img
              src={activeSlide.image}
              alt={activeSlide.headline}
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>

      <div className="page-shell">
        {/* Overlapping White Kotak Saran / Share / Info Strip (Catalog Jual-Beli & Jasa COD) */}
        <section
          className="shopee-wallet-card"
          aria-label="Kotak saran, bagikan aplikasi, dan info COD"
        >
          <button
            type="button"
            className="wallet-scan-btn"
            onClick={() => history.push("/kotak-saran")}
            aria-label="Kotak Saran Pasar Arjawinangun"
            title="Kotak Saran & Laporan"
          >
            <CommentOutlined />
            <span className="wallet-scan-label">Saran</span>
          </button>

          <button
            type="button"
            className="wallet-metric-item"
            onClick={shareAppToFriends}
          >
            <span className="wallet-metric-top">
              <ShareAltOutlined style={{ color: "#e91e63" }} />
              <strong>Bagikan</strong>
            </span>
            <span className="wallet-metric-sub">Ajak Teman</span>
          </button>

          <button
            type="button"
            className="wallet-metric-item"
            onClick={() =>
              history.push(authState.auth ? "/profile?tab=wallet" : "/login")
            }
          >
            <span className="wallet-metric-top">
              <StarOutlined style={{ color: "#e5a013" }} />
              <strong>{coins} Poin</strong>
            </span>
            <span className="wallet-metric-sub">Diskon Tukar COD</span>
          </button>

          <button
            type="button"
            className="wallet-metric-item"
            onClick={() => history.push("/jelajah?tab=voucher")}
          >
            <span className="wallet-metric-top">
              <SwapOutlined style={{ color: "#e91e63" }} />
              <strong>COD</strong>
            </span>
            <span className="wallet-metric-sub">Bayar Langsung</span>
          </button>
        </section>

        {/* 5x2 Quick Shortcut Icon Grid */}
        <section
          className="shopee-shortcut-grid"
          aria-label="Menu cepat kategori"
        >
          {shortcutTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              className={`shortcut-tile ${tile.active ? "active" : ""}`}
              onClick={tile.onClick}
            >
              <span className="shortcut-icon-box" style={{ color: tile.color }}>
                {tile.icon}
              </span>
              <span className="shortcut-label">{tile.label}</span>
            </button>
          ))}
        </section>

        {/* 3-Column Pink/Crimson Promo Banner Trio */}
        <section className="shopee-promo-trio" aria-label="Promo pilihan">
          <button
            type="button"
            className="promo-trio-card promo-trio-dark"
            onClick={() => history.push("/jelajah?tab=feed")}
          >
            <span className="promo-trio-tag">Pasar Live &amp; Video</span>
            <strong className="promo-trio-big-yellow">TERLARIS</strong>
            <span className="promo-trio-bar-blue">KOMUNITAS UMKM</span>
          </button>

          <button
            type="button"
            className="promo-trio-card promo-trio-crimson"
            onClick={() => history.push("/jelajah?tab=toko")}
          >
            <span className="promo-trio-header-navy">30 KIOS &amp; PEDAGANG</span>
            <span className="promo-trio-subwhite">14 KATEGORI LOKAL</span>
            <strong className="promo-trio-percent">50%</strong>
          </button>

          <button
            type="button"
            className="promo-trio-card promo-trio-flash"
            onClick={() => history.push("/jelajah?tab=jasa")}
          >
            <span className="promo-trio-header-navy">LAYANAN WARGA</span>
            <strong className="promo-trio-date">JASA</strong>
            <span className="promo-trio-bar-blue">LISTRIK · BENGKEL · AC</span>
          </button>
        </section>

        {/* FLASH SALE Showcase with Live Countdown & Featured Spotlight */}
        <section
          id="flash-sale"
          className="marketplace-section flash-sale-section"
          aria-label="Flash Sale Pasar Arjawinangun"
        >
          <div className="flash-sale-banner">
            <div className="flash-sale-banner-left">
              <div className="flash-sale-title-group">
                <span className="flash-sale-wordmark">
                  F<ThunderboltFilled className="flash-bolt" />ASH SALE
                </span>
                <div
                  className="flash-countdown"
                  aria-label="Waktu tersisa flash sale"
                >
                  <span className="cd-box">{hours}</span>
                  <span className="cd-sep">:</span>
                  <span className="cd-box">{mins}</span>
                  <span className="cd-sep">:</span>
                  <span className="cd-box">{secs}</span>
                </div>
              </div>
              <span className="flash-sale-subtitle">
                Harga turun khusus produk terlaris (&gt;100 terjual) · Bayar COD
              </span>
            </div>

            <div className="flash-sale-banner-right">
              <div
                className="flash-sort-switch"
                role="tablist"
                aria-label="Urutkan flash sale"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={flashSort === "discount"}
                  className={`flash-sort-btn ${flashSort === "discount" ? "active" : ""}`}
                  onClick={() => setFlashSort("discount")}
                >
                  Diskon Terbesar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={flashSort === "bestseller"}
                  className={`flash-sort-btn ${flashSort === "bestseller" ? "active" : ""}`}
                  onClick={() => setFlashSort("bestseller")}
                >
                  Terlaris
                </button>
              </div>
              <Link to="/search?filter=flashsale" className="flash-see-all">
                <span>Lihat Promo</span>
                <RightOutlined style={{ fontSize: 11 }} />
              </Link>
            </div>
          </div>

          {flashSaleItems.length > 0 && (
            <div className="flash-sale-body">
              {featuredFlashItem && (() => {
                const featImg =
                  !featuredFlashItem.image || featuredFlashItem.image === "/images/file.jpg"
                    ? getFallbackImage(featuredFlashItem.category)
                    : featuredFlashItem.image;
                const featDiscount =
                  featuredFlashItem.flashSaleActive && featuredFlashItem.flashSaleDiscountPercent
                    ? featuredFlashItem.flashSaleDiscountPercent
                    : 0;
                const featOriginal =
                  featuredFlashItem.flashSaleActive &&
                  featuredFlashItem.originalPrice &&
                  featuredFlashItem.originalPrice > featuredFlashItem.price
                    ? featuredFlashItem.originalPrice
                    : 0;
                const featSavings = featOriginal > 0 ? featOriginal - featuredFlashItem.price : 0;
                const featSoldRatio = Math.min(
                  95,
                  Math.max(40, Math.round(((featuredFlashItem.soldCount || 100) / 500) * 100))
                );

                return (
                  <div className="flash-spotlight">
                    <Link
                      to={`/product/${featuredFlashItem._id}`}
                      className="flash-spotlight-media"
                      onClick={() =>
                        featuredFlashItem._id && trackProductClick(featuredFlashItem._id, "")
                      }
                    >
                      {featuredFlashItem.shopTier === "Mall" && (
                        <span className="shopee-mall-flag">Mall</span>
                      )}
                      {featDiscount > 0 && (
                        <span className="flash-off-badge flash-off-badge-lg">
                          <strong>-{featDiscount}%</strong>
                          <span>HEMAT</span>
                        </span>
                      )}
                      <img
                        src={featImg}
                        alt={featuredFlashItem.name}
                        referrerPolicy="no-referrer"
                      />
                    </Link>

                    <div className="flash-spotlight-info">
                      <div className="flash-spotlight-kicker">
                        Sorotan Utama
                        {featuredFlashItem.brand ? ` · ${featuredFlashItem.brand}` : ""}
                        {featuredFlashItem.category ? ` · ${featuredFlashItem.category}` : ""}
                      </div>
                      <Link
                        to={`/product/${featuredFlashItem._id}`}
                        className="flash-spotlight-title"
                        onClick={() =>
                          featuredFlashItem._id && trackProductClick(featuredFlashItem._id, "")
                        }
                      >
                        {featuredFlashItem.name}
                      </Link>
                      <div className="flash-spotlight-pricing">
                        <span className="flash-spotlight-price">
                          {formatRupiah(featuredFlashItem.price)}
                        </span>
                        {featOriginal > 0 && (
                          <span className="flash-spotlight-original">
                            {formatRupiah(featOriginal)}
                          </span>
                        )}
                        {featSavings > 0 && (
                          <span className="flash-spotlight-save">
                            Hemat {formatRupiah(featSavings)}
                          </span>
                        )}
                      </div>
                      <div className="flash-spotlight-progress">
                        <div className="flash-progress-track flash-progress-track-lg">
                          <div
                            className="flash-progress-fill"
                            style={{ width: `${featSoldRatio}%` }}
                          />
                          <span className="flash-progress-label">
                            {featSoldRatio >= 85
                              ? `SEGERA HABIS · ${featuredFlashItem.soldCount || 0} TERJUAL`
                              : `${featuredFlashItem.soldCount || 0} TERJUAL`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flash-spotlight-action">
                      <Link
                        to={`/product/${featuredFlashItem._id}`}
                        className="flash-spotlight-cta"
                        onClick={() =>
                          featuredFlashItem._id && trackProductClick(featuredFlashItem._id, "")
                        }
                      >
                        <ThunderboltFilled />
                        <span>Beli Sekarang</span>
                      </Link>
                      <span className="flash-spotlight-note">
                        COD · Bisa Tukar Poin
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="flash-sale-strip">
                {flashSaleItems.map((item) => {
                  const imgSrc =
                    !item.image || item.image === "/images/file.jpg"
                      ? getFallbackImage(item.category)
                      : item.image;
                  const discountPct =
                    item.flashSaleActive && item.flashSaleDiscountPercent
                      ? item.flashSaleDiscountPercent
                      : 0;
                  const originalPrice =
                    item.flashSaleActive && item.originalPrice && item.originalPrice > item.price
                      ? item.originalPrice
                      : 0;
                  const savings = originalPrice > 0 ? originalPrice - item.price : 0;
                  const soldRatio = Math.min(
                    95,
                    Math.max(35, Math.round(((item.soldCount || 100) / 500) * 100))
                  );

                  return (
                    <Link
                      key={item._id}
                      to={`/product/${item._id}`}
                      className="flash-card"
                      onClick={() => item._id && trackProductClick(item._id, "")}
                    >
                      <div className="flash-card-media">
                        {item.shopTier === "Mall" && (
                          <span className="shopee-mall-flag">Mall</span>
                        )}
                        {discountPct > 0 && (
                          <span className="flash-off-badge">
                            <strong>-{discountPct}%</strong>
                            <span>OFF</span>
                          </span>
                        )}
                        <img
                          src={imgSrc}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flash-card-body">
                        <div className="flash-card-title">{item.name}</div>
                        <div className="flash-card-price-row">
                          <span className="flash-card-price">
                            {formatRupiah(item.price)}
                          </span>
                          {originalPrice > 0 && (
                            <span className="flash-card-original">
                              {formatRupiah(originalPrice)}
                            </span>
                          )}
                        </div>
                        {savings > 0 && (
                          <div className="flash-card-save">
                            Hemat {formatRupiah(savings)}
                          </div>
                        )}
                        <div className="flash-progress-track">
                          <div
                            className="flash-progress-fill"
                            style={{ width: `${soldRatio}%` }}
                          />
                          <span className="flash-progress-label">
                            {soldRatio >= 85
                              ? `HAMPIR HABIS`
                              : item.soldCount
                              ? `${item.soldCount} TERJUAL`
                              : "TERSEDIA"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Main Rekomendasi Hari Ini (NO category tabs above grid) */}
        <section id="katalog-rekomendasi" className="marketplace-section">
          <div className="section-header-row">
            <div className="section-title-group">
              <h2 className="section-title">
                <span className="section-title-accent">REKOMENDASI</span> HARI
                INI
              </h2>
              <span className="section-count">
                (Menampilkan {visibleProducts.length} dari{" "}
                {filteredProducts.length} produk)
              </span>
            </div>

            <div className="toolbar-controls">
              {(activeCategory !== "Semua" ||
                tierFilter !== "ALL" ||
                promoOnly) && (
                <Button
                  size="small"
                  onClick={() =>
                    applyShortcutFilter({
                      category: "Semua",
                      tier: "ALL",
                      promo: false,
                      sort: "default",
                    })
                  }
                >
                  Reset Filter
                </Button>
              )}

              <Select
                size="small"
                value={sortBy}
                onChange={(val: SortOption) => setSortBy(val)}
                style={{ width: 155 }}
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
          ) : visibleProducts.length === 0 ? (
            <div className="empty">
              <Empty description="Belum ada produk di filter ini">
                <Button
                  type="primary"
                  onClick={() =>
                    applyShortcutFilter({
                      category: "Semua",
                      tier: "ALL",
                      promo: false,
                      sort: "default",
                    })
                  }
                >
                  Tampilkan Semua Produk
                </Button>
              </Empty>
            </div>
          ) : (
            <>
              <div className="product-grid">
                {visibleProducts.map((product) => (
                  <CardItem
                    product={product}
                    key={product._id}
                    isFavorite={
                      Boolean(product._id && favIds.includes(product._id))
                    }
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
              {visibleProducts.length < filteredProducts.length && (
                <div style={{ textAlign: "center", marginTop: 18 }}>
                  <Button
                    className="btn-shopee-outline"
                    onClick={() => setVisibleCount((c) => c + 18)}
                  >
                    Muat Lebih Banyak ({filteredProducts.length - visibleProducts.length} lagi)
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
