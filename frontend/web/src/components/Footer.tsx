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
      <div style={{ fontSize: 12, color: "#666", marginBottom: 6 }}>
        Katalog jual-beli lokal &amp; layanan jasa warga · Transaksi COD langsung tanpa payment gateway
      </div>
      <div className="footer-links">
        <Link to="/search">Katalog Produk</Link>
        <Link to="/jelajah?tab=jasa">Layanan Jasa</Link>
        <Link to="/kotak-saran">Kotak Saran</Link>
        <Link to="/privasi">Kebijakan Privasi</Link>
        <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
        <Link to="/hapus-akun">Hapus Akun</Link>
      </div>
      <div>&copy; 2026 Pasar Arjawinangun · Kab. Cirebon, Jawa Barat</div>
    </div>
  );
};
