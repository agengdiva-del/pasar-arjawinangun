// React
import { FC } from "react";
import { Link } from "react-router-dom";

// UI Library
import { ShoppingFilled } from "@ant-design/icons";

export const Footer: FC = () => {
  return (
    <div className="footer">
      <div className="footer-brand">
        <ShoppingFilled />
        <span>Pasar Arjawinangun</span>
      </div>
      <div className="footer-links">
        <Link to="/search">Semua Produk</Link>
        <Link to="/search/Sepatu">Sepatu</Link>
        <Link to="/search/Fashion">Batik &amp; Fashion</Link>
        <Link to="/search/Kuliner">Kuliner Cirebon</Link>
        <Link to="/cart">Keranjang</Link>
      </div>
      <div>&copy; 2026 Pasar Arjawinangun · Kab. Cirebon, Jawa Barat</div>
    </div>
  );
};
