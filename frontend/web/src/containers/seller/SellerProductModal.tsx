import { ChangeEvent, FC, useEffect, useState } from "react";
import {
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Switch,
  message,
} from "antd";
import {
  CameraOutlined,
  CheckOutlined,
  PlusOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import * as API from "../../services/api";
import { Product } from "../../store/@types";
import { getCustomError } from "../../utils/api-helper";
import { getFallbackImage } from "../../utils/format";
import { useAuth } from "../../hooks";
import { saveFirebaseProduct } from "../../services/firebaseService";

const CATEGORY_OPTIONS = [
  "Sayur & Bumbu",
  "Buah Segar",
  "Daging & Ikan",
  "Pasar Ayam",
  "Beras & Sembako",
  "Jajanan & Kuliner",
  "Kebutuhan Rumah",
  "Toko Bangunan",
  "Alat Tukang",
  "ATK",
  "Pasar Loak",
  "Bengkel",
  "Potong Rambut",
  "Jasa",
  "Fashion",
  "Sepatu",
  "Kuliner",
  "Elektronik",
];

const IMAGE_PRESETS = [
  {
    label: "Batik & Fashion",
    url: "/images/prod_batik_cirebon_1796358988806.jpg",
  },
  {
    label: "Sepatu & Olahraga",
    url: "/images/prod_sneakers_orange_1796358988055.jpg",
  },
  {
    label: "Kuliner & Oleh-Oleh",
    url: "/images/prod_kuliner_cirebon_1796358989462.jpg",
  },
  {
    label: "Audio & Elektronik",
    url: "/images/prod_home_audio_1796358988901.jpg",
  },
  {
    label: "Loafer Kulit",
    url: "/images/prod_leather_loafers_1796358987813.jpg",
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingProduct?: Product | null;
};

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Gagal memproses gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

export const SellerProductModal: FC<Props> = ({
  visible,
  onClose,
  onSaved,
  editingProduct,
}) => {
  const { authState } = useAuth();
  const auth = authState.auth;
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState<string>(
    "/images/prod_batik_cirebon_1796358988806.jpg"
  );

  useEffect(() => {
    if (!visible) return;
    if (editingProduct) {
      const specPairs =
        editingProduct.specs && typeof editingProduct.specs === "object"
          ? Object.entries(editingProduct.specs)
          : [];
      const currentImg =
        !editingProduct.image || editingProduct.image === "/images/file.jpg"
          ? getFallbackImage(editingProduct.category)
          : editingProduct.image;

      setPreviewImage(currentImg);
      form.setFieldsValue({
        name: editingProduct.name,
        brand: editingProduct.brand,
        category: editingProduct.category || "Fashion",
        type: editingProduct.type || "",
        price: editingProduct.price,
        count: editingProduct.count,
        description: editingProduct.description,
        image: currentImg,
        specKey1: specPairs[0]?.[0] || "",
        specVal1: specPairs[0]?.[1] || "",
        specKey2: specPairs[1]?.[0] || "",
        specVal2: specPairs[1]?.[1] || "",
        isPromoted: Boolean(editingProduct.isPromoted),
      });
    } else {
      const defaultImg = "/images/prod_batik_cirebon_1796358988806.jpg";
      setPreviewImage(defaultImg);
      form.resetFields();
      form.setFieldsValue({
        category: "Fashion",
        price: 75000,
        count: 10,
        image: defaultImg,
        isPromoted: false,
      });
    }
  }, [visible, editingProduct, form]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      message.error("Gunakan gambar berformat PNG, JPG, atau WEBP.");
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setPreviewImage(compressed);
      form.setFieldsValue({ image: compressed });
      message.success("Foto produk siap digunakan.");
    } catch (err: any) {
      message.error(err?.message || "Gagal memuat foto produk.");
    }
  };

  const handleSelectPreset = (url: string) => {
    setPreviewImage(url);
    form.setFieldsValue({ image: url });
  };

  const handleFinish = async (values: any) => {
    setSubmitting(true);
    try {
      const specs: Record<string, string> = {};
      if (values.specKey1 && values.specVal1) {
        specs[String(values.specKey1).trim()] = String(values.specVal1).trim();
      }
      if (values.specKey2 && values.specVal2) {
        specs[String(values.specKey2).trim()] = String(values.specVal2).trim();
      }

      const payload = {
        name: String(values.name || "").trim(),
        brand: String(values.brand || "").trim(),
        category: String(values.category || "Lainnya").trim(),
        type: String(values.type || values.category || "Umum").trim(),
        description: String(values.description || "").trim(),
        price: Number(values.price || 0),
        count: Number(values.count || 0),
        image: String(values.image || previewImage || "").trim(),
        specs,
        isPromoted: Boolean(values.isPromoted),
      };

      let savedId = editingProduct?._id;
      if (editingProduct?._id) {
        await API.updateProduct({ id: editingProduct._id, ...payload });
        message.success("Produk berhasil diperbarui!");
      } else {
        const res: any = await API.createProduct(payload);
        savedId = res?.data?._id || res?.data?.product?._id;
        message.success("Produk baru berhasil dipajang di toko Anda!");
      }

      saveFirebaseProduct({
        id: savedId,
        shopId: auth?.shopId || (auth?._id ? `shop-${auth._id}` : "shop-umkm-arj"),
        shopName: auth?.shopName || "Toko Pasar Arjawinangun",
        shopType: auth?.shopType || "UMKM Lokal",
        name: payload.name,
        brand: payload.brand,
        category: payload.category,
        description: payload.description,
        image: payload.image,
        price: payload.price,
        count: payload.count,
      }).catch(() => undefined);

      onSaved();
      onClose();
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={editingProduct ? "Edit Barang Jualan" : "Jual Barang Baru"}
      visible={visible}
      onCancel={onClose}
      footer={null}
      width={660}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Row gutter={12}>
          <Col xs={24} sm={14}>
            <Form.Item
              label="Nama Produk"
              name="name"
              rules={[
                { required: true, message: "Masukkan nama produk" },
                { min: 2, message: "Minimal 2 karakter" },
              ]}
            >
              <Input placeholder="Contoh: Kemeja Batik Mega Mendung Lengan Panjang" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item
              label="Merek / Brand"
              name="brand"
              rules={[{ required: true, message: "Masukkan merek atau nama usaha" }]}
            >
              <Input placeholder="Contoh: Batik Arjawinangun" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={12} sm={8}>
            <Form.Item
              label="Kategori"
              name="category"
              rules={[{ required: true, message: "Pilih kategori" }]}
            >
              <Select
                onChange={(cat: string) => {
                  const currentImg = form.getFieldValue("image");
                  if (!currentImg || currentImg.startsWith("/images/")) {
                    const nextImg = getFallbackImage(cat);
                    setPreviewImage(nextImg);
                    form.setFieldsValue({ image: nextImg });
                  }
                }}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <Select.Option key={c} value={c}>
                    {c}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item
              label="Tipe / Varian"
              name="type"
              rules={[{ required: true, message: "Isi tipe produk" }]}
            >
              <Input placeholder="Contoh: Batik / Camilan" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={5}>
            <Form.Item
              label="Harga (Rp)"
              name="price"
              rules={[{ required: true, message: "Isi harga" }]}
            >
              <InputNumber
                min={500}
                step={5000}
                style={{ width: "100%" }}
                placeholder="75000"
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={5}>
            <Form.Item
              label="Stok"
              name="count"
              rules={[{ required: true, message: "Isi stok" }]}
            >
              <InputNumber min={0} style={{ width: "100%" }} placeholder="10" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          label="Deskripsi Produk"
          name="description"
          rules={[
            { required: true, message: "Masukkan deskripsi produk" },
            { min: 5, message: "Deskripsi minimal 5 karakter" },
          ]}
        >
          <Input.TextArea
            rows={3}
            placeholder="Jelaskan bahan, ukuran, keunggulan, dan cara pengiriman barang Anda..."
          />
        </Form.Item>

        <div className="seller-image-picker">
          <div className="seller-image-preview-box">
            <img
              src={previewImage || "/images/prod_batik_cirebon_1796358988806.jpg"}
              alt="Preview produk"
            />
          </div>
          <div className="seller-image-controls">
            <Form.Item
              label="Foto Produk (Pilih template, URL https://, atau unggah foto)"
              name="image"
              style={{ marginBottom: 8 }}
            >
              <Input
                placeholder="/images/... atau https://..."
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (val) setPreviewImage(val);
                }}
              />
            </Form.Item>

            <div className="seller-preset-row">
              {IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  className={`seller-preset-btn ${
                    previewImage === preset.url ? "active" : ""
                  }`}
                  onClick={() => handleSelectPreset(preset.url)}
                >
                  {previewImage === preset.url && <CheckOutlined />}
                  <span>{preset.label}</span>
                </button>
              ))}
              <label className="seller-upload-label">
                <CameraOutlined />
                <span>Unggah Foto</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
            </div>
          </div>
        </div>

        <Row gutter={10} style={{ marginTop: 12 }}>
          <Col xs={12} sm={6}>
            <Form.Item label="Atribut 1 (Opsional)" name="specKey1">
              <Input placeholder="Mis: Bahan" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item label="Nilai 1" name="specVal1">
              <Input placeholder="Mis: Katun Prima" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item label="Atribut 2 (Opsional)" name="specKey2">
              <Input placeholder="Mis: Ukuran" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item label="Nilai 2" name="specVal2">
              <Input placeholder="Mis: M, L, XL" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="isPromoted"
          valuePropName="checked"
          style={{ marginBottom: 16 }}
        >
          <Switch checkedChildren="Dipromosikan" unCheckedChildren="Normal" />{" "}
          <span style={{ marginLeft: 8, fontSize: 13, color: "#555555" }}>
            Tampilkan badge <strong>HEMAT</strong> &amp; prioritaskan di Flash Sale
          </span>
        </Form.Item>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button onClick={onClose}>Batal</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            className="btn-shopee-solid"
          >
            {editingProduct ? <SaveOutlined /> : <PlusOutlined />}
            {editingProduct ? "Simpan Perubahan" : "Jual Barang Sekarang"}
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
