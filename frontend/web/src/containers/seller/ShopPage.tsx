import { FC, useEffect, useState } from "react";
import { Link, useHistory, useParams } from "react-router-dom";
import { Avatar, Button, Empty } from "antd";
import {
  ArrowLeftOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  ShopOutlined,
  StarFilled,
} from "@ant-design/icons";
import { Product } from "../../store/@types";
import { useAuth } from "../../hooks";
import { Loading } from "../../components/Loading";
import { CardItem } from "../../components/CardItem";
import { fetchFirebaseShopWithProducts } from "../../services/firebaseService";

interface ShopInfo {
  _id: string;
  ownerId?: string;
  ownerName: string;
  shopName: string;
  shopDescription: string;
  shopCity: string;
  shopTier: string;
  shopType?: string;
  totalProducts: number;
  totalSold: number;
  avgRating: number;
}

export const ShopPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const history = useHistory();
  const { authState } = useAuth();

  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchFirebaseShopWithProducts(id)
      .then((res) => {
        if (!active) return;
        setShop(res.shop || null);
        setProducts(Array.isArray(res.products) ? res.products : []);
      })
      .catch(() => {
        if (!active) return;
        setShop(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="page-shell">
        <Loading />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="page-shell">
        <div className="empty">
          <Empty description="Toko tidak ditemukan">
            <Button type="primary" onClick={() => history.push("/")}>
              Kembali ke Beranda
            </Button>
          </Empty>
        </div>
      </div>
    );
  }

  const isOwner = Boolean(
    authState.auth?._id &&
      (authState.auth._id === shop.ownerId ||
        authState.auth._id === shop._id ||
        authState.auth.shopId === shop._id)
  );

  return (
    <div className="page-shell">
      <div className="seller-banner-card" style={{ marginTop: 12 }}>
        <div className="seller-banner-main">
          <Avatar
            size={64}
            style={{
              backgroundColor: "#ffffff",
              color: "#e91e63",
              fontSize: 26,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {(shop.shopName || "T").charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <div className="seller-banner-title-row">
              <h1>{shop.shopName}</h1>
              <span className="seller-tier-badge">{shop.shopTier || "Star"}</span>
              {shop.shopType && (
                <span className="seller-type-badge">{shop.shopType}</span>
              )}
            </div>
            <div className="seller-banner-meta">
              <span>
                <EnvironmentOutlined /> {shop.shopCity}
              </span>
              <span>· {shop.totalProducts} Produk</span>
              <span>· {shop.totalSold} Terjual</span>
              <span>
                · <StarFilled style={{ color: "#ffd839" }} /> {shop.avgRating}
              </span>
            </div>
            {shop.shopDescription && (
              <p className="seller-banner-desc">{shop.shopDescription}</p>
            )}
          </div>
        </div>

        <div className="seller-banner-actions">
          <Button icon={<ArrowLeftOutlined />} onClick={() => history.goBack()}>
            Kembali
          </Button>
          {isOwner && (
            <Link to="/toko-saya">
              <Button className="btn-shopee-solid" icon={<PlusOutlined />}>
                Kelola Toko &amp; Jual Barang
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="marketplace-section">
        <div className="section-header-row">
          <div className="section-title-group">
            <h2 className="section-title">
              <ShopOutlined style={{ color: "#e91e63", marginRight: 6 }} />
              Etalase {shop.shopName}
            </h2>
            <span className="section-count">({products.length} produk)</span>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="empty">
            <Empty description="Toko ini belum memajang produk.">
              {isOwner && (
                <Link to="/toko-saya">
                  <Button type="primary" className="btn-shopee-solid">
                    Tambah Produk Pertama
                  </Button>
                </Link>
              )}
            </Empty>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <CardItem product={product} key={product._id} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
