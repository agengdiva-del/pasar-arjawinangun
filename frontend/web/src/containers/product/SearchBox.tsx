// React
import { FC, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import { Button, Input, Modal, Tag, message } from "antd";
import { CameraOutlined, SearchOutlined, UploadOutlined } from "@ant-design/icons";

// Redux
import { searchProductRequest } from "../../store/actions/actions";

const SAMPLE_VISUAL_TAGS = [
  { label: "Sepatu Lari", keyword: "Sepatu" },
  { label: "Batik Mega Mendung", keyword: "Batik" },
  { label: "Mangga & Buah", keyword: "Mangga" },
  { label: "Sayur & Bumbu", keyword: "Sayur" },
  { label: "Beras & Sembako", keyword: "Beras" },
  { label: "Kuliner Cirebon", keyword: "Cirebon" },
  { label: "Oli & Bengkel", keyword: "Oli" },
  { label: "Alat Tukang", keyword: "Bor" },
];

export const SearchBox: FC = () => {
  const history = useHistory();
  const dispatch = useDispatch();
  const [query, setQuery] = useState("");
  const [camOpen, setCamOpen] = useState(false);

  const submitSearch = (rawValue?: string) => {
    const value = (rawValue !== undefined ? rawValue : query).trim();
    if (value) {
      dispatch(searchProductRequest({ keyword: value }));
      history.push(`/search/${encodeURIComponent(value)}`);
    } else {
      message.info("Menampilkan semua produk Pasar Arjawinangun");
      history.push("/search");
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
    const guessed =
      /batik|kemeja/i.test(base)
        ? "Batik"
        : /sepatu|sneaker/i.test(base)
        ? "Sepatu"
        : /sayur|cabai|bawang/i.test(base)
        ? "Sayur"
        : /buah|mangga/i.test(base)
        ? "Mangga"
        : /oli|ban|motor/i.test(base)
        ? "Oli"
        : base.split(" ")[0] || "Cirebon";
    setCamOpen(false);
    message.success(`Pencarian visual (simulasi) mendeteksi: "${guessed}"`);
    submitSearch(guessed);
  };

  return (
    <>
      <form
        className="shopee-search-bar"
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch();
        }}
        role="search"
      >
        <SearchOutlined className="shopee-search-icon" />
        <Input
          bordered={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari produk, toko, jasa, bengkel, kuliner..."
          allowClear
          className="shopee-search-input"
          aria-label="Cari produk di Pasar Arjawinangun"
        />
        <button
          type="button"
          className="shopee-search-cam-btn"
          title="Cari dengan Foto (Simulasi)"
          aria-label="Cari dengan Foto"
          onClick={() => setCamOpen(true)}
        >
          <CameraOutlined />
        </button>
      </form>

      <Modal
        title="Pencarian Visual (Foto / Sampel)"
        visible={camOpen}
        onCancel={() => setCamOpen(false)}
        footer={null}
      >
        <p style={{ fontSize: 13, color: "#555", marginBottom: 12 }}>
          Unggah foto barang atau pilih sampel kategori di bawah untuk mencari produk serupa di Pasar Arjawinangun.
        </p>
        <label className="visual-upload-dropzone">
          <UploadOutlined style={{ fontSize: 22, color: "#e91e63" }} />
          <span>Pilih Foto dari Perangkat</span>
          <input
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handlePhotoUpload}
          />
        </label>
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
            Atau coba sampel foto cepat:
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {SAMPLE_VISUAL_TAGS.map((t) => (
              <Tag
                key={t.keyword}
                color="magenta"
                style={{ cursor: "pointer", padding: "3px 8px" }}
                onClick={() => {
                  setCamOpen(false);
                  submitSearch(t.keyword);
                }}
              >
                {t.label}
              </Tag>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 14, textAlign: "right" }}>
          <Button onClick={() => setCamOpen(false)}>Batal</Button>
        </div>
      </Modal>
    </>
  );
};
