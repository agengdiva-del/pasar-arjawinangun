// React
import { FC } from "react";
import { Link } from "react-router-dom";

// UI Library
import { Card, Button } from "antd";
import { HomeOutlined } from "@ant-design/icons";

export const NotFound: FC = () => {
  return (
    <div className="page-shell">
      <Card className="notfound">
        <h1>404 - Halaman Tidak Ditemukan</h1>
        <Link to="/">
          <Button className="notfound-btn" type="primary">
            <HomeOutlined /> Kembali ke Beranda Pasar Arjawinangun
          </Button>
        </Link>
      </Card>
    </div>
  );
};
